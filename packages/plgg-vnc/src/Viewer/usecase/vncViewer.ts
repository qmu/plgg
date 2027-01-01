import {
  type Box,
  type Icon,
  type Option,
  type SoftStr,
  box,
  icon,
  isNone,
  match,
  none,
  pattern,
  some,
} from "plgg";
import {
  type Html,
  div,
  managedHost,
  slot,
  text,
} from "plgg-view";
import {
  type Cmd,
  application,
  cmdEffect,
  cmdNone,
} from "plgg-view/client";
import {
  alert,
  button,
  cluster,
  formView,
  statusLine,
  textArea,
  textInput,
} from "plggstrap";
import {
  type VncStatus,
  connecting,
} from "plgg-vnc/Client/model/VncStatus";
import {
  type VncConnection,
  connectVnc,
} from "plgg-vnc/Client/usecase/connectVnc";
import {
  type ViewerLabels,
  englishLabels,
} from "plgg-vnc/Viewer/usecase/labels";

export type ViewerOptions = Readonly<{
  /** The WebSocket address for what the user typed as the
   * VNC server, e.g. the bridge with `?target=`. */
  url: (target: SoftStr) => SoftStr;
  /** What the server field starts with. */
  target?: SoftStr;
  viewOnly?: boolean;
  labels?: ViewerLabels;
}>;

/**
 * `NotConnected` carries the last session's outcome, if there
 * was one; `Attempt` a number that makes each connection a
 * mount of its own.
 */
type Phase =
  | Box<"NotConnected", Option<VncStatus>>
  | Box<
      "Attempt",
      Readonly<{
        number: number;
        status: VncStatus;
        connection: Option<VncConnection>;
      }>
    >;

export type ViewerModel = Readonly<{
  target: SoftStr;
  username: SoftStr;
  password: SoftStr;
  text: SoftStr;
  attempts: number;
  phase: Phase;
}>;

/** Something done to the running connection. The text is given
 * when it happens, not when the button was drawn: the two can
 * be a repaint apart. */
type Operation = (
  connection: VncConnection,
  text: SoftStr,
) => void;

/** What a connection reports, with the attempt it belongs to:
 * a late word from an earlier one must not touch the next. */
type FromAttempt<T> = Readonly<{
  number: number;
  value: T;
}>;

export type ViewerMsg =
  | Box<
      "Edited",
      Readonly<{
        field:
          | "target"
          | "username"
          | "password"
          | "text";
        value: SoftStr;
      }>
    >
  | Icon<"ConnectPressed">
  | Icon<"DisconnectPressed">
  | Box<"Opened", FromAttempt<VncConnection>>
  | Box<"StatusChanged", FromAttempt<VncStatus>>
  | Box<"ClipboardArrived", SoftStr>
  | Box<"Operated", Operation>
  | Icon<"Done">;

type Field = "target" | "username" | "password";

const edited =
  (field: Field | "text") =>
  (value: SoftStr): ViewerMsg =>
    box("Edited")({ field, value });

const notConnected$ = () =>
  pattern("NotConnected")();
const attempt$ = () => pattern("Attempt")();

export const initViewer = (
  options: ViewerOptions,
): ViewerModel => ({
  target: options.target ?? "",
  username: "",
  password: "",
  text: "",
  attempts: 0,
  phase: box("NotConnected")(none()),
});

const isCurrent = (
  phase: Phase,
  number: number,
): phase is Extract<
  Phase,
  { __tag: "Attempt" }
> =>
  phase.__tag === "Attempt" &&
  phase.content.number === number;

/** Ends the attempt, keeping what was typed for the next one
 * — but not a password the server has just refused. */
const ended = (
  model: ViewerModel,
  status: VncStatus,
): ViewerModel => ({
  ...model,
  password:
    status.__tag === "Disconnected" &&
    status.content.__tag === "Some" &&
    status.content.content.__tag ===
      "AuthenticationFailed"
      ? ""
      : model.password,
  phase: box("NotConnected")(some(status)),
});

