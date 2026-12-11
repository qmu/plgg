import {
  test,
  check,
  all,
  toContain,
} from "plgg-test";
import { none, some } from "plgg";
import { renderToString, text } from "plgg-view";
import {
  transcript,
  composer,
  palette,
} from "plggstrap/Component/usecase/conversation";
import { kitCss } from "plggstrap/Shell/usecase/kit";
import { defaultTheme } from "plggstrap/Style";

test("a transcript sets what was said apart from the framed replies", () => {
  const html = renderToString(
    transcript([
      {
        who: "You",
        said: "Read the report",
        replies: [
          {
            parts: [
              {
                label: "Agent",
                body: [text("Done.")],
              },
            ],
            usage: some("2 requests"),
            current: true,
          },
          {
            parts: [],
            usage: none(),
            current: false,
          },
        ],
      },
    ]),
  );
  return all([
    check(
      html,
      toContain(
        '<div class="pm-said"><small class="pm-said-label">You</small>Read the report</div>',
      ),
    ),
    check(
      html,
      toContain(
        '<div class="pm-reply" aria-current="true"><div class="pm-reply-part">',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-reply-usage">2 requests</span>',
      ),
    ),
  ]);
});

test("a composer holds the text and a bar ending in send", () => {
  const html = renderToString(
    composer({
      value: "",
      placeholder: "Ask",
      label: "Request",
      tools: [
        { label: "Model", onPress: "model" },
      ],
      sendLabel: "Send",
      canSend: false,
      onInput: (v: string) => v,
      onSend: "send",
    }),
  );
  return all([
    check(
      html,
      toContain('class="pm-composer-input"'),
    ),
    check(
      html,
      toContain(
        '<button type="button" class="pm-composer-send" disabled="">Send</button>',
      ),
    ),
  ]);
});

test("a palette is a listbox of named suggestions", () =>
  check(
    renderToString(
      palette("Commands", [
        {
          name: "/help",
          description: "List commands",
          selected: true,
          onPick: "help",
        },
      ]),
    ),
    toContain(
      'role="option" class="pm-palette-option" aria-selected="true"><span class="pm-palette-name">/help</span>',
    ),
  ));

test("the kit lays out the conversation parts", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(
      css,
      toContain(
        ".pm-transcript{flex:1 1 auto;min-height:0;overflow-x:clip;overflow-y:auto}",
      ),
    ),
    check(
      css,
      toContain(".pm-said{margin:1.5rem 0 1rem;"),
    ),
    check(
      css,
      toContain(
        ".pm-composer-stop:disabled{display:none}",
      ),
    ),
  ]);
});
