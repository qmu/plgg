// @plgg-test-environment dom
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  attr,
  checked_,
  open_,
  type_,
  value_,
} from "plgg-view/Html/model/Attribute";
import {
  el,
  input,
} from "plgg-view/Html/model/element";
import { makeRenderer } from "plgg-view/Program/usecase/render";

test("unchanged model attributes restore the live properties of controlled fields", () => {
  const root = document.createElement("div");
  const render = makeRenderer(root, () => {});
  const view = () =>
    el(
      "div",
      [],
      [
        input(
          [type_("text"), value_("model")],
          [],
        ),
        input(
          [type_("checkbox"), ...checked_(false)],
          [],
        ),
        input(
          [type_("radio"), ...checked_(true)],
          [],
        ),
        el("textarea", [value_("draft")], []),
        el(
          "details",
          [
            attr("data-plgg-controlled-open", ""),
            ...open_(false),
          ],
          [],
        ),
        el(
          "details",
          [
            attr("data-plgg-controlled-open", ""),
            ...open_(true),
          ],
          [],
        ),
        el("details", [], []),
        input([], []),
      ],
    );
  render(view());
  const [
    field,
    checkbox,
    radio,
    area,
    closed,
    opened,
    native,
    free,
  ] = Array.from(
    root.firstElementChild?.children ?? [],
  );
  if (
    !(field instanceof HTMLInputElement) ||
    !(checkbox instanceof HTMLInputElement) ||
    !(radio instanceof HTMLInputElement) ||
    !(area instanceof HTMLTextAreaElement) ||
    !(closed instanceof HTMLDetailsElement) ||
    !(opened instanceof HTMLDetailsElement) ||
    !(native instanceof HTMLDetailsElement) ||
    !(free instanceof HTMLInputElement)
  )
    return check(false, toBe(true));

  field.value = "edited";
  checkbox.checked = true;
  radio.checked = false;
  area.value = "edited";
  closed.open = true;
  opened.open = false;
  native.open = true;
  free.value = "edited";
  render(view());

  return all([
    check(field.value, toBe("model")),
    check(checkbox.checked, toBe(false)),
    check(radio.checked, toBe(true)),
    check(area.value, toBe("draft")),
    check(closed.open, toBe(false)),
    check(opened.open, toBe(true)),
    check(native.open, toBe(true)),
    check(free.value, toBe("edited")),
  ]);
});
