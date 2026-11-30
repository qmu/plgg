import {
  type SoftStr,
  type Option,
  pipe,
  getOr,
  matchResult,
} from "plgg";
import {
  type Parser,
  run,
  anyChar,
  whitespace,
  letter,
  alphaNum,
  digit,
  char,
  literal,
  oneOf,
  noneOf,
  succeed,
  fail,
  map,
  andThen,
  seq,
  right,
  left,
  or,
  many,
  many1,
  optional,
  notFollowedBy,
} from "plgg-parser";
import {
  type Token,
  type TokenKind,
  token,
  keyword,
  stringKind,
  numberKind,
  comment,
  identifier,
  punctuation,
  typeKind,
  macro,
  plain,
} from "plgg-highlight/Token/model/Token";
import {
  type LexState,
  initLexState,
} from "plgg-highlight/Token/model/LexState";

/**
 * What sets one C-family language's words and literals
 * apart from another's. Go and Rust share comments,
 * numbers, quoted strings and most operators; they differ
 * in keywords, raw strings, and Rust's lifetimes, macros
 * and attributes.
 */
export type FamilySpec = Readonly<{
  keywords: ReadonlyArray<SoftStr>;
  /** Go's `` `raw` `` strings. */
  backtickStrings: boolean;
  /** Rust's `r"…"`, `r#"…"#`, `b"…"`, `br"…"`. */
  rustStrings: boolean;
  /** Rust's `'a` lifetimes (a type-level name). */
  lifetimes: boolean;
  /** Rust's `name!` macro calls. */
  macros: boolean;
  /** Rust's `#[…]` / `#![…]` attributes. */
  attributes: boolean;
}>;

type Lex<A> = Parser<A, LexState>;
type Toks = Lex<ReadonlyArray<Token>>;

const anyC: Lex<SoftStr> = anyChar;
const ws: Lex<SoftStr> = whitespace;
const let_: Lex<SoftStr> = letter;
const alnum: Lex<SoftStr> = alphaNum;
const dig: Lex<SoftStr> = digit;
const chr = (c: SoftStr): Lex<SoftStr> => char(c);
const lit = (s: SoftStr): Lex<SoftStr> =>
  literal(s);
const oneOfC = (s: SoftStr): Lex<SoftStr> =>
  oneOf(s);
const noneOfC = (s: SoftStr): Lex<SoftStr> =>
  noneOf(s);

const joinChars = (
  cs: ReadonlyArray<SoftStr>,
): SoftStr => cs.join("");
const textOf = (
  p: Lex<ReadonlyArray<SoftStr>>,
): Lex<SoftStr> => pipe(p, map(joinChars));
const optText = (p: Lex<SoftStr>): Lex<SoftStr> =>
  pipe(
    optional(p),
    map((o: Option<SoftStr>) => getOr("")(o)),
  );

const emit =
  (kind: TokenKind) =>
  (text: SoftStr): Toks =>
    succeed([token(kind, text)]);
const kinded =
  (kind: TokenKind) =>
  (p: Lex<SoftStr>): Toks =>
    pipe(p, andThen(emit(kind)));

const wsToken: Toks = kinded(plain())(
  textOf(many1(ws)),
);

const lineComment: Toks = kinded(comment())(
  textOf(
    seq([lit("//"), textOf(many(noneOfC("\n")))]),
  ),
);

/** An unterminated block comment runs to the end. */
const blockComment: Toks = kinded(comment())(
  textOf(
    seq([
      lit("/*"),
      textOf(
        many(
          right(notFollowedBy(lit("*/")), anyC),
        ),
      ),
      optText(lit("*/")),
    ]),
  ),
);

const escaped: Lex<SoftStr> = textOf(
  seq([chr("\\"), anyC]),
);

/** `"…"` with escapes; may span lines (Rust allows it). */
const quoted: Lex<SoftStr> = textOf(
  seq([
    chr('"'),
    textOf(many(or(escaped, noneOfC('"\\')))),
    optText(chr('"')),
  ]),
);

const backtick: Lex<SoftStr> = textOf(
  seq([
    chr("`"),
    textOf(many(noneOfC("`"))),
    optText(chr("`")),
  ]),
);

/** `r"…"` and `r#"…"#` (one level of hashes). */
const rustRaw: Lex<SoftStr> = or(
  textOf(
    seq([
      lit('r#"'),
      textOf(
        many(
          right(notFollowedBy(lit('"#')), anyC),
        ),
      ),
      optText(lit('"#')),
    ]),
  ),
  textOf(
    seq([
      lit('r"'),
      textOf(many(noneOfC('"'))),
      optText(chr('"')),
    ]),
  ),
);

const rustString: Lex<SoftStr> = or(
  textOf(seq([lit("b"), or(rustRaw, quoted)])),
  rustRaw,
);

