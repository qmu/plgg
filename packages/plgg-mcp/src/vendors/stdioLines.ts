import { type Readable } from "node:stream";
import { type Result, err, tryCatch } from "plgg";
import { PARSE_ERROR } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type RpcWireError,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";

export const stdioLines = async function* (
  input: Readable,
  maxLineBytes: number,
): AsyncGenerator<Result<string, RpcWireError>> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  });
  const decode = tryCatch(
    (bytes: Uint8Array) => decoder.decode(bytes),
    () => wireError(PARSE_ERROR, "Invalid UTF-8"),
  );
  // Keep a bounded byte buffer. An oversized line is discarded through its
  // delimiter, and a partial line at EOF is never executed.
  const buffer = new Uint8Array(maxLineBytes);
  let length = 0;
  let oversized = false;
  for await (const raw of input) {
    const value: unknown = raw;
    const bytes =
      typeof value === "string"
        ? encoder.encode(value)
        : value;
    if (!(bytes instanceof Uint8Array)) continue;
    for (const byte of bytes) {
      if (byte === 10) {
        const end =
          buffer[length - 1] === 13
            ? length - 1
            : length;
        yield oversized
          ? err(
              wireError(
                PARSE_ERROR,
                "Stdio line exceeds the size limit",
              ),
            )
          : decode(buffer.subarray(0, end));
        length = 0;
        oversized = false;
      } else if (length < buffer.length) {
        buffer[length] = byte;
        length += 1;
      } else {
        oversized = true;
      }
    }
  }
};
