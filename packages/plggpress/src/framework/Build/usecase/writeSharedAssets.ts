import {
  readdir,
  readFile,
  writeFile,
  mkdir,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";
import {
  type PromisedResult,
  tryCatch,
} from "plgg";
import {
  type SsgError,
  writeFailed,
} from "plgg-server/ssg";
import { shareAssets } from "plggpress/framework/Build/usecase/shareAssets";

// every file under a directory, as paths relative to it
const walk = async (
  root: string,
  dir = "",
): Promise<ReadonlyArray<string>> =>
  (
    await Promise.all(
      (
        await readdir(join(root, dir), {
          withFileTypes: true,
        })
      ).map(async (e) =>
        e.isDirectory()
          ? walk(root, join(dir, e.name))
          : [join(dir, e.name)],
      ),
    )
  ).flat();

/**
 * Runs the sharing pass over a finished build in place:
 * reads every page and script file under `outDir`, moves
 * the shared blocks into hashed files under `assets/`,
 * and rewrites the pages to link them. Returns the files
 * it added. `keep` names classes whose rules survive the
 * pruning though no page carries them yet.
 */
export const writeSharedAssets = (
  outDir: string,
  base: string,
  keep: ReadonlyArray<string> = [],
): PromisedResult<
  ReadonlyArray<string>,
  SsgError
> =>
  tryCatch(
    async (): Promise<ReadonlyArray<string>> => {
      const files = await walk(outDir);
      const read = (f: string) =>
        readFile(join(outDir, f), "utf8");
      const pages = await Promise.all(
        files
          .filter((f) => f.endsWith(".html"))
          .map(async (file) => ({
            file,
            html: await read(file),
          })),
      );
      const scripts = await Promise.all(
        files
          .filter((f) => f.endsWith(".js"))
          .map(read),
      );
      const shared = shareAssets(
        pages,
        scripts,
        base,
        keep,
      );
      await Promise.all(
        shared.pages.map((p) =>
          writeFile(join(outDir, p.file), p.html),
        ),
      );
      // a shared file's name is its content's hash, so it
      // may be cached for good
      if (shared.assets.length) {
        const headers = join(outDir, "_headers");
        const rule =
          (base.endsWith("/")
            ? base
            : base + "/") +
          "assets/pm.*\n  Cache-Control: public, max-age=31536000, immutable\n";
        await writeFile(
          headers,
          (existsSync(headers)
            ? (
                await readFile(headers, "utf8")
              ).replace(/\n?$/, "\n")
            : "") + rule,
        );
      }
      return Promise.all(
        shared.assets.map(async (a) => {
          const dest = join(outDir, a.file);
          await mkdir(dirname(dest), {
            recursive: true,
          });
          await writeFile(dest, a.body);
          return dest;
        }),
      );
    },
    (e: unknown) =>
      writeFailed(outDir, String(e)),
  )(undefined);