export const updateViewer = (
  msg: ViewerMsg,
  model: ViewerModel,
): readonly [ViewerModel, Cmd<ViewerMsg>] => {
  const phase = model.phase;
  switch (msg.__tag) {
    case "Edited":
      return [
        {
          ...model,
          [msg.content.field]: msg.content.value,
        },
        cmdNone(),
      ];
    case "ConnectPressed":
      return phase.__tag === "Attempt"
        ? [model, cmdNone()]
        : [
            {
              ...model,
              attempts: model.attempts + 1,
              phase: box("Attempt")({
                number: model.attempts + 1,
                status: connecting(),
                connection: none(),
              }),
            },
            cmdNone(),
          ];
    case "DisconnectPressed":
      // the canvas leaves the page, and its cleanup ends the
      // connection
      return phase.__tag === "Attempt"
        ? [
            ended(
              model,
              box("Disconnected")(none()),
            ),
            cmdNone(),
          ]
        : [model, cmdNone()];
    case "Opened":
      return isCurrent(phase, msg.content.number)
        ? [
            {
              ...model,
              phase: box("Attempt")({
                ...phase.content,
                connection: some(
                  msg.content.value,
                ),
              }),
            },
            cmdNone(),
          ]
        : [model, cmdNone()];
    case "StatusChanged":
      return !isCurrent(phase, msg.content.number)
        ? [model, cmdNone()]
        : msg.content.value.__tag ===
            "Disconnected"
          ? [
              ended(model, msg.content.value),
              cmdNone(),
            ]
          : [
              {
                ...model,
                phase: box("Attempt")({
                  ...phase.content,
                  status: msg.content.value,
                }),
              },
              cmdNone(),
            ];
    case "ClipboardArrived":
      return [
        { ...model, text: msg.content },
        cmdNone(),
      ];
    case "Operated":
      return phase.__tag === "Attempt" &&
        phase.content.connection.__tag === "Some"
        ? [
            model,
            operate(
              msg.content,
              phase.content.connection.content,
              model.text,
            ),
          ]
        : [model, cmdNone()];
    case "Done":
      return [model, cmdNone()];
  }
};

const operate = (
  action: Operation,
  connection: VncConnection,
  value: SoftStr,
): Cmd<ViewerMsg> =>
  cmdEffect(async () => {
    action(connection, value);
    return icon("Done");
  });

/** What the last session ended with, said so that it cannot
 * be taken for a running one. */
const outcome = (
  labels: ViewerLabels,
  last: Option<VncStatus>,
): ReadonlyArray<
  Html<ViewerMsg, "div" | "section">
> => {
  if (
    isNone(last) ||
    last.content.__tag !== "Disconnected"
  ) {
    return [];
  }
  const failure = last.content.content;
  return [
    alert<ViewerMsg>({
      tone: isNone(failure) ? "info" : "danger",
      title: some(labels.notConnected),
      body: [
        div(
          [],
          [
            text(
              isNone(failure)
                ? labels.ended
                : labels[failure.content.__tag],
            ),
          ],
        ),
      ],
    }),
  ];
};

const field = (
  name: Field,
  model: ViewerModel,
  options: Readonly<{
    label: SoftStr;
    hint: SoftStr;
    autocomplete: SoftStr;
    required: boolean;
  }>,
): Html<ViewerMsg, "div"> =>
  textInput<ViewerMsg>({
    name: `vnc-${name}`,
    label: options.label,
    value: model[name],
    placeholder:
      options.hint === ""
        ? none()
        : some(options.hint),
    error: none(),
    disabled: false,
    required: options.required,
    autocomplete: options.autocomplete,
    type:
      name === "password" ? "password" : "text",
    onInput: edited(name),
  });

const connectForm = (
  labels: ViewerLabels,
  model: ViewerModel,
  last: Option<VncStatus>,
): Html<ViewerMsg> =>
  formView<ViewerMsg>({
    fields: [
      ...outcome(labels, last),
      field("target", model, {
        label: labels.target,
        hint: labels.targetHint,
        autocomplete: "off",
        required: true,
      }),
      field("username", model, {
        label: labels.username,
        hint: labels.usernameHint,
        autocomplete: "off",
        required: false,
      }),
      field("password", model, {
        label: labels.password,
        hint: "",
        autocomplete: "off",
        required: false,
      }),
    ],
    submitLabel: isNone(last)
      ? labels.connect
      : labels.reconnect,
    submitting: false,
    onSubmit: icon("ConnectPressed"),
  });

const action = (
  label: SoftStr,
  onPress: ViewerMsg,
  disabled = false,
): Html<ViewerMsg> =>
  button<ViewerMsg>({
    label,
    onPress,
    variant: "outline",
    disabled,
  });

const operated = (run: Operation): ViewerMsg =>
  box("Operated")(run);

