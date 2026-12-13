import {
  type InvalidError,
  type Result,
  err,
  ok,
  tryCatch,
} from "plgg";
import { invalidWire } from "plgg-mcp/domain/model/Json";

import { isBase64 } from "plgg-mcp/domain/model/Base64";

const prefix = "=?base64?";
const suffix = "?=";

const isSentinel = (value: string): boolean =>
  value.startsWith(prefix) &&
  value.endsWith(suffix);

const isPlainHeader = (value: string): boolean =>
  !/[^\t\x20-\x7e]|^[ \t]|[ \t]$/.test(value);

const utf8 = new TextDecoder("utf-8", {
  fatal: true,
  ignoreBOM: true,
});

export const encodeHeaderSentinel = (
  value: string,
): Result<string, InvalidError> => {
  if (isPlainHeader(value) && !isSentinel(value))
    return ok(value);
  const bytes = new TextEncoder().encode(value);
  // TextEncoder replaces unpaired surrogates. A mirror must be lossless.
  if (utf8.decode(bytes) !== value)
    return err(
      invalidWire("Invalid Unicode header value"),
    );
  const binary = Array.from(bytes, (byte) =>
    String.fromCharCode(byte),
  ).join("");
  return ok(`${prefix}${btoa(binary)}${suffix}`);
};

const decodeBase64 = tryCatch(
  (value: string) =>
    utf8.decode(
      Uint8Array.from(atob(value), (char) =>
        char.charCodeAt(0),
      ),
    ),
  () => invalidWire("Invalid UTF-8 header value"),
);

export const decodeHeaderSentinel = (
  value: string,
): Result<string, InvalidError> => {
  if (!isSentinel(value))
    return isPlainHeader(value)
      ? ok(value)
      : err(invalidWire("Invalid header value"));
  const encoded = value.slice(
    prefix.length,
    -suffix.length,
  );
  return isBase64(encoded)
    ? decodeBase64(encoded)
    : err(
        invalidWire(
          "Invalid Base64 header value",
        ),
      );
};
