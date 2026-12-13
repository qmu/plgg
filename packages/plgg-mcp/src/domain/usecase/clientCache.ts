import { isErr, none, some } from "plgg";
import { asCachePolicy } from "plgg-mcp/domain/model/CachePolicy";
import { type JsonObject } from "plgg-mcp/domain/model/Json";

export const isCacheableMethod = (
  method: string,
): boolean =>
  method === "server/discover" ||
  method === "tools/list" ||
  method === "prompts/list" ||
  method === "resources/list" ||
  method === "resources/templates/list" ||
  method === "resources/read";

type Entry = Readonly<{
  value: JsonObject;
  expires: number;
  identity: number | "public";
}>;

export const clientCache = () => {
  const entries = new Map<string, Entry>();
  const read = (
    key: string,
    identity: number,
  ) => {
    const entry = entries.get(key);
    if (entry === undefined) return none();
    if (Date.now() >= entry.expires) {
      entries.delete(key);
      return none();
    }
    return entry.identity === "public" ||
      entry.identity === identity
      ? some(structuredClone(entry.value))
      : none();
  };
  const write = (
    key: string,
    identity: number,
    value: JsonObject,
    received: number,
  ) => {
    const policy = asCachePolicy(value);
    if (
      isErr(policy) ||
      policy.content.ttlMs === 0
    )
      return;
    if (
      entries.size >= 256 &&
      !entries.has(key)
    ) {
      const oldest = entries.keys().next();
      if (!oldest.done)
        entries.delete(oldest.value);
    }
    entries.set(key, {
      value: structuredClone(value),
      expires: received + policy.content.ttlMs,
      identity:
        policy.content.cacheScope === "public"
          ? "public"
          : identity,
    });
  };
  return {
    read,
    write,
    clear: () => entries.clear(),
  };
};

export const mergeHeaderParameters = <
  T extends Readonly<{ name: string }>,
>(
  known: ReadonlyArray<T>,
  hints: ReadonlyArray<T>,
): ReadonlyArray<T> => {
  const replaced = new Set(
    hints.map(({ name }) => name.toLowerCase()),
  );
  return [
    ...known.filter(
      ({ name }) =>
        !replaced.has(name.toLowerCase()),
    ),
    ...hints,
  ];
};
