import { test, check, toBe } from "plgg-test";
import { squeeze } from "plgg-bundle/vendors/squeeze";

test("squeeze drops spaces, keeps regexes, templates and statement-ending breaks", () =>
  check(
    squeeze(
      "const a = x / 2 / y;\n  const r = /a\\/b/g.test(s);\nconst t = `a ${ {b:1}.b } c ${`n${1}`}`;\nreturn\nfoo; i++\n+j;\nlet q = a\n(b); 1 .toString(); a + +b",
    ),
    toBe(
      "const a=x/2/y;const r=/a\\/b/g.test(s);const t=`a ${{b:1}.b} c ${`n${1}`}`;return\nfoo;i++\n+j;let q=a\n(b);1 .toString();a+ +b",
    ),
  ));
