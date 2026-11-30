import {
  test,
  check,
  all,
  toContain,
  toBe,
} from "plgg-test";
import { none, some, ok } from "plgg";
import { renderToString, text } from "plgg-view";
import { textInput } from "plggmatic/Component/usecase/textInput";
import { textArea } from "plggmatic/Component/usecase/textArea";
import { declaredForm } from "plggmatic/Component/usecase/declaredForm";
import { formView } from "plggmatic/Form/usecase/formView";

const email = textInput({
  id: "contact-email",
  name: "email",
  label: "Email",
  type: "email",
  autocomplete: "email",
  required: true,
  maxLength: 254,
  errorId: "err-email",
  describedBy: "email-help",
  value: 'a"<b',
  placeholder: none(),
  error: none(),
  disabled: false,
});

test("a static contact form needs no message handlers and retains native constraints", () =>
  all([
    ...[
      'for="contact-email"',
      'id="contact-email"',
      'name="email"',
      'type="email"',
      'autocomplete="email"',
      'required=""',
      'maxlength="254"',
      'aria-describedby="err-email email-help"',
      'value="a&quot;&lt;b"',
    ].map((part) =>
      check(
        renderToString(email),
        toContain(part),
      ),
    ),
    check(
      renderToString(
        formView({
          id: "contact-form",
          noValidate: true,
          fields: [email],
          submitLabel: "Send",
          submitVariant: "outline",
          submitDescribedBy: "privacy-title",
          submitting: false,
          afterSubmit: [text("result slot")],
        }),
      ),
      toContain(
        'class="pm-actions pm-actions-end"',
      ),
    ),
    ...[
      'id="contact-body"',
      'name="body"',
      'rows="8"',
      'maxlength="5000"',
      'aria-invalid="true"',
      "&lt;draft&gt;</textarea>",
    ].map((part) =>
      check(
        renderToString(
          textArea({
            id: "contact-body",
            name: "body",
            label: "Message",
            value: "<draft>",
            placeholder: none(),
            error: some("Required"),
            disabled: false,
            required: true,
            rows: 8,
            maxLength: 5000,
          }),
        ),
        toContain(part),
      ),
    ),
  ]));

test("declared fields forward native options and static submission options", () =>
  all([
    ...[
      'for="declared-email"',
      'type="email"',
      'id="declared-error"',
      'required=""',
      'novalidate=""',
      'id="declared-form"',
      'aria-describedby="privacy-title"',
      'type="submit"',
      "pm-btn-outline",
    ].map((part) =>
      check(
        renderToString(
          declaredForm({
            id: "declared-form",
            noValidate: true,
            fields: [
              {
                name: "email",
                label: "Email",
                cast: () => ok(""),
                control: {
                  kind: "text",
                  id: "declared-email",
                  errorId: "declared-error",
                  type: "email",
                  required: true,
                  placeholder: none(),
                },
              },
              {
                name: "body",
                label: "Message",
                cast: () => ok(""),
                control: {
                  kind: "textarea",
                  id: "declared-body",
                  rows: 8,
                  maxLength: 5000,
                  placeholder: none(),
                },
              },
            ],
            stateOf: () => ({
              value: "",
              error: none(),
              disabled: false,
            }),
            submitLabel: "Send",
            submitting: false,
            submitDescribedBy: "privacy-title",
            submitVariant: "outline",
          }),
        ),
        toContain(part),
      ),
    ),
    check(
      renderToString(email).includes(
        "aria-invalid",
      ),
      toBe(false),
    ),
  ]));