const session = (
  options: ViewerOptions,
  labels: ViewerLabels,
  model: ViewerModel,
  number: number,
  status: VncStatus,
): Html<ViewerMsg> => {
  const live = status.__tag === "Connected";
  return slot(
    [],
    [
      cluster<ViewerMsg>([
        statusLine<ViewerMsg>({
          text:
            status.__tag === "Connected"
              ? `${labels.connected}: ${status.content.name} (${status.content.width} × ${status.content.height})`
              : labels.connecting,
          tone: none(),
        }),
        action(
          live
            ? labels.disconnect
            : labels.cancel,
          icon("DisconnectPressed"),
        ),
        ...(live && options.viewOnly !== true
          ? [
              action(
                labels.ctrlAltDel,
                operated((c) =>
                  c.sendCtrlAltDel(),
                ),
              ),
            ]
          : []),
      ]),
      managedHost<ViewerMsg>(
        `vnc-${number}`,
        [],
        {
          mount: (host, dispatch) =>
            mountScreen(
              options,
              model,
              number,
              host,
              dispatch,
            ),
          update: () => undefined,
        },
      ),
      ...(live && options.viewOnly !== true
        ? [
            textArea<ViewerMsg>({
              name: "vnc-text",
              label: labels.text,
              value: model.text,
              placeholder: none(),
              error: none(),
              disabled: false,
              rows: 2,
              onInput: edited("text"),
            }),
            cluster<ViewerMsg>([
              action(
                labels.typeText,
                operated((c, value) =>
                  c.typeText(value),
                ),
                model.text === "",
              ),
              action(
                labels.sendClipboard,
                operated((c, value) =>
                  c.sendClipboard(value),
                ),
                model.text === "",
              ),
            ]),
          ]
        : []),
    ],
  );
};

/** Puts a canvas on the page and connects it; taking it off
 * again — by whatever way — disconnects. */
const mountScreen = (
  options: ViewerOptions,
  model: ViewerModel,
  number: number,
  host: Element,
  dispatch: (msg: ViewerMsg) => void,
): (() => void) => {
  const canvas =
    host.ownerDocument.createElement("canvas");
  // a drawing surface fitted to its place, not a UI part
  canvas.style.display = "block";
  canvas.style.maxWidth = "100%";
  canvas.setAttribute(
    "aria-label",
    options.labels?.target ??
      englishLabels.target,
  );
  // nothing to see or to focus before there is a screen
  canvas.hidden = true;
  host.append(canvas);
  const connection = connectVnc({
    url: options.url(model.target.trim()),
    canvas,
    username: model.username,
    password: model.password,
    viewOnly: options.viewOnly === true,
    onStatus: (status) => {
      if (status.__tag === "Connected") {
        canvas.hidden = false;
        canvas.focus({ preventScroll: true });
      }
      dispatch(
        box("StatusChanged")({
          number,
          value: status,
        }),
      );
    },
    onClipboard: (value) =>
      dispatch(box("ClipboardArrived")(value)),
  });
  queueMicrotask(() =>
    dispatch(
      box("Opened")({
        number,
        value: connection,
      }),
    ),
  );
  return () => {
    connection.disconnect();
    canvas.remove();
  };
};

export const viewViewer =
  (options: ViewerOptions) =>
  (model: ViewerModel): Html<ViewerMsg> => {
    const labels =
      options.labels ?? englishLabels;
    return match(model.phase)(
      [
        notConnected$(),
        ({ content }): Html<ViewerMsg> =>
          connectForm(labels, model, content),
      ],
      [
        attempt$(),
        ({ content }): Html<ViewerMsg> =>
          session(
            options,
            labels,
            model,
            content.number,
            content.status,
          ),
      ],
    );
  };

/**
 * Mounts the ready-made viewer — connection form, screen,
 * controls, and the way back after an end — into an element
 * of any page, and returns its unmount, which also ends a
 * running connection. An app written with plgg-view can embed
 * `initViewer`, `updateViewer` and `viewViewer` instead.
 */
export const mountVncViewer =
  (options: ViewerOptions) =>
  (container: Element): (() => void) =>
    application<ViewerModel, ViewerMsg>({
      init: () => [
        initViewer(options),
        cmdNone(),
      ],
      update: updateViewer,
      view: viewViewer(options),
      // the page's address is not the viewer's business
      onUrlChange: () => icon("Done"),
    })(container);
