import {
  existsSync,
  linkSync,
  mkdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import {
  type Result,
  ok,
  err,
  isErr,
} from "plgg";
import { buildPublicIndex } from "plgg-cms/content/Ingest/usecase/buildPublicIndex";
import { publicIndex } from "plgg-cms/content/Query/usecase/publicIndex";
type Release =
  | Readonly<{
      mode: "rollback";
      expected: number;
    }>
  | Readonly<{
      mode: "build";
      docs: string;
      site: string;
      base: string;
      expected: number;
    }>;
export const releasePublicIndex = async (
  current: string,
  release: Release,
): Promise<Result<number, string>> => {
  const lock = current + ".lock";
  try {
    mkdirSync(lock);
  } catch {
    return err(
      "Cannot acquire index release lock",
    );
  }
  const candidate = join(lock, "candidate"),
    previous = current + ".previous";
  try {
    if (release.mode === "rollback")
      linkSync(previous, candidate);
    else {
      const built = await buildPublicIndex(
        release.docs,
        release.site,
        candidate,
        release.base,
        release.expected,
      );
      if (isErr(built)) return built;
    }
    const check = publicIndex(
      candidate,
      release.expected,
    );
    if (isErr(check)) return check;
    check.content.close();
    if (!check.content.ready)
      return err("Index validation failed");
    if (existsSync(current)) {
      const backup = join(lock, "previous");
      linkSync(current, backup);
      renameSync(backup, previous);
    }
    renameSync(candidate, current);
    return ok(release.expected);
  } catch {
    return err("Cannot switch public index");
  } finally {
    rmSync(lock, {
      recursive: true,
      force: true,
    });
  }
};
