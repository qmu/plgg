import {
  type Result,
  err,
  isErr,
  ok,
  tryCatch,
} from "plgg";
import { isBase64 } from "plgg-mcp/domain/model/Base64";
import {
  type JsonValue,
  isJsonObject,
} from "plgg-mcp/domain/model/Json";
import {
  type ContinuationState,
  type NonceStore,
  type StateBinding,
  type StateSealer,
} from "plgg-mcp/domain/model/Mrtr";
import { type RpcWireError } from "plgg-mcp/domain/model/RpcMessage";
import { internalError } from "plgg-mcp/domain/model/Server";
import {
  asContinuationState,
  invalidContinuation,
  parseContinuationJson,
} from "plgg-mcp/domain/usecase/serverInput";

type NonceStoreOptions = Readonly<{
  capacity?: number;
  now?: () => number;
}>;

/** Share this store for all sealers using the same key in one process. */
export const inMemoryNonceStore = ({
  capacity = 4096,
  now = Date.now,
}: NonceStoreOptions = {}): NonceStore => {
  const used = new Map<string, number>();
  return {
    consumeOnce: async (nonce, expiresAtMs) => {
      // This check and insert run synchronously in the same isolate.
      const time = now();
      if (
        !Number.isFinite(time) ||
        !Number.isSafeInteger(expiresAtMs) ||
        expiresAtMs <= time ||
        !Number.isSafeInteger(capacity) ||
        capacity < 1
      )
        return false;
      if (
        used.size >= capacity ||
        used.has(nonce)
      )
        used.forEach((expiry, key) => {
          if (expiry <= time) used.delete(key);
        });
      if (
        used.size >= capacity ||
        used.has(nonce)
      )
        return false;
      used.set(nonce, expiresAtMs);
      return true;
    },
  };
};

export type WebCryptoStateOptions = Readonly<{
  nonceStore?: NonceStore;
  ttlMs?: number;
  now?: () => number;
  /** Separate the endpoints or applications allowed to share this key. */
  audience?: string;
}>;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", {
  fatal: true,
});
const maxStateBytes = 24_576;
const ivBytes = 12;
const tagBytes = 16;
const tokenVersion = "v1.";
const b64url = (value: Uint8Array): string =>
  btoa(
    Array.from(value, (byte) =>
      String.fromCharCode(byte),
    ).join(""),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const decodeToken = (
  token: string,
): Result<
  Uint8Array<ArrayBuffer>,
  RpcWireError
> => {
  if (
    !token.startsWith(tokenVersion) ||
    token.length >
      tokenVersion.length +
        Math.ceil(
          ((maxStateBytes + ivBytes + tagBytes) *
            4) /
            3,
        )
  )
    return err(invalidContinuation());
  const raw = token.slice(tokenVersion.length);
  if (!/^[A-Za-z0-9_-]+$/.test(raw))
    return err(invalidContinuation());
  const base64 =
    raw
      .replaceAll("-", "+")
      .replaceAll("_", "/") +
    "=".repeat((4 - (raw.length % 4)) % 4);
  return isBase64(base64)
    ? ok(
        Uint8Array.from(atob(base64), (char) =>
          char.charCodeAt(0),
        ),
      )
    : err(invalidContinuation());
};

const canonical = (value: JsonValue): string =>
  value === null || typeof value !== "object"
    ? JSON.stringify(value)
    : isJsonObject(value)
      ? "{" +
        Object.entries(value)
          .sort(([left], [right]) =>
            left < right
              ? -1
              : left > right
                ? 1
                : 0,
          )
          .map(
            ([key, item]) =>
              JSON.stringify(key) +
              ":" +
              canonical(item),
          )
          .join(",") +
        "}"
      : "[" +
        value.map(canonical).join(",") +
        "]";

const bindingData = async (
  audience: string,
  binding: StateBinding,
) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(canonical(binding.arguments)),
  );
  return encoder.encode(
    JSON.stringify([
      "plgg-mcp requestState v1",
      audience,
      binding.principal,
      binding.method,
      binding.target,
      b64url(new Uint8Array(digest)),
    ]),
  );
};

export const webCryptoStateSealer = async (
  key: Uint8Array,
  {
    ttlMs = 300_000,
    now = Date.now,
    audience = "plgg-mcp",
    nonceStore = inMemoryNonceStore({ now }),
  }: WebCryptoStateOptions = {},
): Promise<Result<StateSealer, RpcWireError>> => {
  if (
    key.byteLength !== 32 ||
    !Number.isSafeInteger(ttlMs) ||
    ttlMs < 1 ||
    audience === ""
  )
    return err(internalError());
  const imported = await tryCatch(
    () =>
      crypto.subtle.importKey(
        "raw",
        Uint8Array.from(key),
        "AES-GCM",
        false,
        ["encrypt", "decrypt"],
      ),
    internalError,
  )(undefined);
  if (isErr(imported)) return imported;
  const cipher = (
    iv: Uint8Array<ArrayBuffer>,
    additionalData: Uint8Array<ArrayBuffer>,
  ) => ({
    name: "AES-GCM",
    iv,
    additionalData,
    tagLength: tagBytes * 8,
  });
  const seal = async (
    binding: StateBinding,
    state: ContinuationState,
  ) => {
    const sealed = await tryCatch(async () => {
      const expiresAtMs = now() + ttlMs;
      const payload = encoder.encode(
        JSON.stringify({ ...state, expiresAtMs }),
      );
      if (
        !Number.isSafeInteger(expiresAtMs) ||
        payload.byteLength > maxStateBytes
      )
        return err(internalError());
      const iv = crypto.getRandomValues(
        new Uint8Array(ivBytes),
      );
      const data = await bindingData(
        audience,
        binding,
      );
      const encrypted = new Uint8Array(
        await crypto.subtle.encrypt(
          cipher(iv, data),
          imported.content,
          payload,
        ),
      );
      const bytes = new Uint8Array(
        iv.length + encrypted.length,
      );
      bytes.set(iv);
      bytes.set(encrypted, iv.length);
      return ok(tokenVersion + b64url(bytes));
    }, internalError)(undefined);
    return isErr(sealed)
      ? sealed
      : sealed.content;
  };
  const open: StateSealer["open"] = async (
    binding,
    token,
    accept,
  ) => {
    const opened = await tryCatch(async () => {
      const bytes = decodeToken(token);
      if (
        isErr(bytes) ||
        bytes.content.length <= ivBytes + tagBytes
      )
        return err(invalidContinuation());
      const iv = bytes.content.slice(0, ivBytes);
      const data = await bindingData(
        audience,
        binding,
      );
      const plain = await crypto.subtle.decrypt(
        cipher(iv, data),
        imported.content,
        bytes.content.subarray(ivBytes),
      );
      const payload = parseContinuationJson(
        decoder.decode(plain),
      );
      if (isErr(payload)) return payload;
      const { expiresAtMs } = payload.content;
      const time = now();
      if (
        typeof expiresAtMs !== "number" ||
        !Number.isSafeInteger(expiresAtMs) ||
        !Number.isFinite(time) ||
        expiresAtMs <= time
      )
        return err(invalidContinuation());
      const state = asContinuationState(
        payload.content,
      );
      if (isErr(state)) return state;
      const input = accept(state.content);
      if (isErr(input)) return input;
      return (await nonceStore.consumeOnce(
        b64url(iv),
        expiresAtMs,
      )) && now() < expiresAtMs
        ? input
        : err(invalidContinuation());
    }, invalidContinuation)(undefined);
    return isErr(opened)
      ? opened
      : opened.content;
  };
  return ok({ seal, open });
};
