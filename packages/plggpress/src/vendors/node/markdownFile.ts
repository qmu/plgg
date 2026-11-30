import {
  constants,
  realpathSync,
  statSync,
} from "node:fs";
import { open } from "node:fs/promises";
import {
  isAbsolute,
  relative,
  sep,
} from "node:path";
import {
  err,
  isErr,
  ok,
  type Result,
} from "plgg";

/** Author-controlled directories may contain aliases. Authorize
 * the resolved regular document before reading its bytes. */
export const markdownFile = (
  contentDir: string,
  candidate: string,
): Result<string, "outside" | "unavailable"> => {
  try {
    const file = realpathSync(candidate);
    const rel = relative(
      realpathSync(contentDir),
      file,
    );
    if (
      isAbsolute(rel) ||
      rel === ".." ||
      rel.startsWith(".." + sep) ||
      !file.endsWith(".md")
    )
      return err("outside");
    return statSync(file).isFile()
      ? ok(file)
      : err("unavailable");
  } catch {
    return err("unavailable");
  }
};

/** Same read boundary for render, build checks and voice grounding. */
export const readMarkdownFile = async (
  contentDir: string,
  candidate: string,
): Promise<string> => {
  const file = markdownFile(
    contentDir,
    candidate,
  );
  if (isErr(file))
    throw new Error(
      "Markdown source unavailable",
    );
  // Open the checked leaf without following a replacement symlink.
  // O_NONBLOCK also keeps a replacement FIFO from hanging the reader.
  const handle = await open(
    file.content,
    constants.O_RDONLY |
      constants.O_NOFOLLOW |
      constants.O_NONBLOCK,
  );
  try {
    if (!(await handle.stat()).isFile())
      throw new Error(
        "Markdown source unavailable",
      );
    return await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
};
