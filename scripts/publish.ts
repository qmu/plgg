/**
 * The family npm publisher's ONE-Node-process core: preflight (compute
 * the publish set with parallel registry queries) AND the per-package
 * stage → publish → verify orchestration, with compact, banner-free
 * output. `publish-npm.sh` is now a thin wrapper (`npm whoami` + the gate
 * + delegate here) — the command-scripts policy's single canonical path.
 *
 * Replaces the serial fork storm the shell used to run (per package: an
 * `npm view` round-trip plus ~3 `node -p "require(...)"` spawns for the
 * preflight, and an inline `node -` staging heredoc + raw `npm notice`
 * spew + `===` banner walls per publish). This program:
 *   - reads every `packages/<dir>/package.json` in one `fs` pass,
 *   - derives name/version/private and the publish order (scraped from
 *     `build.sh`, plgg-bundle prepended — the same topology, never
 *     re-forked), and issues the registry-version queries CONCURRENTLY;
 *   - stages each package (files allowlist copy + `file:`→caret rewrite),
 *     then publishes (`--tag latest --ignore-scripts`, quiet npm) and
 *     verifies (registry resolve-poll + scratch-install import/bin smoke),
 *     emitting one compact status line per phase — no banner walls.
 *
 * The pure logic lives in unit-tested siblings — the version compare in
 * `publishSet.ts`, the staging manifest rewrite in `stagePackage.ts`;
 * this file is the I/O shell around them.
 *
 * Usage:
 *   node scripts/publish.ts --preflight [--only "a,b"] [--set-out FILE]
 *                           [--remote-out FILE]
 *     --preflight  print the publish-set summary (no gate, no publish)
 *   node scripts/publish.ts --publish  --only "a,b" [--remote-in FILE]
 *     --publish    stage → publish → verify the named set, in order
 *   node scripts/publish.ts --dry-run  --only "a,b"
 *     --dry-run    stage → `npm pack` only — NEVER touches the registry
 *                  (staging is proven without a live publish)
 *     --only       restrict to the named package dirs (comma/space list);
 *                  REQUIRED for --publish/--dry-run
 *     --set-out    (preflight) write the publish-set dirs to FILE
 *     --remote-out (preflight) write the queried `{name: version|null}`
 *                  registry baseline to FILE
 *     --remote-in  (--publish) re-query that same baseline right before
 *                  publishing and reject the whole run, publishing
 *                  NOTHING, if any named package's remote version no
 *                  longer matches it — the registry's `latest` moved in
 *                  the preflight→gate→publish gap, so the decision this
 *                  run was handed is for a registry state that no longer
 *                  exists
 *
 * Zero new dependencies: Node + the ambient `npm` CLI only.
 */
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  mkdirSync,
  cpSync,
  existsSync,
  rmSync,
} from "node:fs";
import {
  execFile,
  execFileSync,
} from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { smokeBundle } from "./smokeBundle.ts";
import {
  computePublishSet,
  driftedPackages,
  isRemoteBaseline,
  type PkgMeta,
  type RemoteBaseline,
} from "./publishSet.ts";
import {
  stagedManifest,
  stageEntries,
  declaresStageAllowlist,
  missingEntryTargets,
} from "./stagePackage.ts";
import {
  parseDist,
  parseLockEntry,
  pinnedTarballMatches,
  type TarballDist,
} from "./pinnedTarball.ts";

const scriptsDir = dirname(
  fileURLToPath(import.meta.url),
);
const repoRoot = dirname(scriptsDir);

type Argv = Readonly<{
  preflight: boolean;
  publish: boolean;
  dryRun: boolean;
  only: ReadonlyArray<string>;
  setOut: string | null;
  remoteOut: string | null;
  remoteIn: string | null;
}>;

const parseArgv = (
  argv: ReadonlyArray<string>,
): Argv => {
  const valueOf = (flag: string): string | null => {
    const i = argv.indexOf(flag);
    return i >= 0 && i + 1 < argv.length
      ? (argv[i + 1] ?? null)
      : null;
  };
  const onlyRaw = valueOf("--only");
  return {
    preflight: argv.includes("--preflight"),
    publish: argv.includes("--publish"),
    dryRun: argv.includes("--dry-run"),
    only:
      onlyRaw === null
        ? []
        : onlyRaw
            .split(/[,\s]+/)
            .filter((s) => s.length > 0),
    setOut: valueOf("--set-out"),
    remoteOut: valueOf("--remote-out"),
    remoteIn: valueOf("--remote-in"),
  };
};

