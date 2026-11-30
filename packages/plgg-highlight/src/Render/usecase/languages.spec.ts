import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { type SoftStr } from "plgg";
import { type Token } from "plgg-highlight/Token/model/Token";
import { tokensFor } from "plgg-highlight/Render/usecase/highlight";

/** The kind each named word takes in `src`. */
const kindOf =
  (tokens: ReadonlyArray<Token>) =>
  (word: SoftStr): SoftStr =>
    tokens.find((t) => t.content.text === word)
      ?.content.kind.__tag ?? "absent";

const roundTrips = (
  tokens: ReadonlyArray<Token>,
  src: SoftStr,
): boolean =>
  tokens.map((t) => t.content.text).join("") ===
  src;

const ts = `import { ok } from "plgg";
type Config = Readonly<{ port: number }>;
export const greet = (name: string) =>
  ok(user.name ?? null);`;

test("TypeScript words take their kind from where they stand", () => {
  const toks = tokensFor("ts", ts);
  const k = kindOf(toks);
  return all([
    check(roundTrips(toks, ts), toBe(true)),
    check(k("Config"), toBe("Type")),
    check(k("number"), toBe("Type")),
    check(k("greet"), toBe("Function")),
    check(k("ok"), toBe("Identifier")),
    check(k("name"), toBe("Identifier")),
    check(k("null"), toBe("Constant")),
    check(k("const"), toBe("Keyword")),
  ]);
});

const go = `package main

import "fmt"

// Greet says hello.
func Greet(name string) error {
	msg := fmt.Sprintf(\`hi %s\`, name)
	if msg == "" { return nil }
	fmt.Println(msg, 0x1F, 'a')
	return nil
}`;

test("Go: keywords, built-in types, raw strings, calls and members", () => {
  const toks = tokensFor("go", go);
  const k = kindOf(toks);
  return all([
    check(roundTrips(toks, go), toBe(true)),
    check(k("func"), toBe("Keyword")),
    check(k("Greet"), toBe("Function")),
    check(k("string"), toBe("Type")),
    check(k("error"), toBe("Type")),
    check(k("Sprintf"), toBe("Function")),
    check(k("`hi %s`"), toBe("String")),
    check(k("nil"), toBe("Constant")),
    check(k("0x1F"), toBe("Number")),
    check(k("'a'"), toBe("String")),
    check(
      k("// Greet says hello."),
      toBe("Comment"),
    ),
  ]);
});

const rust = `#[derive(Debug)]
pub struct Wrap<'a> { name: &'a str }

impl<'a> Wrap<'a> {
    pub fn greet(&self) -> String {
        let raw = r#"say "hi""#;
        println!("{} {}", self.name, raw);
        format!("{}", 42u32)
    }
}`;

test("Rust: attributes, lifetimes, macros, raw strings, suffixed numbers", () => {
  const toks = tokensFor("rust", rust);
  const k = kindOf(toks);
  return all([
    check(roundTrips(toks, rust), toBe(true)),
    check(k("#[derive(Debug)]"), toBe("Macro")),
    check(k("'a"), toBe("Type")),
    check(k("Wrap"), toBe("Type")),
    check(k("greet"), toBe("Function")),
    check(k("String"), toBe("Type")),
    check(k("str"), toBe("Type")),
    check(k("println!"), toBe("Macro")),
    check(k('r#"say "hi""#'), toBe("String")),
    check(k("42u32"), toBe("Number")),
    check(k("pub"), toBe("Keyword")),
  ]);
});
