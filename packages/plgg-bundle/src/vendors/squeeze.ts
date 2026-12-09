import ts from "typescript";

const K = ts.SyntaxKind;

// tokens after which a `/` divides rather than opening a
// regular expression
const endsValue = new Set<ts.SyntaxKind>([
  K.Identifier,
  K.NumericLiteral,
  K.BigIntLiteral,
  K.StringLiteral,
  K.RegularExpressionLiteral,
  K.NoSubstitutionTemplateLiteral,
  K.TemplateTail,
  K.CloseParenToken,
  K.CloseBracketToken,
  K.CloseBraceToken,
  K.ThisKeyword,
  K.SuperKeyword,
  K.TrueKeyword,
  K.FalseKeyword,
  K.NullKeyword,
  K.PlusPlusToken,
  K.MinusMinusToken,
]);

// a line break after these can never end a statement
const opensMore = new Set<ts.SyntaxKind>([
  K.SemicolonToken,
  K.OpenBraceToken,
  K.CommaToken,
  K.OpenParenToken,
  K.OpenBracketToken,
]);

const word = /[\w$\u0080-￿]/;

/**
 * Rewrites emitted JavaScript with the least whitespace
 * that keeps its meaning, reading it token by token with
 * the TypeScript scanner already in the toolchain (no
 * minifier dependency, no renaming). Every token's text
 * is kept as written; string and template contents are
 * untouched. A line break between two tokens survives
 * unless the earlier token cannot end a statement, so
 * automatic semicolon insertion reads the result as it
 * read the input.
 */
export const squeeze = (
  source: string,
): string => {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    source,
  );
  const braces: Array<"block" | "template"> = [];
  const out: Array<string> = [];
  let prev: ts.SyntaxKind = K.Unknown;
  let last = "";
  for (
    let kind = scanner.scan();
    kind !== K.EndOfFileToken;
    kind = scanner.scan()
  ) {
    if (
      (kind === K.SlashToken ||
        kind === K.SlashEqualsToken) &&
      !endsValue.has(prev)
    )
      kind = scanner.reScanSlashToken();
    if (kind === K.TemplateHead)
      braces.push("template");
    else if (kind === K.OpenBraceToken)
      braces.push("block");
    else if (kind === K.CloseBraceToken) {
      if (
        braces[braces.length - 1] === "template"
      ) {
        kind = scanner.reScanTemplateToken(false);
        if (kind === K.TemplateTail) braces.pop();
      } else braces.pop();
    }
    const text = scanner.getTokenText();
    const tail = last.charAt(last.length - 1);
    const head = text.charAt(0);
    const sep =
      out.length &&
      scanner.hasPrecedingLineBreak() &&
      !opensMore.has(prev)
        ? "\n"
        : (word.test(tail) && word.test(head)) ||
            ((tail === "+" || tail === "-") &&
              head === tail) ||
            (tail === "/" &&
              (head === "/" || head === "*")) ||
            (prev === K.NumericLiteral &&
              head === ".")
          ? " "
          : "";
    out.push(sep, text);
    prev = kind;
    last = text;
  }
  return out.join("");
};