/**
 * The publish order IS build.sh's topology — scraped, never re-forked
 * (the deploy-guide.yml drift incident is why). plgg-bundle is prepended:
 * it sits outside that list and has no `file:` runtime deps.
 */
const readOrder = (): ReadonlyArray<string> => {
  const build = readFileSync(
    join(scriptsDir, "build.sh"),
    "utf8",
  );
  const dirs = build
    .split("\n")
    .map((line) => {
      const m = line.match(
        /^cd \$REPO_ROOT\/packages\/([a-z0-9-]+) && npm run build$/,
      );
      return m ? m[1] : undefined;
    })
    .filter((d): d is string => typeof d === "string");
  return ["plgg-bundle", ...dirs];
};

const isRecord = (
  v: unknown,
): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const readMeta = (dir: string): PkgMeta => {
  const pkg: unknown = JSON.parse(
    readFileSync(
      join(repoRoot, "packages", dir, "package.json"),
      "utf8",
    ),
  );
  const record: Record<string, unknown> = isRecord(pkg)
    ? pkg
    : {};
  const name = record["name"];
  const version = record["version"];
  return {
    dir,
    name: typeof name === "string" ? name : dir,
    version:
      typeof version === "string" ? version : "0.0.0",
    private: record["private"] === true,
  };
};

/**
 * Query the registry for a package's published version, concurrently
 * with the others. A never-published package (npm exits non-zero /
 * prints nothing) resolves to `null`.
 */
const remoteVersion = (
  name: string,
): Promise<string | null> =>
  new Promise((res) => {
    execFile(
      "npm",
      ["view", name, "version"],
      { encoding: "utf8" },
      (error, stdout) => {
        const v = stdout.trim();
        res(error || v.length === 0 ? null : v);
      },
    );
  });

/**
 * Read a package version's `dist` (tarball URL + content hash) off ONE
 * `npm view` call. `null` on a non-zero exit or a malformed/incomplete
 * response -- never resolved from two separate queries, so the result
 * is always one registry round-trip's evidence.
 */
const distAtRegistry = (
  name: string,
  version: string,
): TarballDist | null => {
  try {
    const out = execFileSync(
      "npm",
      [
        "view",
        `${name}@${version}`,
        "dist",
        "--json",
      ],
      { encoding: "utf8" },
    );
    return parseDist(JSON.parse(out));
  } catch {
    return null;
  }
};

/** Read + narrow a `package.json` to a record. */
const readPkgJson = (
  path: string,
): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(
    readFileSync(path, "utf8"),
  );
  return isRecord(parsed) ? parsed : {};
};

/** The `version` string of the manifest at `path` (or "0.0.0"). */
const versionAt = (path: string): string => {
  const v = readPkgJson(path)["version"];
  return typeof v === "string" ? v : "0.0.0";
};

/** `<name>@<version>`, the summary's per-line subject. */
const label = (m: PkgMeta): string =>
  `${m.name}@${m.version}`;

/** A byte count as a compact `NN.N KB`. */
const kb = (bytes: number): string =>
  `${(bytes / 1024).toFixed(1)} KB`;

/**
 * Stage one package into `stageRoot/<dir>`: copy its `files` allowlist
 * (+ README/LICENSE) and write a `package.json` whose `file:` deps are
 * rewritten to caret ranges (see {@link stagedManifest}). Returns the
 * staged dir. The working tree is NEVER mutated — a temp stage, the
 * shell publisher's exact semantics.
 */
const stageOne = (
  meta: PkgMeta,
  stageRoot: string,
): string => {
  const dir = join(
    repoRoot,
    "packages",
    meta.dir,
  );
  const pkg = readPkgJson(
    join(dir, "package.json"),
  );
  const manifest = stagedManifest(pkg, (fileSpec) =>
    versionAt(
      resolve(
        dir,
        fileSpec.slice("file:".length),
        "package.json",
      ),
    ),
  );
  const stage = join(stageRoot, meta.dir);
  mkdirSync(stage, { recursive: true });
  for (const entry of stageEntries(pkg)) {
    const from = join(dir, entry);
    if (existsSync(from)) {
      cpSync(from, join(stage, entry), {
        recursive: true,
      });
    }
  }
  writeFileSync(
    join(stage, "package.json"),
    manifest,
  );
  return stage;
};

