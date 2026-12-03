import {
  fieldRequiredClass,
  fieldErrorClass,
  alertNoticeClass,
  alertPanelClass,
  alertToneClass,
  actionsEndClass,
  btnOutlineClass,
} from "plggmatic";
import {
  test,
  check,
  all,
  toContain,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import { contactFormExample } from "./contactFormPage.ts";
import { labels } from "./locale.ts";
import { init, view } from "./app.ts";
import { makeUrl } from "plgg-view/client";

const form = renderToString(
  contactFormExample(labels("en")),
);
const sheet = renderToString(
  view(
    init(
      makeUrl("/index.html", "?p=contact-form"),
    )[0],
  ),
);

test("the contact example is static HTML with caller-owned names, ids and persistent errors", () =>
  all([
    ...[
      "name",
      "companyName",
      "department",
      "email",
      "body",
    ].flatMap((name) => [
      check(
        form,
        toContain(`for="contact-${name}"`),
      ),
      check(
        form,
        toContain(
          `id="contact-${name}" name="${name}"`,
        ),
      ),
      check(
        form,
        toContain(
          `aria-describedby="err-${name}"`,
        ),
      ),
      check(
        form,
        toContain(
          `id="err-${name}" class="${fieldErrorClass}" aria-live="polite" hidden=""`,
        ),
      ),
    ]),
    check(
      form.split(`class="${fieldRequiredClass}"`)
        .length - 1,
      toBe(4),
    ),
    check(form, toContain('novalidate=""')),
    check(form, toContain('rows="8"')),
    check(form, toContain('maxlength="5000"')),
    check(
      form,
      toContain(
        'aria-describedby="contact-privacy-heading"',
      ),
    ),
    check(
      form,
      toContain(
        'role="alert" hidden="" tabindex="-1" id="contact-result"',
      ),
    ),
    check(form.includes("<script"), toBe(false)),
    check(form.includes(" style="), toBe(false)),
  ]));

test("the registered guide sheet shows normal, invalid, notice, success and warning states", () =>
  all([
    ...[
      'id="contact-form"',
      'id="invalid-email"',
      'aria-invalid="true"',
      alertNoticeClass,
      alertPanelClass,
      alertToneClass("warning"),
      'role="status"',
      'tabindex="-1"',
      actionsEndClass,
      btnOutlineClass,
      "renderToString",
    ].map((part) =>
      check(sheet, toContain(part)),
    ),
    // the script is highlighted, token by token: read its
    // text with the spans taken out
    ...[
      "error.textContent",
      "error.hidden = false",
    ].map((part) =>
      check(
        sheet.replace(/<[^>]*>/g, ""),
        toContain(part),
      ),
    ),
  ]));
