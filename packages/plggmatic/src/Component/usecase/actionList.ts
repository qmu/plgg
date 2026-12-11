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
} from "plgg-view";
import {
  actionListClass,
  actionClass,
  actionTitleClass,
  actionMetaClass,
  actionNoteClass,
} from "plggmatic/Meta/model/classHooks";

/** One row of an {@link actionList}. */
export type ActionRow<Msg> = Readonly<{
  title: SoftStr;
  meta: Option<SoftStr>;
  note: Option<SoftStr>;
  current: boolean;
  onPress: Msg;
}>;

const optional = <Msg>(
  value: Option<SoftStr>,
  className: SoftStr,
): ReadonlyArray<Html<Msg>> =>
  matchOption<SoftStr, ReadonlyArray<Html<Msg>>>(
    () => [],
    (shown: SoftStr) => [
      el(
        "span",
        [attr("class", className)],
        [text(shown)],
      ),
    ],
  )(value);

/**
 * AN ACTION LIST: rows that each open something — a
 * conversation, a record, a step. A row is one button: its
 * name cut to one line, what stands at its end (a time, a
 * length) and a quiet note under it. The row that is open
 * carries `aria-current` and a full frame.
 */
export const actionList = <Msg>(
  rows: ReadonlyArray<ActionRow<Msg>>,
): Html<Msg> =>
  el(
    "ul",
    [attr("class", actionListClass)],
    rows.map((row: ActionRow<Msg>) =>
      el(
        "li",
        [],
        [
          el(
            "button",
            [
              attr("type", "button"),
              attr("class", actionClass),
              ...(row.current
                ? [attr("aria-current", "true")]
                : []),
              onClick(row.onPress),
            ],
            [
              el(
                "span",
                [attr("class", actionTitleClass)],
                [text(row.title)],
              ),
              ...optional<Msg>(
                row.meta,
                actionMetaClass,
              ),
              ...optional<Msg>(
                row.note,
                actionNoteClass,
              ),
            ],
          ),
        ],
      ),
    ),
  );