/**
 * `npm pack` the staged dir (no registry, no install) and return the
 * tarball name, packed (gzipped) size, and unpacked (raw) size — the
 * published artifact's weight, measured rather than minified (the
 * mission's vendor-neutrality call). Packs into `dest` (NOT the stage)
 * so the tarball never lands among the files a subsequent `npm publish`
 * would repack. The dry-run's proof that staging produces a real,
 * publishable tarball without a live publish.
 */
const packStaged = (
  stage: string,
  dest: string,
): {
  filename: string;
  size: number;
  unpackedSize: number;
} => {
  const out = execFileSync(
    "npm",
    [
      "pack",
      "--json",
      "--loglevel=error",
      "--pack-destination",
      dest,
    ],
    { cwd: stage, encoding: "utf8" },
  );
  const parsed: unknown = JSON.parse(out);
  const first = Array.isArray(parsed)
    ? parsed[0]
    : undefined;
  const rec = isRecord(first) ? first : {};
  const num = (v: unknown): number =>
    typeof v === "number" ? v : 0;
  const filename = rec["filename"];
  return {
    filename:
      typeof filename === "string"
        ? filename
        : "?",
    size: num(rec["size"]),
    unpackedSize: num(rec["unpackedSize"]),
  };
};

/**
 * Publish a staged dir. `--tag latest` is EXPLICIT (plgg's registry
 * carries a live 1.0.0 above the 0.0.x line, so npm refuses to implicitly
 * tag a lower version); `--ignore-scripts` immunizes the run against any
 * staged package's stray lifecycle hook. `--loglevel=warn` quiets the
 * `npm notice` wall.
 */
const publishStaged = (
  stage: string,
): "published" | "held" => {
  try {
    execFileSync(
      "npm",
      [
        "publish",
        "--tag",
        "latest",
        "--ignore-scripts",
        "--loglevel=warn",
      ],
      {
        cwd: stage,
        // Inherit stdin (a TTY), not "ignore": npm's interactive 2FA needs a
        // terminal to prompt for the OTP. With stdin ignored it can't prompt and
        // fails with EOTP (regressed when this moved out of the shell into a
        // child process). stderr is piped so a refusal can be read, and is
        // written through below so nothing npm said is lost.
        stdio: ["inherit", "inherit", "pipe"],
        encoding: "utf8",
      },
    );
    return "published";
  } catch (e) {
    const said = errOutput(e);
    process.stderr.write(said);
    // The registry already HOLDS this version from an earlier run: it
    // accepted the upload but has not listed it yet ("staged"). Uploading
    // again is refused with a 409; the version is on its way, so this is
    // not a failure — the verify phase waits for it to appear.
    if (/previously staged version/.test(said)) {
      return "held";
    }
    throw e;
  }
};

/**
 * How long the verify phase waits for one version to be listed: 300
 * polls two seconds apart, ten minutes. The registry has been seen to
 * hold an accepted upload for several minutes before listing it.
 */
const RESOLVE_TRIES = 300;

/**
 * Poll the registry until the just-published version resolves, then
 * pin that version's `dist` in the same breath (one more `npm view`,
 * taken the instant the match is seen) so the smoke install below can
 * be checked against the exact tarball this call observed, not against
 * whatever a later, independent query happens to return. Registry
 * propagation is real and cannot be removed — but it is reported as
 * one number, not a `sleep`-per-line wall.
 */
const resolveOnRegistry = async (
  name: string,
  version: string,
  limit: number = RESOLVE_TRIES,
): Promise<{
  tries: number;
  dist: TarballDist;
}> => {
  for (let tries = 1; tries <= limit; tries++) {
    if ((await remoteVersion(name)) === version) {
      const dist = distAtRegistry(name, version);
      if (dist === null) {
        throw new Error(
          `${name}@${version} resolved on the registry but its dist ` +
            `(tarball + integrity) could not be read`,
        );
      }
      return { tries, dist };
    }
    await sleep(2000);
  }
  throw new Error(
    `${name}@${version} not resolvable on the registry after ${limit} tries ` +
      `(${(limit * 2) / 60} min). The upload was accepted; the registry has ` +
      `not listed it yet. Re-run the same command later: published versions ` +
      `are skipped and the rest are verified.`,
  );
};

