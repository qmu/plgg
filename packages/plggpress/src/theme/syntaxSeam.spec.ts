import { test, check, toBe } from "plgg-test";
import { some } from "plgg";
import {
  asHighlighter,
  renderToString,
} from "plggpress/framework";
import { syntaxKinds } from "plggpress/themeSupport/styleEntry";

// The cross-package seam pin (ticket 08). plgg-highlight
// emits `tok-<kind>` classes and plggmatic themes them
// through `--pm-code-*`, but NEITHER imports the other — the
// name agreement is nominal. plggpress is the one package
// that depends on both sides, so this is the only executable
// link: a rename on either side now fails here instead of
// silently shipping uncolored code.

// Fixtures exercising every plgg-highlight TokenKind:
// const/let (keyword), x/s/re (identifier), 1 (number),
// // c (comment), "a" (string), `t${x}` (template),
// /ab+/g (regex), =/;/+ (punctuation), and whitespace (plain).
const CODE: string =
  "const x = 1; // c\n" +
  'let s = "a" + `t${x}`;\n' +
  "const re = /ab+/g;\n" +
  "const n: Config = f(o.p ?? null);\n";

// Rust adds the one kind TypeScript has none of: a macro.
const RUST: string = 'println!("hi");\n';

const emitted: ReadonlyArray<string> = [
  ...new Set(
    [
      ...renderToString(
        asHighlighter()(some("ts"), CODE),
      ).matchAll(/tok-[a-z]+/g),
      ...renderToString(
        asHighlighter()(some("rust"), RUST),
      ).matchAll(/tok-[a-z]+/g),
    ].map((m) => m[0]),
  ),
].sort();

// The classes plggmatic paints, derived from its kind array.
const themed: ReadonlyArray<string> =
  syntaxKinds.map((k) => "tok-" + k);

test("every themed syntax kind round-trips from highlighter output by class name", () =>
  check(
    themed.every((c) => emitted.includes(c)),
    toBe(true),
  ));

// identifier and plain wear the block's own ink, so the
// highlighter writes them as bare text: every class it
// does emit is one plggmatic paints
test("every class the highlighter emits is one plggmatic themes", () =>
  check(
    emitted
      .filter((c) => !themed.includes(c))
      .join(","),
    toBe(""),
  ));
