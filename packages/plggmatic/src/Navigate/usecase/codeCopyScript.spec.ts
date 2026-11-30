import {
  test,
  check,
  all,
  toContain,
  not,
} from "plgg-test";
import { codeCopyInitScript } from "plggmatic/Navigate/usecase/codeCopyScript";
import {
  docClass,
  codeCopyClass,
} from "plggmatic/Meta/model/classHooks";
import { defaultTheme } from "plggmatic/Style";
import { kitCss } from "plggmatic/Shell/usecase/kit";

test("the copy runtime finds a document's code blocks and names its button from the framework's hooks", () =>
  all([
    check(
      codeCopyInitScript,
      toContain('"' + "." + docClass + '"'),
    ),
    check(
      codeCopyInitScript,
      toContain('"' + codeCopyClass + '"'),
    ),
    check(
      codeCopyInitScript,
      toContain("navigator.clipboard.writeText"),
    ),
    // safe to place inside a host's script element
    check(
      codeCopyInitScript,
      not(toContain("</script")),
    ),
  ]));

test("the kit places the copy button on the block's corner and inks it", () =>
  all([
    check(
      kitCss(defaultTheme),
      toContain(
        `.${codeCopyClass}{position:absolute`,
      ),
    ),
    check(
      kitCss(defaultTheme),
      toContain(
        `.${codeCopyClass}{font-family:inherit`,
      ),
    ),
  ]));
