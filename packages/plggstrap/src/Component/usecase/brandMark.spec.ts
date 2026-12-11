import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import { brandMark } from "plggstrap/Component/usecase/brandMark";
import { chromeLinkMarkClass } from "plggstrap/Meta/model/classHooks";

test("the GitHub mark is a decorative currentColor icon on the chrome-link mark hook", () => {
  const html = renderToString(
    brandMark("github"),
  );
  return all([
    check(
      html.includes(
        `class="${chromeLinkMarkClass}"`,
      ),
      toBe(true),
    ),
    check(
      html.includes('fill="currentColor"'),
      toBe(true),
    ),
    check(
      html.includes('aria-hidden="true"'),
      toBe(true),
    ),
  ]);
});