/** `'a'`, `'\n'`: a character literal. */
const charLit: Lex<SoftStr> = textOf(
  seq([
    chr("'"),
    or(escaped, noneOfC("'\\\n")),
    chr("'"),
  ]),
);

const identText: Lex<SoftStr> = textOf(
  seq([
    or(let_, chr("_")),
    textOf(many(or(alnum, chr("_")))),
  ]),
);

/** `'a`, `'static`: a lifetime, not followed by `'`. */
const lifetime: Lex<SoftStr> = textOf(
  seq([
    chr("'"),
    identText,
    textOf(
      pipe(
        notFollowedBy(chr("'")),
        map((): ReadonlyArray<SoftStr> => []),
      ),
    ),
  ]),
);

const attribute: Lex<SoftStr> = textOf(
  seq([
    chr("#"),
    optText(chr("!")),
    chr("["),
    textOf(many(noneOfC("]\n"))),
    optText(chr("]")),
  ]),
);

const digits = (
  set: Lex<SoftStr>,
): Lex<SoftStr> =>
  textOf(many1(or(set, chr("_"))));

const numberText: Lex<SoftStr> = textOf(
  seq([
    or(
      textOf(
        seq([
          or(lit("0x"), lit("0X")),
          digits(
            oneOfC("0123456789abcdefABCDEF"),
          ),
        ]),
      ),
      textOf(
        seq([
          or(lit("0b"), lit("0B")),
          digits(oneOfC("01")),
        ]),
      ),
      textOf(
        seq([
          or(lit("0o"), lit("0O")),
          digits(oneOfC("01234567")),
        ]),
      ),
      textOf(
        seq([
          digits(dig),
          optText(
            textOf(seq([chr("."), digits(dig)])),
          ),
          optText(
            textOf(
              seq([
                oneOfC("eE"),
                optText(oneOfC("+-")),
                digits(dig),
              ]),
            ),
          ),
        ]),
      ),
    ),
    // a type suffix: `u32`, `f64`, Go's imaginary `i`
    textOf(many(or(alnum, chr("_")))),
  ]),
);

const MULTI_OPS: ReadonlyArray<SoftStr> = [
  "<<=",
  ">>=",
  "...",
  "..=",
  "&^=",
  ":=",
  "::",
  "->",
  "=>",
  "<-",
  "..",
  "==",
  "!=",
  "<=",
  ">=",
  "&&",
  "||",
  "<<",
  ">>",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "&^",
  "++",
  "--",
];

const punctToken: Toks = kinded(punctuation())(
  or(
    ...MULTI_OPS.map((o: SoftStr) => lit(o)),
    oneOfC("{}()[];:,.<>=+-*/!&|^~?@%#$"),
  ),
);

const fallbackToken: Toks = kinded(plain())(anyC);

/** A word: a keyword, a macro call, or a plain name. */
const wordToken = (spec: FamilySpec): Toks =>
  pipe(
    identText,
    andThen(
      (word: SoftStr): Toks =>
        spec.keywords.includes(word)
          ? emit(keyword())(word)
          : spec.macros
            ? or(
                pipe(
                  left(
                    chr("!"),
                    notFollowedBy(chr("=")),
                  ),
                  andThen((bang: SoftStr) =>
                    emit(macro())(word + bang),
                  ),
                ),
                emit(identifier())(word),
              )
            : emit(identifier())(word),
    ),
  );

const when = (on: boolean, p: Toks): Toks =>
  on ? p : fail("off");

/** One token of the language, total on any input. */
const oneToken = (spec: FamilySpec): Toks =>
  or(
    wsToken,
    lineComment,
    blockComment,
    when(
      spec.attributes,
      kinded(macro())(attribute),
    ),
    when(
      spec.rustStrings,
      kinded(stringKind())(rustString),
    ),
    when(
      spec.backtickStrings,
      kinded(stringKind())(backtick),
    ),
    kinded(stringKind())(quoted),
    kinded(stringKind())(charLit),
    when(
      spec.lifetimes,
      kinded(typeKind())(lifetime),
    ),
    kinded(numberKind())(numberText),
    wordToken(spec),
    punctToken,
    fallbackToken,
  );

/**
 * Tokenize C-family source (Go, Rust) into classified
 * tokens. Every character lands in exactly one token, so
 * the stream concatenates back to the source; anything
 * unrecognised degrades to {@link plain}, never a throw.
 */
export const tokenizeFamily =
  (spec: FamilySpec) =>
  (code: SoftStr): ReadonlyArray<Token> =>
    pipe(
      run(
        pipe(
          many(oneToken(spec)),
          map(
            (
              groups: ReadonlyArray<
                ReadonlyArray<Token>
              >,
            ) => groups.flatMap((g) => g),
          ),
        ),
        code,
        initLexState,
      ),
      matchResult(
        (): ReadonlyArray<Token> => [
          token(plain(), code),
        ],
        (toks: ReadonlyArray<Token>) => toks,
      ),
    );
