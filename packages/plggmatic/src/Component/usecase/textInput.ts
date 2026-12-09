import {
  type SoftStr,
  type Option,
  matchOption,
  fromNullable,
  getOr,
} from "plgg";
import {
  type Html,
  slot,
  input,
  attr,
  id_,
  name_,
  type_,
  value_,
  placeholder_,
  disabled_,
  onInput,
} from "plgg-view";
import { style_ } from "plgg-view/style";
import {
  focusRing,
  hoverDim,
  dimFade,
} from "plggmatic/Component/model/interaction";
import {
  disabledClass,
  fieldClass,
  inputClass,
} from "plggmatic/Meta/model/classHooks";
import {
  type TextControlOptions,
  textControlAttributes,
  fieldLabel,
  errorAria,
  fieldError,
} from "plggmatic/Component/usecase/controlParts";

/**
 * A single-line text input, controlled when onInput is
 * set. Its value comes from props (never internal state), it is associated
 * with a real `<label>` by id, renders its error via
 * `aria-invalid` + `aria-describedby`, and — the recorded
 * interaction rule — a disabled input wears the native
 * attribute AND more-than-colour (a `pm-disabled` class:
 * dimmed + `not-allowed` cursor) AND withholds hover
 * feedback. `focusRing` on focus. Native constraints and
 * independent id/name values also work in renderToString;
 * omit onInput when a plain script owns the form.
 */
export type TextInputProps<Msg> =
  TextControlOptions &
    Readonly<{
      name: SoftStr;
      label: SoftStr;
      value: SoftStr;
      placeholder: Option<SoftStr>;
      error: Option<SoftStr>;
      disabled: boolean;
      onInput?: (value: SoftStr) => Msg;
      type?:
        | "text"
        | "email"
        | "tel"
        | "url"
        | "search"
        | "password";
    }>;

export const textInput = <Msg>({
  name,
  id = name,
  ...props
}: TextInputProps<Msg>): Html<Msg, "div"> =>
  slot(
    [attr("class", fieldClass)],
    [
      fieldLabel<Msg>(
        id,
        props.label,
        props.required,
      ),
      input(
        [
          id_(id),
          name_(name),
          type_(
            getOr("text")(
              fromNullable(props.type),
            ),
          ),
          value_(props.value),
          ...matchOption<
            SoftStr,
            ReadonlyArray<
              ReturnType<typeof placeholder_>
            >
          >(
            () => [],
            (p: SoftStr) => [placeholder_(p)],
          )(props.placeholder),
          ...errorAria(id, props.error, props),
          ...textControlAttributes(props),
          ...disabled_(props.disabled),
          style_(
            inputClass,
            focusRing,
            ...(props.disabled
              ? [disabledClass]
              : [dimFade, hoverDim]),
          ),
          ...matchOption<
            (value: SoftStr) => Msg,
            ReadonlyArray<
              ReturnType<typeof onInput<Msg>>
            >
          >(
            () => [],
            (handler) => [onInput(handler)],
          )(fromNullable(props.onInput)),
        ],
        [],
      ),
      ...fieldError<Msg>(
        id,
        props.error,
        props.errorId,
      ),
    ],
  );
