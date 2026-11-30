import {
  type SoftStr,
  pipe,
  fromNullable,
  getOr,
  mapOption,
  matchOption,
} from "plgg";
import {
  type Token,
  type TokenKind,
  token,
  typeKind,
  functionKind,
  property,
  constant,
} from "plgg-highlight/Token/model/Token";

/**
 * What a language says about its words beyond what the
 * lexer sees: which words are constants, which name types,
 * and which words introduce a declaration.
 */
export type Traits = Readonly<{
  /** Literal words: `true`, `null`, `nil`, `None`. */
  constants: ReadonlyArray<SoftStr>;
  /** Built-in type words: `string`, `int`, `i32`. */
  types: ReadonlyArray<SoftStr>;
  /** Words whose next name is a function: `fn`, `func`. */
  functionWords: ReadonlyArray<SoftStr>;
  /** Words whose next name is a binding: `const`, `let`;
   * a binding set to `(…) =>` is a function too. */
  bindingWords: ReadonlyArray<SoftStr>;
}>;

const kindTag = (t: Token): SoftStr =>
  t.content.kind.__tag;

/** Trivia carries no meaning for a neighbour. */
const isTrivia = (t: Token): boolean =>
  kindTag(t) === "Plain" ||
  kindTag(t) === "Comment";

const textAt =
  (tokens: ReadonlyArray<Token>) =>
  (i: number): SoftStr =>
    pipe(
      fromNullable(tokens[i]),
      mapOption((t: Token) => t.content.text),
      getOr(""),
    );

/**
 * The kind a word earns from where it stands. The lexer
 * only knows a word is a word; its neighbours say more: a
 * name before `(` is called, a name after `.` is a member,
 * a name after `fn` is defined, a capitalised name is a
 * type. Words the lexer already classed otherwise keep
 * their kind, except keywords that are really constants or
 * types.
 */
const kindFor = (
  traits: Traits,
  word: SoftStr,
  tag: SoftStr,
  before: SoftStr,
  after: SoftStr,
  afterNext: SoftStr,
): TokenKind | "keep" =>
  tag !== "Identifier" && tag !== "Keyword"
    ? "keep"
    : traits.constants.includes(word)
      ? constant()
      : traits.types.includes(word)
        ? typeKind()
        : tag === "Keyword"
          ? "keep"
          : traits.functionWords.includes(before)
            ? functionKind()
            : after === "("
              ? functionKind()
              : before === "." || before === "?."
                ? property()
                : traits.bindingWords.includes(
                      before,
                    ) &&
                    after === "=" &&
                    (afterNext === "(" ||
                      afterNext === "async" ||
                      afterNext === "function")
                  ? functionKind()
                  : /^[A-Z]/.test(word)
                    ? typeKind()
                    : "keep";

/**
 * Re-class a token stream by context: each word looks at
 * its nearest meaningful neighbours (whitespace and
 * comments skipped) and takes the kind they give it. The
 * texts are untouched, so the stream still concatenates
 * back to the exact source.
 */
export const refine =
  (traits: Traits) =>
  (
    tokens: ReadonlyArray<Token>,
  ): ReadonlyArray<Token> => {
    const sig = tokens.flatMap(
      (t: Token, i: number) =>
        isTrivia(t) ? [] : [i],
    );
    const at = textAt(tokens);
    const near = (
      rank: number,
      step: number,
    ): SoftStr =>
      pipe(
        fromNullable(sig[rank + step]),
        mapOption((i: number) => at(i)),
        getOr(""),
      );
    const ranks = new Map(
      sig.map(
        (i: number, rank: number) =>
          [i, rank] satisfies [number, number],
      ),
    );
    return tokens.map((t: Token, i: number) =>
      pipe(
        fromNullable(ranks.get(i)),
        matchOption(
          (): Token => t,
          (rank: number): Token => {
            const next = kindFor(
              traits,
              t.content.text,
              kindTag(t),
              near(rank, -1),
              near(rank, 1),
              near(rank, 2),
            );
            return next === "keep"
              ? t
              : token(next, t.content.text);
          },
        ),
      ),
    );
  };
