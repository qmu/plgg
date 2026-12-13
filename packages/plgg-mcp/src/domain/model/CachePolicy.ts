import {
  type InvalidError,
  type Result,
  err,
  ok,
  pipe,
  chainResult,
} from "plgg";
import {
  asJsonObject,
  invalidWire,
  own,
} from "plgg-mcp/domain/model/Json";

export type CachePolicy = Readonly<{
  ttlMs: number;
  cacheScope: "public" | "private";
}>;

export const cachePolicy = (
  ttlMs: number,
  cacheScope: CachePolicy["cacheScope"],
): Result<CachePolicy, InvalidError> =>
  Number.isSafeInteger(ttlMs) && ttlMs >= 0
    ? ok({ ttlMs, cacheScope })
    : err(invalidWire("Invalid cache TTL"));

export const defaultCachePolicy: CachePolicy = {
  ttlMs: 0,
  cacheScope: "private",
};

export const asCachePolicy = (
  value: unknown,
): Result<CachePolicy, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((wire) => {
      const ttl = own(wire, "ttlMs")
        ? wire.ttlMs
        : defaultCachePolicy.ttlMs;
      const scope = own(wire, "cacheScope")
        ? wire.cacheScope
        : defaultCachePolicy.cacheScope;
      return typeof ttl === "number" &&
        Number.isSafeInteger(ttl) &&
        (scope === "public" ||
          scope === "private")
        ? cachePolicy(Math.max(0, ttl), scope)
        : err(
            invalidWire("Invalid cache policy"),
          );
    }),
  );
