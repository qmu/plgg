import {
  type SoftStr,
  fromNullable,
  matchOption,
} from "plgg";
import {
  type Html,
  type Flow,
  form,
  div,
  attr,
  onSubmit,
} from "plgg-view";
import { button } from "plggmatic/Component/usecase/button";
import {
  actionsClass,
  actionsEndClass,
  formClass,
} from "plggmatic/Meta/model/classHooks";

/** End-aligned native form actions, wrapping on narrow screens. */
export const formActions = <Msg>(
  children: ReadonlyArray<Flow<Msg>>,
): Html<Msg, "div"> =>
  div(
    [
      attr(
        "class",
        `${actionsClass} ${actionsEndClass}`,
      ),
    ],
    children,
  );

/**
 * The form assembly: a `<form>` (plgg-view already
 * `preventDefault`s `onSubmit`) wrapping the field
 * controls and a submit button. When `submitting`, the
 * submit button is natively disabled and dims (the
 * pending state; the CONTROLS are disabled by the
 * consumer passing `disabled` to each). One `onSubmit`
 * Msg — the consumer's `update` parses the drafts
 * (`parseForm`) and folds to field errors or the Action's
 * `Cmd`; this component owns no state. Omit onSubmit for
 * static HTML driven by a native submit listener. Native
 * attributes and the persistent afterSubmit slots need
 * no plgg-view runtime.
 */
export type FormViewProps<Msg> = Readonly<{
  fields: ReadonlyArray<Flow<Msg>>;
  submitLabel: SoftStr;
  submitting: boolean;
  onSubmit?: Msg;
  id?: SoftStr;
  noValidate?: boolean;
  submitDescribedBy?: SoftStr;
  submitVariant?: "primary" | "outline";
  afterSubmit?: ReadonlyArray<Flow<Msg>>;
}>;

export const formView = <Msg>({
  afterSubmit = [],
  noValidate = false,
  ...props
}: FormViewProps<Msg>): Html<Msg, "form"> =>
  form(
    [
      ...matchOption<
        Msg,
        ReadonlyArray<
          ReturnType<typeof onSubmit<Msg>>
        >
      >(
        () => [],
        (message) => [onSubmit(message)],
      )(fromNullable(props.onSubmit)),
      ...matchOption<
        SoftStr,
        ReadonlyArray<ReturnType<typeof attr>>
      >(
        () => [],
        (id) => [attr("id", id)],
      )(fromNullable(props.id)),
      ...(noValidate
        ? [attr("novalidate", "")]
        : []),
      attr("class", formClass),
    ],
    [
      ...props.fields,
      formActions([
        button<Msg>({
          type: "submit",
          disabled: props.submitting,
          label: props.submitting
            ? "Submitting…"
            : props.submitLabel,
          ...matchOption<
            SoftStr,
            Readonly<{ describedBy?: SoftStr }>
          >(
            () => ({}),
            (describedBy) => ({ describedBy }),
          )(
            fromNullable(props.submitDescribedBy),
          ),
          variant:
            props.submitVariant === "outline"
              ? "outline"
              : "primary",
        }),
      ]),
      ...afterSubmit,
    ],
  );
