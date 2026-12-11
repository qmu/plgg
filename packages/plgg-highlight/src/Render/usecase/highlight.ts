import {
  SoftStr,
  match,
  pipe,
  matchOption,
  type Option,
  some,
  none,
  isSome,
  isNone,
} from "plgg";
import {
  Html,
  Phrasing,
  pre,
  code,
  span,
  text,
  class_,
} from "plgg-view";
import { type Highlighter } from "plgg-md";
import {
  Token,
  TokenKind,
  keyword$,
  stringKind$,
  numberKind$,
  comment$,
  identifier$,
  punctuation$,
  regex$,
  template$,
  typeKind$,
  functionKind$,
  property$,
  constant$,
  macro$,
  plain$,
} from "plgg-highlight/Token/model/Token";
import { type TokenLang } from "plgg-highlight/Lang/model/TokenLang";
import { refine } from "plgg-highlight/Token/usecase/refine";
import { tokenizeFamily } from "plgg-highlight/Token/usecase/tokenizeFamily";
import {
  tsTraits,
  goSpec,
  goTraits,
  rustSpec,
  rustTraits,
} from "plgg-highlight/Lang/usecase/languages";
import { tokenize } from "plgg-highlight/Token/usecase/tokenize";
import { normalizeLang } from "plgg-highlight/Lang/usecase/normalizeLang";

/**
 * Map a {@link TokenKind} to its CSS class — the single
 * token-class authority, exhaustively `match`ed over the
 * nine kinds so adding a kind is a compile error until it
 * is classed. Tokens carry only a semantic `tok-<kind>`
 * class, NOT an inline colour: the actual colours live in
 * the design system's Style layer (plggstrap's `syntaxCss`
 * emits `--pm-code-*` properties + the `.tok-*` rules per
 * scheme), which can therefore give them DIFFERENT palettes
 * in light and dark mode. (Inline colours could not adapt to
 * `html.dark` and could not be overridden by CSS, which is
 * why highlighting looked flat in dark mode.) The
 * `tok-<kind>` names are a pinned contract with plggstrap's
 * `SyntaxKind` — this package stays color-free and does not
 * depend on plggstrap; a cross-package spec in plggpress
 * (which depends on both) is the executable link. `identifier`
 * and `plain` are intentionally unthemed there (they inherit
 * the code block's default ink).
 */
const tokenClass = (kind: TokenKind): SoftStr =>
  match(kind)(
    [keyword$(), (): SoftStr => "tok-keyword"],
    [stringKind$(), (): SoftStr => "tok-string"],
    [numberKind$(), (): SoftStr => "tok-number"],
    [comment$(), (): SoftStr => "tok-comment"],
    [
      identifier$(),
      (): SoftStr => "tok-identifier",
    ],
    [
      punctuation$(),
      (): SoftStr => "tok-punctuation",
    ],
    [regex$(), (): SoftStr => "tok-regex"],
    [template$(), (): SoftStr => "tok-template"],
    [typeKind$(), (): SoftStr => "tok-type"],
    [
      functionKind$(),
      (): SoftStr => "tok-function",
    ],
    [property$(), (): SoftStr => "tok-property"],
    [constant$(), (): SoftStr => "tok-constant"],
    [macro$(), (): SoftStr => "tok-macro"],
    [plain$(), (): SoftStr => "tok-plain"],
  );

// identifier and plain take the block's own ink: no
// stylesheet colours them (plggstrap `syntax.ts`), so they
// are written as bare text rather than classed spans
const inkOf = (
  kind: TokenKind,
): Option<SoftStr> =>
  pipe(tokenClass(kind), (cls: SoftStr) =>
    cls === "tok-identifier" ||
    cls === "tok-plain"
      ? none()
      : some(cls),
  );

type Run = Readonly<{
  ink: Option<SoftStr>;
  text: SoftStr;
}>;

const sameInk = (
  a: Option<SoftStr>,
  b: Option<SoftStr>,
): boolean =>
  isSome(a) && isSome(b)
    ? a.content === b.content
    : isNone(a) && isNone(b);

/**
 * Fold the token stream into runs: neighbours that would
 * wear the same class share one span (or one bare text
 * leaf), so a block carries as few elements as its colours
 * need. The verbatim text is escaped at render.
 */
const runsOf = (
  tokens: ReadonlyArray<Token>,
): ReadonlyArray<Run> =>
  tokens.reduce<ReadonlyArray<Run>>(
    (runs, tok) => {
      const ink = inkOf(tok.content.kind);
      const prev = runs[runs.length - 1];
      return prev !== undefined &&
        sameInk(prev.ink, ink)
        ? [
            ...runs.slice(0, -1),
            {
              ink,
              text: prev.text + tok.content.text,
            },
          ]
        : [
            ...runs,
            { ink, text: tok.content.text },
          ];
    },
    [],
  );

const runToHtml = (run: Run): Phrasing<never> =>
  pipe(
    run.ink,
    matchOption(
      (): Phrasing<never> => text(run.text),
      (cls: SoftStr): Phrasing<never> =>
        span([class_(cls)], [text(run.text)]),
    ),
  );

/**
 * Highlight TypeScript-family source: the
 * {@link tokenize} stream folded into classed `span`
 * leaves inside a typed `pre > code`. Carries no `Msg`, so
 * it slots into any `plgg-md` tree.
 */
export const highlightTs = (
  src: SoftStr,
): Html<never> =>
  highlightTokens(
    refine(tsTraits)(tokenize(src)),
  );

/** A classified stream as a typed `pre > code`. */
const highlightTokens = (
  tokens: ReadonlyArray<Token>,
): Html<never> =>
  pre(
    [],
    [code([], runsOf(tokens).map(runToHtml))],
  );

/**
 * The token stream for a language: the TypeScript grammar
 * for the TS family, the C-family grammar for Go and Rust,
 * each refined by its language's traits.
 */
export const tokensFor = (
  lang: TokenLang,
  src: SoftStr,
): ReadonlyArray<Token> =>
  lang === "go"
    ? refine(goTraits)(
        tokenizeFamily(goSpec)(src),
      )
    : lang === "rust"
      ? refine(rustTraits)(
          tokenizeFamily(rustSpec)(src),
        )
      : lang === "json"
        ? tokenize(src)
        : refine(tsTraits)(tokenize(src));

/**
 * The plain fallback: an escaped `pre > code` with no
 * token classes (the body is a single HTML-escaped text
 * leaf — the XSS-safe default of `spike-decisions.md` §2).
 */
export const highlightPlain = (
  src: SoftStr,
): Html<never> =>
  pre([], [code([], [text(src)])]);

/**
 * The `plgg-highlight` implementation of `plgg-md`'s
 * {@link Highlighter} seam: {@link normalizeLang} the raw
 * fence token, then dispatch — any TS-scanner-set language
 * (`ts`/`tsx`/`js`/`jsx`/`json`, all routing to the same
 * scanner today) goes to {@link highlightTs}; an
 * unlabeled/unknown fence (`None`) takes
 * {@link highlightPlain}. The explicit `Highlighter`
 * return type makes the produced function assignable to
 * the seam `plgg-md` injects.
 */
export const asHighlighter =
  (): Highlighter => (lang, src) =>
    pipe(
      normalizeLang(lang),
      matchOption(
        (): Html<never> => highlightPlain(src),
        (l: TokenLang): Html<never> =>
          highlightTokens(tokensFor(l, src)),
      ),
    );
