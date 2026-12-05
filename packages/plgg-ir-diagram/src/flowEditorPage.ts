import { none } from "plgg";
import { type Html } from "plgg-view";
import {
  sandbox,
  cmdNone,
  cmdEffect,
  type Cmd,
} from "plgg-view/client";
import {
  button,
  cluster,
  selectInput,
  textInput,
} from "plggmatic";
import { mountSheet } from "plgg-ir-diagram/mountSheet";
import {
  type Library,
  type Store,
  readLibrary,
  writeLibrary,
  currentDrawing,
  withSource,
  renamed,
  opened,
  added,
  removed,
} from "plgg-ir-diagram/flowLibrary";

/**
 * THE ONLINE EDITOR: the sheet with its DSL panel, and a
 * bar above it that keeps the visitor's diagrams in the
 * browser — choose one, name it, start a new one, delete
 * one, download its source. Every edit on the sheet is
 * saved as it happens.
 */
type Act = (
  library: Library,
) => readonly [Library, Cmd<Act>];

const english = () =>
  document.documentElement.lang.startsWith("en");
const say = (ja: string, en: string) =>
  english() ? en : ja;

const browserStore: Store = {
  get: (key) => localStorage.getItem(key),
  set: (key, value) =>
    localStorage.setItem(key, value),
};

const download = (
  name: string,
  source: string,
) => {
  const url = URL.createObjectURL(
    new Blob([source], { type: "text/plain" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name || "diagram"}.flow`;
  a.click();
  URL.revokeObjectURL(url);
};

export const mountEditor = (
  root: Element,
  sample: string,
) => {
  const untitled = say("無題の図", "Untitled");
  const bar = document.createElement("div");
  const stage = document.createElement("div");
  // the bar on top, the sheet filling the rest of the page
  bar.style.cssText = "padding:.5rem 1rem;flex:none";
  stage.style.cssText =
    "flex:1;min-height:0;display:flex;flex-direction:column";
  if (root instanceof HTMLElement)
    root.style.cssText =
      "display:flex;flex-direction:column;height:100%;min-height:0";
  root.replaceChildren(bar, stage);

  // the stored library is the one source of truth: the
  // sheet writes its source into it, the bar reads it back
  const read = () =>
    readLibrary(
      browserStore,
      sample,
      say("サンプル", "Sample"),
    );
  const keep = (library: Library) =>
    writeLibrary(browserStore, library);

  const show = (library: Library) => {
    const drawing = currentDrawing(library);
    const host = document.createElement("div");
    host.style.cssText = "flex:1;min-height:0";
    stage.replaceChildren(host);
    mountSheet(
      host,
      drawing.source,
      true,
      [],
      false,
      (text) =>
        keep(
          withSource(drawing.id, text)(read()),
        ),
    );
  };

  const settle = (): Act => (m) => [m, cmdNone()];
  // change the stored library, then show what it holds
  const store =
    (
      fn: (library: Library) => Library,
      remount: boolean,
    ): Act =>
    () => {
      const next = fn(read());
      keep(next);
      return [
        next,
        remount
          ? cmdEffect<Act>(async () => {
              show(next);
              return settle();
            })
          : cmdNone(),
      ];
    };

  const view = (m: Library): Html<Act> => {
    const drawing = currentDrawing(m);
    return cluster<Act>([
      selectInput<Act>({
        name: "flow-editor-drawing",
        label: say("図", "Diagram"),
        value: drawing.id,
        options: m.drawings.map((d) => ({
          value: d.id,
          label: d.name || untitled,
        })),
        error: none(),
        disabled: false,
        onChange: (id: string) => store(opened(id), true),
      }),
      textInput<Act>({
        name: "flow-editor-name",
        label: say("名前", "Name"),
        value: drawing.name,
        placeholder: none(),
        error: none(),
        disabled: false,
        onInput: (name: string) =>
          store(renamed(drawing.id, name), false),
      }),
      button<Act>({
        label: say("新しい図", "New diagram"),
        variant: "outline",
        disabled: false,
        onPress: store(
          added(
            "node A at -150 0\nnode B at 150 0\nA -> B",
            untitled,
          ),
          true,
        ),
      }),
      button<Act>({
        label: say(
          "ソースを保存",
          "Download source",
        ),
        variant: "outline",
        disabled: false,
        onPress: (library: Library) => [
          library,
          cmdEffect<Act>(async () => {
            const now = currentDrawing(read());
            download(now.name, now.source);
            return settle();
          }),
        ],
      }),
      button<Act>({
        label: say(
          "この図を削除",
          "Delete diagram",
        ),
        variant: "outline",
        disabled: m.drawings.length < 2,
        onPress: store(removed(drawing.id), true),
      }),
    ]);
  };

  const initial = read();
  keep(initial);
  show(initial);
  sandbox<Library, Act>({
    init: [initial, cmdNone()],
    view,
    update: (act, m) => act(m),
  })(bar);
};
