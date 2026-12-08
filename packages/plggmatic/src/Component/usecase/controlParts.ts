import {
  type SoftStr,
  type Option,
  isSome,
  matchOption,
  getOr,
  fromNullable,
} from "plgg";
import {
  type Html,
  type Attribute,
  label,
  span,
  text,
  attr,
  for_,
  id_,
} from "plgg-view";
import {
  fieldErrorClass,
  fieldLabelClass,
  fieldRequiredClass,
} from "plggmatic/Meta/model/classHooks";

/**
 * The shared accessibility + labelling pieces every form
 * control uses (ticket 12), so label association, the
 * `aria-invalid`/`aria-describedby` error wiring, and the
 * polite live error text are framework-owned and
 * identical across `textInput`/`textArea`/`selectInput`/
 * `checkbox` — spec-asserted once here.
 */

/**
 * Native text-control attributes shared by direct and
 * declared fields. Omitted ids retain the name-based
 * defaults; a static page can choose its own DOM ids
 * independently of the submitted field names.
 */
export type TextControlOptions = Readonly<{
  id?: SoftStr;
  required?: boolean;
  errorId?: SoftStr;
  describedBy?: SoftStr;
  autocomplete?: SoftStr;
  maxLength?: number;
}>;

/** The `<label for=id>` associated with a control by id. */
export const fieldLabel = <Msg>(
  name: SoftStr,
  labelText: SoftStr,
  required: boolean = false,
): Html<Msg, "label"> =>
  label(
    [for_(name), attr("class", fieldLabelClass)],
    [
      text(labelText),
      ...(required
        ? [
            span<Msg>(
              [
                attr("class", fieldRequiredClass),
                attr("aria-hidden", "true"),
              ],
              [text(" *")],
            ),
          ]
        : []),
    ],
  );

/**
 * The id a control's error text carries and its
 * `aria-describedby` points at.
 */
export const errorId = (name: SoftStr): SoftStr =>
  `${name}-error`;

/**
 * Always links the persistent error slot, retaining any
 * caller-provided help ids. Only a present error sets
 * `aria-invalid`; a plain script can toggle it later.
 */
export const errorAria = (
  name: SoftStr,
  error: Option<SoftStr>,
  options: TextControlOptions = {},
): ReadonlyArray<Attribute<never>> => [
  ...(isSome(error)
    ? [attr("aria-invalid", "true")]
    : []),
  attr(
    "aria-describedby",
    [
      getOr(errorId(name))(
        fromNullable(options.errorId),
      ),
      getOr("")(
        fromNullable(options.describedBy),
      ),
    ]
      .filter((id) => id.length > 0)
      .join(" "),
  ),
];

/**
 * The error text node (in the `danger` text role),
 * carrying the id `aria-describedby` references. The
 * empty slot stays in static HTML with `hidden`, ready
 * for a script to fill via textContent and reveal. A
 * polite live region avoids interrupting each field.
 */
export const fieldError = <Msg>(
  name: SoftStr,
  error: Option<SoftStr>,
  id: SoftStr = errorId(name),
): ReadonlyArray<Html<Msg>> => [
  span(
    [
      id_(id),
      attr("class", fieldErrorClass),
      attr("aria-live", "polite"),
      ...(isSome(error)
        ? []
        : [attr("hidden", "")]),
    ],
    [text(getOr("")(error))],
  ),
];

/** Native constraints need no runtime to reach the DOM. */
export const textControlAttributes = (
  options: TextControlOptions,
): ReadonlyArray<Attribute<never>> => [
  ...(options.required === true
    ? [attr("required", "")]
    : []),
  ...matchOption<
    SoftStr,
    ReadonlyArray<Attribute<never>>
  >(
    () => [],
    (value) => [attr("autocomplete", value)],
  )(fromNullable(options.autocomplete)),
  ...matchOption<
    number,
    ReadonlyArray<Attribute<never>>
  >(
    () => [],
    (value) => [attr("maxlength", String(value))],
  )(fromNullable(options.maxLength)),
];
