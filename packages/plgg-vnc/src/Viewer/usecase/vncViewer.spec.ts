import { box, icon, none, some } from "plgg";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import {
  connected,
  disconnected,
} from "plgg-vnc/Client/model/VncStatus";
import {
  type VncFailure,
  authenticationFailed,
  connectionLost,
} from "plgg-vnc/Rfb/model/VncFailure";
import {
  englishLabels,
  japaneseLabels,
} from "plgg-vnc/Viewer/usecase/labels";
import {
  type ViewerModel,
  type ViewerMsg,
  initViewer,
  updateViewer,
  viewViewer,
} from "plgg-vnc/Viewer/usecase/vncViewer";

const options = {
  url: (target: string) => `ws://x/?t=${target}`,
  target: "desk:5900",
};
const after = (
  ...msgs: ReadonlyArray<ViewerMsg>
): ViewerModel =>
  msgs.reduce<ViewerModel>(
    (model, msg) => updateViewer(msg, model)[0],
    initViewer(options),
  );
const page = (
  model: ViewerModel,
  more: Readonly<{ viewOnly?: boolean }> = {},
) =>
  renderToString(
    viewViewer({ ...options, ...more })(model),
  );
const press: ViewerMsg = icon("ConnectPressed");
const password: ViewerMsg = {
  __tag: "Edited",
  content: { field: "password", value: "pw" },
};
const live = (number: number): ViewerMsg =>
  box("StatusChanged")({
    number,
    value: connected({
      name: "desk",
      width: 8,
      height: 6,
    }),
  });
const broken = (
  number: number,
  failure: VncFailure,
): ViewerMsg =>
  box("StatusChanged")({
    number,
    value: disconnected(some(failure)),
  });
const has = (html: string, part: string) =>
  check(html.includes(part), toBe(true));
const hasNot = (html: string, part: string) =>
  check(html.includes(part), toBe(false));

test("starts with the form, then shows the connection and its controls", () => {
  const form = page(after());
  const waiting = page(after(press));
  const running = page(after(press, live(1)));
  const watching = page(after(press, live(1)), {
    viewOnly: true,
  });
  return all([
    has(form, "desk:5900"),
    has(form, englishLabels.connect),
    has(waiting, englishLabels.connecting),
    has(waiting, englishLabels.cancel),
    hasNot(waiting, englishLabels.ctrlAltDel),
    has(running, "Connected: desk (8 × 6)"),
    has(running, englishLabels.disconnect),
    has(running, englishLabels.ctrlAltDel),
    has(watching, englishLabels.disconnect),
    hasNot(watching, englishLabels.ctrlAltDel),
  ]);
});

test("after a loss says so, and offers to connect again as before", () => {
  const lost = after(
    password,
    press,
    live(1),
    broken(1, connectionLost("gone")),
  );
  const html = page(lost);
  return all([
    has(html, englishLabels.notConnected),
    has(html, englishLabels.ConnectionLost),
    has(html, englishLabels.reconnect),
    hasNot(html, englishLabels.disconnect),
    check(lost.password, toBe("pw")),
    has(
      page(updateViewer(press, lost)[0]),
      englishLabels.connecting,
    ),
  ]);
});

test("forgets a password the server refused", () => {
  const refused = after(
    password,
    press,
    broken(1, authenticationFailed("no")),
  );
  return all([
    check(refused.password, toBe("")),
    has(
      page(refused),
      englishLabels.AuthenticationFailed,
    ),
  ]);
});

test("a wanted end is not shown as a failure", () => {
  const html = page(
    after(
      press,
      live(1),
      icon("DisconnectPressed"),
    ),
  );
  return all([
    has(html, englishLabels.ended),
    has(html, englishLabels.reconnect),
  ]);
});

test("a late word from an earlier attempt does not end the next", () => {
  const second = after(
    press,
    icon("DisconnectPressed"),
    press,
    broken(1, connectionLost("late")),
  );
  return has(
    page(second),
    englishLabels.connecting,
  );
});

test("operates the running connection only, and takes the remote clipboard", async () => {
  const calls: Array<string> = [];
  const connection = {
    disconnect: () => undefined,
    typeText: (t: string) =>
      void calls.push(`type ${t}`),
    sendClipboard: () => undefined,
    sendCtrlAltDel: () => undefined,
  };
  const type: ViewerMsg = box("Operated")(
    (c, text) => c.typeText(text),
  );
  const idle = updateViewer(type, after())[1];
  const running = after(
    press,
    box("Opened")({
      number: 1,
      value: connection,
    }),
    live(1),
    box("ClipboardArrived")("copied"),
  );
  const cmd = updateViewer(type, running)[1];
  const done =
    cmd.__tag === "CmdEffect"
      ? await cmd.content()
      : undefined;
  return all([
    check(idle.__tag, toBe("CmdNone")),
    check(done?.__tag, toBe("Done")),
    check(calls.join(), toBe("type copied")),
    check(running.text, toBe("copied")),
  ]);
});

test("speaks Japanese when asked to", () =>
  has(
    renderToString(
      viewViewer({
        ...options,
        labels: japaneseLabels,
      })(after()),
    ),
    japaneseLabels.target,
  ));

test("a model without options starts empty", () =>
  all([
    check(
      initViewer({ url: options.url }).target,
      toBe(""),
    ),
    check(
      disconnected(none()).__tag,
      toBe("Disconnected"),
    ),
  ]));
