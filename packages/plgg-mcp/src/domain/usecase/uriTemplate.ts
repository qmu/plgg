import {
  type InvalidError,
  type Option,
  type Result,
  err,
  isErr,
  isSome,
  chainOption,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import { invalidWire } from "plgg-mcp/domain/model/Json";

export type UriTemplateVariables = Readonly<
  Record<string, string>
>;

type UriMatcher = (
  uri: string,
) => Option<UriTemplateVariables>;

const literalUri =
  /^(?:[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=-]|%[\da-fA-F]{2})*(?![\s\S])/;

type Capture = Readonly<{
  name: string;
  match: RegExp;
}>;

const capture = (
  name: string,
  literal: string,
  last: boolean,
): Capture => ({
  name,
  match: new RegExp(
    `^((?:[A-Za-z0-9._~-]|%[\\da-fA-F]{2})*?)${literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${last ? "(?![\\s\\S])" : ""}`,
  ),
});

type MatchState = Readonly<{
  rest: string;
  values: ReadonlyMap<string, string>;
}>;

const decodeVariable = tryCatch(
  decodeURIComponent,
);

const consume = (
  state: MatchState,
  { name, match }: Capture,
): Option<MatchState> => {
  const found = match.exec(state.rest);
  if (!found || typeof found[1] !== "string")
    return none();
  const decoded = decodeVariable(found[1]);
  if (isErr(decoded)) return none();
  const prior = state.values.get(name);
  return state.values.has(name) &&
    prior !== decoded.content
    ? none()
    : some({
        rest: state.rest.slice(found[0].length),
        values: new Map([
          ...state.values,
          [name, decoded.content],
        ]),
      });
};

/** Match simple scalar expansions, consuming the first delimiter between
 * variables. The terminal literal is anchored to the end of the URI. */
export const compileUriTemplate = (
  template: string,
): Result<UriMatcher, InvalidError> => {
  const literals = template.split(
    /\{((?:[A-Za-z0-9_]|%[\da-fA-F]{2})+(?:\.(?:[A-Za-z0-9_]|%[\da-fA-F]{2})+)*)\}/,
  );
  const [prefix = ""] = literals;
  const valid =
    /^[A-Za-z][A-Za-z0-9+.-]*:/.test(prefix) &&
    literals.every(
      (literal, index) =>
        index % 2 === 1 ||
        (literalUri.test(literal) &&
          (literal !== "" ||
            index === literals.length - 1)),
    );
  if (!valid)
    return err(
      invalidWire("Invalid simple URI template"),
    );
  const captures = literals.flatMap(
    (name, index) =>
      index % 2 === 1
        ? [
            capture(
              name,
              literals[index + 1] ?? "",
              index + 2 === literals.length,
            ),
          ]
        : [],
  );
  return ok(
    (uri): Option<UriTemplateVariables> =>
      !uri.startsWith(prefix)
        ? none()
        : chainOption(
            ({ values, rest }: MatchState) =>
              rest === ""
                ? some(Object.fromEntries(values))
                : none(),
          )(
            captures.reduce<Option<MatchState>>(
              (state, next) =>
                isSome(state)
                  ? consume(state.content, next)
                  : state,
              some({
                rest: uri.slice(prefix.length),
                values: new Map(),
              }),
            ),
          ),
  );
};
