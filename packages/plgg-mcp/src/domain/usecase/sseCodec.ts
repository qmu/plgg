import {
  type InvalidError,
  type Result,
  err,
  isErr,
  mapResult,
  ok,
  pipe,
  tryCatch,
} from "plgg";
import { invalidWire } from "plgg-mcp/domain/model/Json";
import { type RpcMessage } from "plgg-mcp/domain/model/RpcMessage";
import { type RpcWireEra } from "plgg-mcp/domain/model/ProtocolVersion";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";

export type SseLimits = Readonly<{
  maxLineBytes?: number;
  maxEventBytes?: number;
}>;

export type SseDecoder = Readonly<{
  push: (
    chunk: Uint8Array,
  ) => Result<
    ReadonlyArray<string>,
    InvalidError
  >;
  finish: () => Result<void, InvalidError>;
}>;

/** Each decoder owns the byte and event buffers of one stream. */
export const createSseDecoder = ({
  maxLineBytes = 1024 * 1024,
  maxEventBytes = 1024 * 1024,
}: SseLimits = {}): Result<
  SseDecoder,
  InvalidError
> => {
  if (
    !Number.isSafeInteger(maxLineBytes) ||
    maxLineBytes <= 0 ||
    !Number.isSafeInteger(maxEventBytes) ||
    maxEventBytes <= 0
  ) {
    return err(invalidWire("Invalid SSE limits"));
  }

  // Framing is byte-oriented so a UTF-8 scalar and CRLF can span chunks
  // and a peer cannot grow a partial line or event beyond its limit.
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  });
  const decode = tryCatch(
    (chunk: Uint8Array) => decoder.decode(chunk),
    () =>
      invalidWire("Invalid UTF-8 in SSE stream"),
  );
  let line: number[] = [];
  let data: string[] = [];
  let eventBytes = 0;
  let firstLine = true;
  let skipLf = false;
  let closed = false;

  const fail = (
    error: InvalidError,
  ): Result<never, InvalidError> => {
    closed = true;
    line = [];
    data = [];
    return err(error);
  };

  const push = (
    chunk: Uint8Array,
  ): Result<
    ReadonlyArray<string>,
    InvalidError
  > => {
    if (closed)
      return err(
        invalidWire("SSE decoder is closed"),
      );
    const frames: string[] = [];
    for (const byte of chunk) {
      if (skipLf) {
        skipLf = false;
        if (byte === 10) continue;
      }
      if (byte !== 10 && byte !== 13) {
        if (line.length === maxLineBytes)
          return fail(
            invalidWire(
              "SSE line exceeds the size limit",
            ),
          );
        line.push(byte);
        continue;
      }
      skipLf = byte === 13;
      const bytes = line.length;
      const decoded = decode(
        Uint8Array.from(line),
      );
      if (isErr(decoded))
        return fail(decoded.content);
      line = [];
      const text = firstLine
        ? decoded.content.replace(/^\uFEFF/, "")
        : decoded.content;
      firstLine = false;
      if (text === "") {
        const frame = data.join("\n");
        if (frame !== "") frames.push(frame);
        data = [];
        eventBytes = 0;
        continue;
      }
      if (
        text !== "data" &&
        !text.startsWith("data:")
      )
        continue;
      eventBytes += bytes + 1;
      if (eventBytes > maxEventBytes)
        return fail(
          invalidWire(
            "SSE event exceeds the size limit",
          ),
        );
      data.push(
        text === "data"
          ? ""
          : text.slice(5).replace(/^ /, ""),
      );
    }
    return ok(frames);
  };

  const finish = (): Result<
    void,
    InvalidError
  > => {
    if (closed)
      return err(
        invalidWire("SSE decoder is closed"),
      );
    const remainder = decode(
      Uint8Array.from(line),
    );
    if (isErr(remainder))
      return fail(remainder.content);
    // An event is dispatched only by its blank line, including at EOF.
    closed = true;
    line = [];
    data = [];
    return ok(undefined);
  };

  return ok({ push, finish });
};

export const encodeSseEvent = (
  data: string,
): Uint8Array =>
  new TextEncoder().encode(
    data
      .split(/\r\n|\r|\n/)
      .map((line) => `data: ${line}\n`)
      .join("") + "\n",
  );

export const encodeSseFrame = (
  message: RpcMessage,
  era: RpcWireEra = "modern",
): Result<Uint8Array, InvalidError> =>
  pipe(
    serializeFrame(message, era),
    mapResult(encodeSseEvent),
  );
