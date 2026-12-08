/**
 * Whether `origin` is one of `origins`. Self-contained so
 * the inline navigation runtime can carry this exact
 * predicate; it sits in Meta so both the strip's markers
 * (Navigate) and the joining policy (Joining) use it
 * without depending on each other.
 */
export const matchesOrigin = (
  origins: readonly string[],
  origin: string,
): boolean => origins.includes(origin);