/** stdout+stderr text captured off a thrown `execFileSync` error. */
const errOutput = (e: unknown): string => {
  if (!isRecord(e)) {
    return String(e);
  }
  const buf = (v: unknown): string =>
    typeof v === "string"
      ? v
      : v instanceof Buffer
        ? v.toString("utf8")
        : "";
  return `${buf(e["stdout"])}${buf(e["stderr"])}`;
};

/** A bin's `--help` output, captured whatever its exit code. */
const binHelpOutput = (bin: string): string => {
  try {
    return execFileSync(bin, ["--help"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    return errOutput(e);
  }
};

/**
 * Scratch-install the just-published package and smoke it: a check
 * that the install drew from the exact tarball `dist` pins (same
 * registry URL, same content hash — see `pinnedTarball.ts`), an
 * `import` for an importable surface, a `--help` run for a bin-only
 * tool, and two real app builds for plgg-bundle (its second-start
 * regression). Returns the smoke label; THROWS on a broken bin (the
 * `ERR_*` signatures a run-from-source `.ts` launcher trips under
 * node_modules) or on a dist mismatch. `min_release_age=0` overrides
 * an ambient guard that would block installing a package published
 * seconds ago.
 */
const smokeInstall = (
  meta: PkgMeta,
  stageRoot: string,
  dist: TarballDist,
): string => {
  const smoke = join(
    stageRoot,
    `smoke-${meta.dir}`,
  );
  mkdirSync(smoke, { recursive: true });
  execFileSync("npm", ["init", "-y"], {
    cwd: smoke,
    stdio: "ignore",
  });
  execFileSync(
    "npm",
    [
      "install",
      `${meta.name}@${meta.version}`,
      "--loglevel=error",
    ],
    {
      cwd: smoke,
      stdio: ["ignore", "ignore", "inherit"],
      env: {
        ...process.env,
        npm_config_min_release_age: "0",
      },
    },
  );
  const installed = parseLockEntry(
    JSON.parse(
      readFileSync(
        join(smoke, "package-lock.json"),
        "utf8",
      ),
    ),
    meta.name,
  );
  if (
    installed === null ||
    !pinnedTarballMatches(dist, installed)
  ) {
    throw new Error(
      `${meta.name}@${meta.version}: installed tarball does not match ` +
        `the registry context resolved before install (mixed registry ` +
        `fetch) — resolved ${dist.tarball} / ${dist.integrity}, ` +
        `installed ${installed?.resolved ?? "?"} / ${installed?.integrity ?? "?"}`,
    );
  }
  const pkg = readPkgJson(
    join(
      repoRoot,
      "packages",
      meta.dir,
      "package.json",
    ),
  );
  const checks: string[] = [];
  if (Boolean(pkg["main"]) || Boolean(pkg["exports"])) {
    execFileSync(
      "node",
      ["-e", `import(${JSON.stringify(meta.name)})`],
      {
        cwd: smoke,
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    checks.push("import ok");
  }
  // An importable surface does NOT excuse the bin check. This used to
  // `return "import ok"` here, so the three packages that publish BOTH
  // — plgg-test, plggpress, plgg-cms — had their launchers smoked by
  // nothing at all, which is precisely where a run-from-source `.ts`
  // bin breaks under node_modules. Both surfaces a package declares are
  // now proven.
  const bin = join(
    smoke,
    "node_modules",
    ".bin",
    meta.name,
  );
  if (existsSync(bin)) {
    const out = binHelpOutput(bin);
    if (
      /ERR_MODULE_NOT_FOUND|Cannot find|ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING/.test(
        out,
      )
    ) {
      throw new Error(
        `${meta.name} bin cannot run from a real install:\n${out}`,
      );
    }
    checks.push("bin ok");
  }
  if (meta.name === "plgg-bundle") {
    checks.push(smokeBundle(smoke));
  }
  return checks.length === 0
    ? "no runnable surface"
    : checks.join(", ");
};

/**
 * Stage one package and PROVE the stage is publishable, or throw naming
 * the package and the exact defect. Both checks answer the same question
 * — "would this tarball be broken on arrival?" — and both must run before
 * the first `npm publish`, because that call is irreversible:
 *
 *  1. No `files` allowlist → the stage would copy no `dist` at all
 *     ({@link declaresStageAllowlist}).
 *  2. A `main`/`exports`/`bin`/`types` target the stage does not hold →
 *     the consumer's resolve fails ({@link missingEntryTargets}), which
 *     is the `ERR_MODULE_NOT_FOUND` that `plggmatic@0.2.1` shipped.
 */
const stageChecked = (
  meta: PkgMeta,
  stageRoot: string,
): string => {
  const pkg = readPkgJson(
    join(
      repoRoot,
      "packages",
      meta.dir,
      "package.json",
    ),
  );
  if (!declaresStageAllowlist(pkg)) {
    throw new Error(
      `${meta.name}: package.json declares no "files" allowlist, so the ` +
        `staged tarball would omit its dist. Add "files": ["dist"] ` +
        `(every publishable sibling declares one).`,
    );
  }
  const stage = stageOne(meta, stageRoot);
  const missing = missingEntryTargets(pkg, (rel) =>
    existsSync(join(stage, rel)),
  );
  if (missing.length > 0) {
    throw new Error(
      `${meta.name}: staged tarball is missing declared entry point(s): ` +
        `${missing.join(", ")} — build the package before publishing, ` +
        `or correct its "files"/"main"/"exports" declarations.`,
    );
  }
  return stage;
};

/**
 * Stage all → (upload all → verify all | pack) in build order, one
 * compact status line per phase, under a single temp stage root that is
 * always cleaned up. `dryRun` stops after `npm pack` — the registry is
 * never touched — so the whole path is exercisable without a live
 * publish (staging + local pack), which is how it is verified in CI and
 * at night; the live path adds publish + resolve-poll + install smoke.
 *
 * EVERY package is staged and checked ({@link stageChecked}) before ANY
 * package is published. Interleaving the two — stage 1, publish 1, stage
 * 2 — means a defect in the fifth package is discovered only after four
 * irreversible publishes have already landed on the registry.
 */
const runPublishSet = async (
  metas: ReadonlyArray<PkgMeta>,
  dryRun: boolean,
): Promise<void> => {
  const stageRoot = mkdtempSync(
    join(repoRoot, ".publish-stage."),
  );
  try {
    // Measure each published artifact's size off a local pack (into the
    // stage root, never the stage itself) — raw + gzipped, printed on
    // every publish. The mission measures size instead of adding a
    // minifier dependency (vendor-neutrality).
    const staged = metas.map((meta) => {
      const stage = stageChecked(meta, stageRoot);
      const packed = packStaged(stage, stageRoot);
      return { meta, stage, packed };
    });
    for (const { meta, packed } of staged) {
      const { filename, size, unpackedSize } = packed;
      const sizes = `${kb(unpackedSize)} raw, ${kb(size)} gz`;
      process.stdout.write(
        dryRun
          ? `${label(meta)}  staged → packed ${filename} (${sizes})\n`
          : `${label(meta)}  staged (${sizes})\n`,
      );
    }
    if (!dryRun) {
      // PHASE 1 — upload everything, back to back. A one-time code lives
      // for about a minute and an upload takes seconds, so the whole set
      // fits inside ONE code; waiting for the registry between uploads
      // (as this loop used to) outlives it after the first package. A
      // dependent may be uploaded before its dependency is listed: the
      // registry does not check that at publish time.
      for (const { meta, stage } of staged) {
        const outcome = publishStaged(stage);
        process.stdout.write(
          `${label(meta)}  ${
            outcome === "published"
              ? "uploaded"
              : "already held by the registry"
          }\n`,
        );
      }
      // PHASE 2 — verify everything, in the same (dependency) order, so
      // each scratch install finds its dependencies already listed.
      for (const { meta } of staged) {
        const { tries, dist } =
          await resolveOnRegistry(
            meta.name,
            meta.version,
          );
        process.stdout.write(
          `${label(meta)}  resolved (${tries} tries)\n`,
        );
        const smoke = smokeInstall(
          meta,
          stageRoot,
          dist,
        );
        process.stdout.write(
          `${label(meta)}  ${smoke}\n`,
        );
      }
    }
    process.stdout.write(
      `${dryRun ? "dry-run" : "published"}: ${metas.length} package(s)\n`,
    );
  } finally {
    rmSync(stageRoot, {
      recursive: true,
      force: true,
    });
  }
};

const main = async (): Promise<void> => {
  const args = parseArgv(process.argv.slice(2));
  for (const requested of args.only) {
    if (!readOrder().includes(requested)) {
      process.stderr.write(
        `!!! --only requested unknown package dir: ${requested}\n`,
      );
      process.exit(1);
    }
  }
  const order = readOrder().filter(
    (dir) =>
      args.only.length === 0 ||
      args.only.includes(dir),
  );

  // Publish / dry-run: the set is GIVEN by the caller (`--only`, the
  // shell's already-resolved publish set) — no registry version compare,
  // that was the preflight's job. `--only` is required so an accidental
  // bare invocation can never publish the whole family.
  if (args.publish || args.dryRun) {
    if (args.only.length === 0) {
      process.stderr.write(
        "!!! --publish/--dry-run requires --only <dirs>\n",
      );
      process.exit(1);
    }
    const metas = order
      .map(readMeta)
      .filter((m) => !m.private);
    // `--publish` is the irreversible step; the gate (check-all.sh) between
    // this run's preflight and here is a real window for another publish to
    // move the registry's `latest`. Re-reading it here, against the
    // baseline `--remote-in` carries from THAT preflight, catches a `latest`
    // that moved underneath this run's now-stale decision, with a fixed
    // reason rather than attempting the publish and finding out from npm's
    // own diagnostics. `--dry-run` never touches the registry, so it is not
    // guarded — there is nothing for it to get wrong.
    if (args.publish && args.remoteIn !== null) {
      const parsedBaseline: unknown = JSON.parse(
        readFileSync(resolve(args.remoteIn), "utf8"),
      );
      if (!isRemoteBaseline(parsedBaseline)) {
        process.stderr.write(
          "!!! remote-latest-drifted: --remote-in baseline is malformed\n",
        );
        process.exit(1);
      }
      const currentRemotes = await Promise.all(
        metas.map((m) => remoteVersion(m.name)),
      );
      const current: RemoteBaseline =
        Object.fromEntries<string | null>(
          metas.map((m, i) => [
            m.name,
            currentRemotes[i] ?? null,
          ]),
        );
      const drifted = driftedPackages(
        metas.map((m) => m.name),
        parsedBaseline,
        current,
      );
      if (drifted.length > 0) {
        process.stderr.write(
          `!!! remote-latest-drifted: ${drifted.join(", ")} -- ` +
            `registry "latest" moved since preflight; rerun ` +
            `preflight and retry. Published: nothing.\n`,
        );
        process.exit(1);
      }
    }
    await runPublishSet(metas, args.dryRun);
    return;
  }

  const metas = order.map(readMeta);
  const queryable = metas.filter((m) => !m.private);
  const remotes = await Promise.all(
    queryable.map((m) => remoteVersion(m.name)),
  );
  const remoteByName = new Map<string, string | null>(
    queryable.map((m, i) => [
      m.name,
      remotes[i] ?? null,
    ]),
  );

  const decision = computePublishSet(metas, remoteByName);

  process.stdout.write(
    `preflight: ${decision.publish.length} to publish, ` +
      `${decision.skip.length} current, ` +
      `${decision.privateSkipped.length} private\n`,
  );
  for (const p of decision.publish) {
    const remote = remoteByName.get(p.name) ?? null;
    process.stdout.write(
      `  PUBLISH  ${p.name}  ${remote ?? "none"} -> ${p.version}\n`,
    );
  }
  for (const p of decision.skip) {
    process.stdout.write(
      `  SKIP     ${p.name}@${p.version}\n`,
    );
  }
  if (decision.privateSkipped.length > 0) {
    process.stdout.write(
      `  private  ${decision.privateSkipped
        .map((p) => p.name)
        .join(", ")}\n`,
    );
  }

  if (args.setOut !== null) {
    writeFileSync(
      resolve(args.setOut),
      decision.publish.map((p) => p.dir).join(" "),
    );
  }
  if (args.remoteOut !== null) {
    const baseline: RemoteBaseline =
      Object.fromEntries<string | null>(
        queryable.map((m) => [
          m.name,
          remoteByName.get(m.name) ?? null,
        ]),
      );
    writeFileSync(
      resolve(args.remoteOut),
      JSON.stringify(baseline),
    );
  }
};

main().catch((e: unknown) => {
  process.stderr.write(`${String(e)}\n`);
  process.exit(1);
});
