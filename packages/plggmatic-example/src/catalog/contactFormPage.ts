import { none, some } from "plgg";
import { el, text } from "plgg-view";
import {
  alert,
  formClass,
  fieldClass,
  fieldRequiredClass,
  fieldErrorClass,
  alertNoticeClass,
  alertPanelClass,
  alertToneClass,
  actionsEndClass,
  btnOutlineClass,
  formView,
  textInput,
  textArea,
  textLink,
} from "plggmatic";
import { type Label } from "./locale.ts";
import { type Page } from "./page.ts";
import { type Msg } from "./model.ts";
import {
  h1,
  h2,
  para,
  example,
  source,
  table,
} from "./parts.ts";

/**
 * An SSR contact form: omit event props so the Worker can
 * render it once and let its own submit listener drive
 * native hidden, disabled and aria-invalid attributes.
 * Every style comes from the kit's two CSS halves.
 */
export const contactFormExample = (
  label: Label,
) =>
  formView<Msg>({
    id: "contact-form",
    noValidate: true,
    fields: [
      ...[
        {
          name: "name",
          label: label("お名前", "Name"),
          autocomplete: "name",
          required: true,
        },
        {
          name: "companyName",
          label: label("会社名", "Company"),
          autocomplete: "organization",
          required: true,
        },
        {
          name: "department",
          label: label(
            "部署名（任意）",
            "Department (optional)",
          ),
          autocomplete: "organization-title",
          required: false,
        },
      ].map((field) =>
        textInput<Msg>({
          ...field,
          id: `contact-${field.name}`,
          errorId: `err-${field.name}`,
          value: "",
          placeholder: none(),
          error: none(),
          disabled: false,
          maxLength: 100,
        }),
      ),
      textInput<Msg>({
        id: "contact-email",
        name: "email",
        label: label("メールアドレス", "Email"),
        type: "email",
        autocomplete: "email",
        required: true,
        maxLength: 254,
        errorId: "err-email",
        value: "",
        placeholder: some("you@example.com"),
        error: none(),
        disabled: false,
      }),
      textArea<Msg>({
        id: "contact-body",
        name: "body",
        label: label(
          "お問い合わせ内容",
          "Message",
        ),
        required: true,
        rows: 8,
        maxLength: 5000,
        errorId: "err-body",
        value: "",
        placeholder: none(),
        error: none(),
        disabled: false,
      }),
      alert<Msg>({
        layout: "notice",
        tone: "info",
        title: some(
          label("個人情報の取り扱い", "Privacy"),
        ),
        titleId: "contact-privacy-heading",
        body: [
          el(
            "p",
            [],
            [
              text(
                label(
                  "ご入力いただいた情報は、お問い合わせへの回答に使用します。",
                  "We use these details to respond to your enquiry. ",
                ),
              ),
              textLink({
                to: "/safety/privacy-policy",
                external: false,
                label: label(
                  "プライバシーポリシー",
                  "Privacy policy",
                ),
              }),
            ],
          ),
        ],
      }),
    ],
    submitLabel: label(
      "送信する",
      "Send message",
    ),
    submitVariant: "outline",
    submitDescribedBy: "contact-privacy-heading",
    submitting: false,
    afterSubmit: [
      alert<Msg>({
        tone: "danger",
        id: "contact-result",
        hidden: true,
        focusable: true,
        title: none(),
        body: [],
      }),
    ],
  });

