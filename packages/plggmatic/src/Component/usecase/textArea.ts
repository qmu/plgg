import {
  type SoftStr,
  type Option,
  matchOption,
  fromNullable,
} from "plgg";
import {
  type Html,
  slot,
  textarea,
  text,
  attr,
  id_,
  name_,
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
 * A multi-line text control, controlled when onInput is
 * set — `textInput`'s sibling for prose drafts. Same recorded rules: value
 * from props, labelled by id, `aria-invalid`/
 * `aria-describedby` error wiring, disabled = native +
 * `pm-disabled` + withheld hover. The value rides both
 * the `value` attribute (the runtime's controlled sync)
 * and the text child (SSR's initial render). Omit onInput
 * for static HTML; native constraints and independent
 * id/name values do not need the plgg-view runtime.
 */
export type TextAreaProps<Msg> =
  TextControlOptions &
    Readonly<{
      name: SoftStr;
      label: SoftStr;
      value: SoftStr;
      placeholder: Option<SoftStr>;
      error: Option<SoftStr>;
      disabled: boolean;
      onInput?: (value: SoftStr) => Msg;
      rows?: number;
    }>;

export const textArea = <Msg>({
  name,
  id = name,
  ...props
}: TextAreaProps<Msg>): Html<Msg, "div"> =>
  slot(
    [attr("class", fieldClass)],
    [
      fieldLabel<Msg>(
        id,
        props.label,
        props.required,
      ),
      textarea(
        [
          id_(id),
          name_(name),
          value_(props.value),
          ...matchOption<
            number,
            ReadonlyArray<ReturnType<typeof attr>>
          >(
            () => [],
            (rows) => [
              attr("rows", String(rows)),
            ],
          )(fromNullable(props.rows)),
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
        [text(props.value)],
      ),
      ...fieldError<Msg>(
        id,
        props.error,
        props.errorId,
      ),
    ],
  );
