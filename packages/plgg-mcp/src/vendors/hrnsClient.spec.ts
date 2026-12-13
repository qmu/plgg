import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { isErr } from "plgg";
import { close, listTools } from "plgg-mcp";
import { connectStdio } from "plgg-mcp/entrypoints/node";

const binary =
  process.env.HRNS_BIN ??
  join(homedir(), ".local", "bin", "hrns");
const nativeTest = existsSync(binary)
  ? test
  : test.skip;

nativeTest(
  "hrns stdio smoke: discover falls back to initialize and lists tools",
  async () => {
    const root = await mkdtemp(
      join(tmpdir(), "plgg-mcp-hrns-"),
    );
    try {
      const result = await connectStdio(binary, {
        args: [
          "mcp",
          "--root",
          root,
          "--read-only",
        ],
        timeoutMs: 5_000,
      });
      if (isErr(result))
        return check(
          result.content,
          toBe("connected"),
        );
      try {
        const tools = await listTools()(
          result.content,
        );
        return all([
          check(
            result.content.peer.version,
            toBe("2025-11-25"),
          ),
          check(
            !isErr(tools) &&
              tools.content.length > 0,
            toBe(true),
          ),
        ]);
      } finally {
        await close(result.content);
      }
    } finally {
      await rm(root, {
        recursive: true,
        force: true,
      });
    }
  },
);
