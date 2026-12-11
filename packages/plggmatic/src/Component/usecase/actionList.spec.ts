import {
  test,
  check,
  all,
  toContain,
  not,
} from "plgg-test";
import { none, some } from "plgg";
import { renderToString } from "plgg-view";
import { actionList } from "plggmatic/Component/usecase/actionList";
import { kitCss } from "plggmatic/Shell/usecase/kit";
import { defaultTheme } from "plggmatic/Style";

const html = renderToString(
  actionList([
    {
      title: "Summarise the report",
      meta: some("2m"),
      note: some("Done"),
      current: true,
      onPress: "open-a",
    },
    {
      title: "New conversation",
      meta: none(),
      note: none(),
      current: false,
      onPress: "open-b",
    },
  ]),
);

test("an action list is a list of buttons, the open one current", () =>
  all([
    check(
      html,
      toContain('<ul class="pm-actions-list">'),
    ),
    check(
      html,
      toContain(
        '<button type="button" class="pm-action" aria-current="true">',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-action-meta">2m</span><span class="pm-action-note">Done</span>',
      ),
    ),
    check(
      html,
      not(
        toContain(
          'class="pm-action" aria-current="true">New',
        ),
      ),
    ),
  ]));

test("the kit cuts a row's name to one line and frames the current row", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(
      css,
      toContain(
        ".pm-action-title,.pm-action-cell{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-action[aria-current],.pm-actions-list [aria-current] .pm-action{",
      ),
    ),
  ]);
});
