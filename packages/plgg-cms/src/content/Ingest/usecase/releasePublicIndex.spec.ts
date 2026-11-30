import { test, check, toBe } from "plgg-test";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { isErr } from "plgg";
import { releasePublicIndex } from "plgg-cms/content/Ingest/usecase/releasePublicIndex";
test("a failed rollback preserves the current file", async () => {
  const dir = mkdtempSync(
    join(tmpdir(), "public-release-"),
  );
  try {
    const file = join(dir, "index");
    writeFileSync(file, "current");
    const result = await releasePublicIndex(
      file,
      { mode: "rollback", expected: 1 },
    );
    return check(
      isErr(result) &&
        readFileSync(file, "utf8") === "current",
      toBe(true),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
