// @plgg-test-environment dom
import { onFiles_ } from "plgg-view/Html/model/Attribute";
import { all, check, test, toBe } from "plgg-test";
import { Browser } from "plgg-view/Program/usecase/browser";
import { cmdBatch } from "plgg-view/Program/model/Cmd";
import { runBrowserEffect, runCmd } from "plgg-view/Program/usecase/effects";

test("Browser.listen forwards typed generic EventTarget events and disposes its own listener", () => {
  class ValueEvent extends Event {
    readonly value: number;
    constructor(value: number) {
      super("value");
      this.value = value;
    }
  }
  const target = new EventTarget();
  const received: number[] = [];
  const stop = Browser.listen<ValueEvent>(target, "value", event => received.push(event.value));
  const stopOther = Browser.listen<ValueEvent>(target, "value", event => received.push(event.value * 10));
  target.dispatchEvent(new ValueEvent(2));
  stop();
  target.dispatchEvent(new ValueEvent(3));
  stopOther();
  target.dispatchEvent(new ValueEvent(4));
  return all([
    check(received.join(","), toBe("2,20,30")),
  ]);
});

test("Browser.setValidity writes only to the named mounted control and optionally reports", () => {
  const calls: string[] = [];
  const root = Object.assign(document.createElement("div"), { ownerDocument: document });
  const control = Object.assign(document.createElement("input"), {
    setCustomValidity: (message: string) => calls.push(message),
    reportValidity: () => calls.push("report"),
  });
  const id = "tested-control";
  control.setAttribute("id", id);
  root.appendChild(control);
  document.body.appendChild(root);
  const run = (command: ReturnType<typeof Browser.setValidity>): void =>
    runCmd(command, () => undefined, effect => runBrowserEffect(effect, root, () => undefined));
  run(Browser.setValidity(id, "invalid", true));
  run(Browser.setValidity(id, ""));
  run(Browser.setValidity("missing", "invalid", true));
  root.remove();
  return check(calls.join(","), toBe("invalid,report,"));
});

test("onFiles_ reads files and clears only the picker that opts into reselection", () => {
  const file = { name: "example.csv" } as File;
  const decode = (reset: boolean) => {
    const control = Object.assign(document.createElement("input"), {
      files: [file],
      value: "example.csv",
    });
    const attr = onFiles_(files => files[0]?.name, reset);
    const event = new Event("change");
    Object.defineProperty(event, "currentTarget", { value: control });
    const msg = attr.__tag === "EventHandler" ? attr.content.toMsg(event) : undefined;
    return [msg?.content, control.value].join(":");
  };
  return all([
    check(decode(false), toBe("example.csv:example.csv")),
    check(decode(true), toBe("example.csv:")),
  ]);
});

test("focus, blur and scrollIntoView target the named element within the mount", () => {
  const calls: string[] = [];
  const root = Object.assign(document.createElement("div"), { ownerDocument: document });
  const input = Object.assign(document.createElement("input"), {
    focus: (options?: FocusOptions) => calls.push(options?.preventScroll ? "focus" : "unexpected focus"),
    blur: () => calls.push("blur"),
    scrollIntoView: (options?: ScrollIntoViewOptions) => calls.push(options?.inline === "nearest" ? "scroll" : "unexpected scroll"),
  });
  const id = "focus-target";
  input.setAttribute("id", id);
  root.appendChild(input);
  document.body.appendChild(root);
  const external = Object.assign(document.createElement("input"), { focus: () => calls.push("external") });
  external.setAttribute("id", "external-target");
  document.body.appendChild(external);
  runCmd(cmdBatch([
    Browser.focus(id, { preventScroll: true }),
    Browser.scrollIntoView(id, { inline: "nearest" }),
    Browser.blur(id),
    Browser.focus("external-target"),
  ]), () => undefined, effect => runBrowserEffect(effect, root, () => undefined));
  external.remove();
  root.remove();
  return check(calls.join(","), toBe("focus,scroll,blur"));
});
