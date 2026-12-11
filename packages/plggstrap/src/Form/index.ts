/**
 * The plggstrap Form module (ticket 12): the headless
 * form machinery the control components render against —
 * the caster-parse fold ("parse, don't validate": the
 * only validation is the cast that produces the typed
 * payload), the control-kind and submission-state unions,
 * and the form assembly. DOM-free where it can be; the
 * views compose plgg-view element builders.
 */
export {
  type ControlKind,
  controlKinds,
} from "plggstrap/Form/model/control";
export {
  type SubmissionState,
  idleSubmission,
  pendingSubmission,
  isPending,
} from "plggstrap/Form/model/submission";
export {
  type FieldSpec,
  type FormErrors,
  type Payload,
  parseForm,
  errorFor,
} from "plggstrap/Form/usecase/parseForm";
export {
  type FormViewProps,
  formView,
  formActions,
} from "plggstrap/Form/usecase/formView";

export {
  type TextControlOptions,
  fieldLabel,
  errorId,
  errorAria,
  fieldError,
} from "plggstrap/Component/usecase/controlParts";
// The declared form composes the Component controls, so it
// lives here, above them.
export {
  type Control,
  type FormField,
  type FieldState,
  type DeclaredFormProps,
  fieldControl,
  declaredForm,
} from "plggstrap/Form/usecase/declaredForm";
