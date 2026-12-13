import {
  type InvalidError,
  type Option,
  type Result,
  err,
  none,
  ok,
  some,
} from "plgg";
import { invalidWire } from "plgg-mcp/domain/model/Json";

export type WwwAuthenticateChallenge = Readonly<{
  scheme: string;
  token68: Option<string>;
  params: Readonly<Record<string, string>>;
}>;

// OWS here is limited to the two characters allowed in HTTP field values.
const token = "[!#$%&'*+.^_`|~0-9A-Za-z-]+";
const paramValue =
  '"' +
  String.raw`(?:[\t \x21\x23-\x5b\x5d-\x7e\x80-\xff]|\\[\t \x21-\x7e\x80-\xff])*"` +
  "|" +
  token;

const invalid = () =>
  err(
    invalidWire(
      "Invalid WWW-Authenticate challenge",
    ),
  );

/** Parse RFC 9110 challenges and preserve commas inside quoted parameters. */
export const parseWwwAuthenticate = (
  value: string,
): Result<
  ReadonlyArray<WwwAuthenticateChallenge>,
  InvalidError
> => {
  if (
    value.length > 16_384 ||
    /[^\t\x20-\x7e\x80-\xff]/.test(value)
  )
    return invalid();
  const skip = /[\t ,]*/y;
  const scheme = new RegExp(token, "y");
  const credentials = / +/y;
  const opaque =
    /([A-Za-z0-9._~+/-]+=*)[\t ]*(?=,|$)/y;
  const param = new RegExp(
    `(${token})[\\t ]*=[\\t ]*(${paramValue})[\\t ]*(?=,|$)`,
    "y",
  );
  const challenges: WwwAuthenticateChallenge[] =
    [];
  // A shared cursor distinguishes commas between parameters from commas between challenges.
  let cursor = 0;
  const read = (regex: RegExp) => {
    regex.lastIndex = cursor;
    const matched = regex.exec(value);
    if (matched !== null)
      cursor = regex.lastIndex;
    return matched;
  };
  while (cursor < value.length) {
    read(skip);
    if (cursor === value.length) break;
    const name = read(scheme);
    if (name === null) return invalid();
    const normalized = name[0].toLowerCase();
    const hasSpace = read(credentials) !== null;
    const boundary = /^[\t ]*(?:,|$)/.test(
      value.slice(cursor),
    );
    if (boundary) {
      challenges.push({
        scheme: normalized,
        params: {},
        token68: none(),
      });
      continue;
    }
    if (!hasSpace) return invalid();
    const secret = read(opaque);
    if (
      secret !== null &&
      secret[1] !== undefined
    ) {
      challenges.push({
        scheme: normalized,
        params: {},
        token68: some(secret[1]),
      });
      continue;
    }
    const parameters = new Map<string, string>();
    for (;;) {
      const pair = read(param);
      if (pair === null) break;
      const [, key, raw] = pair;
      if (
        key === undefined ||
        raw === undefined ||
        parameters.has(key.toLowerCase())
      )
        return invalid();
      parameters.set(
        key.toLowerCase(),
        raw.startsWith('"')
          ? raw
              .slice(1, -1)
              .replace(/\\(.)/gs, "$1")
          : raw,
      );
      read(skip);
    }
    if (parameters.size === 0) return invalid();
    challenges.push({
      scheme: normalized,
      params: Object.fromEntries(parameters),
      token68: none(),
    });
  }
  return challenges.length > 0
    ? ok(challenges)
    : invalid();
};
