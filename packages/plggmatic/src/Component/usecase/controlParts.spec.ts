import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import { none, some } from "plgg";
import {
  renderToString,
  slot,
  input,
} from "plgg-view";
import {
  fieldLabel,
  fieldError,
  errorAria,
} from "plggmatic/Component/usecase/controlParts";

test("required labels hide only the visual marker from assistive technology", () =>
  check(
    renderToString(
      fieldLabel("contact-name", "Name", true),
    ),
    toBe(
      '<label for="contact-name" class="pm-field-label">Name<span class="pm-field-required" aria-hidden="true"> *</span></label>',
    ),
  ));

test("empty error slots remain linked and hidden, ready for a plain script", () =>
  check(
    renderToString(
      slot(
        [],
        [
          input(
            errorAria("contact-email", none(), {
              errorId: "err-email",
              describedBy: "email-help",
            }),
            [],
          ),
          ...fieldError(
            "contact-email",
            none(),
            "err-email",
          ),
        ],
      ),
    ),
    toBe(
      '<div><input aria-describedby="err-email email-help" /><span id="err-email" class="pm-field-error" aria-live="polite" hidden=""></span></div>',
    ),
  ));

test("set errors are visible, polite, invalid and escaped", () =>
  all([
    check(
      renderToString(
        input(
          errorAria("email", some("Required")),
          [],
        ),
      ),
      toContain('aria-invalid="true"'),
    ),
    check(
      renderToString(
        slot(
          [],
          fieldError(
            "email",
            some("Use <email>"),
          ),
        ),
      ),
      toBe(
        '<div><span id="email-error" class="pm-field-error" aria-live="polite">Use &lt;email&gt;</span></div>',
      ),
    ),
  ]));