/** One guide sheet covers the assembled form and each feedback state. */
export const contactFormPage = (
  label: Label,
): Page => ({
  id: "contact-form",
  title: label(
    "静的なお問い合わせフォーム",
    "Static contact form",
  ),
  group: label(
    "コンポーネント：入力",
    "Components · Input",
  ),
  wide: false,
  body: () => [
    h1(
      label(
        "静的なお問い合わせフォーム",
        "Static contact form",
      ),
    ),
    para(
      label(
        "サーバー側で renderToString によって生成した静的 HTML に対し、クライアント側のスクリプトからエラー表示や送信完了表示を切り替えるフォームの構成例です。このページは UI の表示サンプルであり、送信処理は接続していません（* は必須項目）。",
        "Render once with renderToString, then use your site's script to drive the HTML. This is a display example with no submission service attached. * marks required fields.",
      ),
    ),
    example(contactFormExample(label)),
    h2(label("入力エラー", "Field error")),
    example(
      textInput<Msg>({
        id: "invalid-email",
        name: "email",
        errorId: "invalid-email-error",
        label: label("メールアドレス", "Email"),
        type: "email",
        required: true,
        value: "not-an-email",
        placeholder: none(),
        disabled: false,
        error: some(
          label(
            "有効なメールアドレスを入力してください。",
            "Enter a valid email address.",
          ),
        ),
      }),
    ),
    h2(
      label(
        "注意と送信失敗",
        "Warning and submission failure",
      ),
    ),
    example(
      alert<Msg>({
        tone: "warning",
        role: "alert",
        title: none(),
        body: [
          text(
            label(
              "本人確認サービスを利用できません。しばらくしてからお試しください。",
              "Verification is unavailable. Please try again later.",
            ),
          ),
        ],
      }),
      alert<Msg>({
        tone: "danger",
        title: none(),
        body: [
          text(
            label(
              "送信できませんでした。接続を確認して再度お試しください。",
              "Could not send. Check your connection and try again.",
            ),
          ),
        ],
      }),
    ),
    h2(label("送信完了", "Success")),
    example(
      alert<Msg>({
        layout: "panel",
        tone: "success",
        id: "contact-success",
        titleId: "contact-success-title",
        title: some(
          label(
            "お問い合わせを受け付けました",
            "Message received",
          ),
        ),
        body: [
          el(
            "p",
            [],
            [
              text(
                label(
                  "ありがとうございます。担当者よりご連絡します。",
                  "Thank you. We will get back to you.",
                ),
              ),
            ],
          ),
        ],
      }),
    ),
    h2(
      label(
        "静的 HTML の組み立て",
        "Static HTML assembly",
      ),
    ),
    source(`import { none, some } from "plgg";
import { renderToString, text } from "plgg-view";
import { formView, textInput, alert } from "plggmatic";

const html = renderToString(formView({
  id: "contact-form",
  noValidate: true,
  fields: [textInput({
    id: "contact-email", name: "email",
    label: "Email", type: "email",
    required: true, autocomplete: "email",
    maxLength: 254, errorId: "err-email",
    value: "", placeholder: none(),
    error: none(), disabled: false,
  })],
  submitLabel: "Send", submitting: false,
  submitVariant: "outline",
}));
const success = renderToString(alert({
  layout: "panel", tone: "success",
  title: some("Message received"),
  titleId: "success-title",
  body: [text("Thank you.")],
}));`),
    para(
      label(
        "ページ用のスタイルシートには systemCss・appearanceCss・schemeCss・collectCss の出力を含めます。静的 HTML として描画するため onInput / onSubmit は省略可能です。declaredForm / fieldControl の text・textarea 宣言にも同じネイティブ属性を指定できます。",
        "Include systemCss, appearanceCss, schemeCss and collectCss output in the page stylesheet. onInput / onSubmit are optional. The text and textarea declarations in declaredForm / fieldControl accept the same native attributes.",
      ),
    ),
    h2(
      label(
        "スクリプトからの操作",
        "Plain script contract",
      ),
    ),
    source(`const field = document.getElementById("contact-email");
const error = document.getElementById("err-email");
field.setAttribute("aria-invalid", "true");
error.textContent = "Enter a valid email address.";
error.hidden = false;

// Clear without removing the linked live region.
field.removeAttribute("aria-invalid");
error.textContent = "";
error.hidden = true;

// Mount the server-rendered success HTML, then focus.
view.innerHTML = success;
document.getElementById("success-title").focus();`),
    table(
      [
        label("役割", "Role"),
        label(
          "コンポーネント / フック",
          "Component / hook",
        ),
      ],
      [
        [
          label(
            "フォーム / 入力欄",
            "Form / field",
          ),
          `formView / declaredForm · ${formClass} / ${fieldClass}`,
        ],
        [
          label(
            "必須表示 / エラー領域",
            "Required / error",
          ),
          `${fieldRequiredClass} / ${fieldErrorClass} · hidden · aria-live=polite`,
        ],
        [
          label("プライバシー案内", "Privacy"),
          `alert({ layout: "notice" }) · ${alertNoticeClass}`,
        ],
        [
          label("送信完了パネル", "Success"),
          `alert({ layout: "panel" }) · ${alertPanelClass} · role=status`,
        ],
        [
          label(
            "送信ボタン領域 / ボタン",
            "Actions / button",
          ),
          `formActions · ${actionsEndClass} / button · ${btnOutlineClass}`,
        ],
        [
          label(
            "送信失敗 / 注意通知",
            "Failure / warning",
          ),
          `alert({ tone: "danger" | "warning" }) · ${alertToneClass("danger")} / ${alertToneClass("warning")}`,
        ],
      ],
    ),
  ],
});
