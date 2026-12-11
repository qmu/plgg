import {
  type SoftStr,
  type Option,
  matchOption,
} from "plgg";
import {
  type Html,
  el,
  text,
  attr,
  onClick,
  onInput,
} from "plgg-view";
import {
  transcriptClass,
  exchangeClass,
  saidClass,
  saidLabelClass,
  replyClass,
  replyPartClass,
  replyLabelClass,
  replyFootClass,
  replyUsageClass,
  composerClass,
  composerInputClass,
  composerBarClass,
  composerToolClass,
  composerGapClass,
  composerSendClass,
  paletteClass,
  paletteOptionClass,
  paletteNameClass,
  paletteDescClass,
} from "plggmatic/Meta/model/classHooks";

/** One exchange: what was said, and the replies to it. */
export type Exchange<Msg> = Readonly<{
  who: SoftStr;
  said: SoftStr;
  replies: ReadonlyArray<Reply<Msg>>;
}>;

/** One reply card: labelled sections and a foot line. */
export type Reply<Msg> = Readonly<{
  parts: ReadonlyArray<
    Readonly<{
      label: SoftStr;
      body: ReadonlyArray<Html<Msg>>;
    }>
  >;
  usage: Option<SoftStr>;
  current: boolean;
}>;

const replyView = <Msg>(
  reply: Reply<Msg>,
): Html<Msg> =>
  el(
    "div",
    [
      attr("class", replyClass),
      ...(reply.current
        ? [attr("aria-current", "true")]
        : []),
    ],
    [
      ...reply.parts.map((part) =>
        el(
          "div",
          [attr("class", replyPartClass)],
          [
            el(
              "small",
              [attr("class", replyLabelClass)],
              [text(part.label)],
            ),
            ...part.body,
          ],
        ),
      ),
      ...matchOption<
        SoftStr,
        ReadonlyArray<Html<Msg>>
      >(
        () => [],
        (usage: SoftStr) => [
          el(
            "div",
            [attr("class", replyFootClass)],
            [
              el(
                "span",
                [attr("class", replyUsageClass)],
                [text(usage)],
              ),
            ],
          ),
        ],
      )(reply.usage),
    ],
  );

/**
 * A TRANSCRIPT: a conversation read top to bottom. What the
 * person said stands on the right as a filled block; each
 * reply is a framed card of labelled sections with a quiet
 * foot line saying what it took. The current reply is
 * framed more strongly.
 */
export const transcript = <Msg>(
  exchanges: ReadonlyArray<Exchange<Msg>>,
): Html<Msg> =>
  el(
    "div",
    [attr("class", transcriptClass)],
    exchanges.map((exchange) =>
      el(
        "section",
        [attr("class", exchangeClass)],
        [
          el(
            "div",
            [attr("class", saidClass)],
            [
              el(
                "small",
                [attr("class", saidLabelClass)],
                [text(exchange.who)],
              ),
              text(exchange.said),
            ],
          ),
          ...exchange.replies.map((reply) =>
            replyView(reply),
          ),
        ],
      ),
    ),
  );

/** One setting on the composer's bar. */
export type ComposerTool<Msg> = Readonly<{
  label: SoftStr;
  onPress: Msg;
}>;

export type ComposerProps<Msg> = Readonly<{
  value: SoftStr;
  placeholder: SoftStr;
  label: SoftStr;
  tools: ReadonlyArray<ComposerTool<Msg>>;
  sendLabel: SoftStr;
  canSend: boolean;
  onInput: (value: SoftStr) => Msg;
  onSend: Msg;
}>;

/**
 * A COMPOSER: one framed thing — the text on top, and under
 * it a bar with small settings on the left and the one send
 * action at the end.
 */
export const composer = <Msg>(
  props: ComposerProps<Msg>,
): Html<Msg> =>
  el(
    "div",
    [attr("class", composerClass)],
    [
      el(
        "textarea",
        [
          attr("class", composerInputClass),
          attr("aria-label", props.label),
          attr("placeholder", props.placeholder),
          attr("rows", "1"),
          onInput(props.onInput),
        ],
        [text(props.value)],
      ),
      el(
        "div",
        [attr("class", composerBarClass)],
        [
          ...props.tools.map((tool) =>
            el(
              "button",
              [
                attr("type", "button"),
                attr("class", composerToolClass),
                onClick(tool.onPress),
              ],
              [text(tool.label)],
            ),
          ),
          el(
            "span",
            [attr("class", composerGapClass)],
            [],
          ),
          el(
            "button",
            [
              attr("type", "button"),
              attr("class", composerSendClass),
              ...(props.canSend
                ? []
                : [attr("disabled", "")]),
              onClick(props.onSend),
            ],
            [text(props.sendLabel)],
          ),
        ],
      ),
    ],
  );

/** One suggestion of a {@link palette}. */
export type PaletteOption<Msg> = Readonly<{
  name: SoftStr;
  description: SoftStr;
  selected: boolean;
  onPick: Msg;
}>;

/**
 * A PALETTE: what can be typed next — a name in the code
 * face and what it does. The highlighted suggestion carries
 * `aria-selected`.
 */
export const palette = <Msg>(
  label: SoftStr,
  options: ReadonlyArray<PaletteOption<Msg>>,
): Html<Msg> =>
  el(
    "div",
    [
      attr("class", paletteClass),
      attr("role", "listbox"),
      attr("aria-label", label),
    ],
    options.map((option) =>
      el(
        "button",
        [
          attr("type", "button"),
          attr("role", "option"),
          attr("class", paletteOptionClass),
          attr(
            "aria-selected",
            option.selected ? "true" : "false",
          ),
          onClick(option.onPick),
        ],
        [
          el(
            "span",
            [attr("class", paletteNameClass)],
            [text(option.name)],
          ),
          el(
            "span",
            [attr("class", paletteDescClass)],
            [text(option.description)],
          ),
        ],
      ),
    ),
  );
