import {
  type SoftStr,
  fromNullable,
  matchOption,
} from "plgg";
import {
  type Html,
  button as buttonEl,
  text,
  attr,
  type_,
  onClick,
} from "plgg-view";
import {
  style_,
  pointer,
  decl,
} from "plggmatic/styleEntry";
import { focusRing } from "plggmatic/Component/model/interaction";

import {
  btnClass,
  btnPrimaryClass,
  btnOutlineClass,
  btnLinkClass,
} from "plggmatic/Meta/model/classHooks";

/**
 * A button's props. `onPress` is the typed `Msg` the
 * click produces (components are pure views — no
 * internal state); `disabled` is a real boolean, not a
 * styled look-alike. Omit onPress for native submission
 * or a static page whose script owns the action.
 */
export type ButtonProps<Msg> = Readonly<{
  label: SoftStr;
  onPress?: Msg;
  type?: "button" | "submit" | "reset";
  variant?: "primary" | "outline" | "link";
  describedBy?: SoftStr;
  disabled: boolean;
}>;

/**
 * The action component. **Recorded rule**: an action is
 * always a real `<button>` (default type="button", never a
 * div-with-onclick), and `disabled` is conveyed by MORE
 * than color — the native `disabled` attribute (which
 * also drops it from the tab order) plus a
 * `cursor:not-allowed` and reduced opacity, and the
 * hover/press feedback is withheld. Enabled buttons
 * carry the shared {@link focusRing}; the standard button
 * hooks provide hover feedback. The native :disabled
 * selector also follows changes made by a plain script.
 * Uses the standard button skin and token utilities.
 */
export const button = <Msg>({
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps<Msg>): Html<Msg, "button"> =>
  buttonEl(
    [
      type_(type),
      ...matchOption<
        SoftStr,
        ReadonlyArray<ReturnType<typeof attr>>
      >(
        () => [],
        (id) => [attr("aria-describedby", id)],
      )(fromNullable(props.describedBy)),
      ...(props.disabled
        ? [attr("disabled", "")]
        : matchOption<
            Msg,
            ReadonlyArray<
              ReturnType<typeof onClick<Msg>>
            >
          >(
            () => [],
            (message) => [onClick(message)],
          )(fromNullable(props.onPress))),
      style_(
        `${btnClass} ${
          variant === "outline"
            ? btnOutlineClass
            : variant === "link"
              ? btnLinkClass
              : btnPrimaryClass
        }`,
        pointer,
        focusRing,
        {
          selector: ":disabled",
          styles: [
            ...decl("cursor", "not-allowed"),
            ...decl("opacity", "0.6"),
          ],
        },
      ),
    ],
    [text(props.label)],
  );
