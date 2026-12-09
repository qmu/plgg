import { type RootAttributes, setRootAttributes } from "plgg-view/Program/usecase/browser";
import { type Option, none, some } from "plgg";
import { type Html } from "plgg-view/Html/model/Html";
import { collectCssRules } from "plgg-view/Html/usecase/collectCss";
import {
  type RendererOptions,
  makeRenderer,
} from "plgg-view/Program/usecase/render";
import { makeSheet } from "plgg-view/Program/usecase/sheet";

/** Runs once per committed paint, with the previous committed model. */
export type AfterRender<Model> = (
  root: Element,
  previous: Option<Model>,
  current: Model,
) => void;

export const makeProgramRenderer = <Model, Msg>(
  root: Element,
  dispatch: (msg: Msg) => void,
  view: (model: Model) => Html<Msg>,
  afterRender?: AfterRender<Model>,
  options?: RendererOptions,
  rootAttributes?: (model: Model) => RootAttributes,
) => {
  const sheet = makeSheet();
  const render = makeRenderer(
    root,
    dispatch,
    options,
  );
  // A host may synchronously dispatch or unmount during reconciliation.
  const initial = new Map<string, string | null>();
  let applied: RootAttributes = {};
  let revision = 0;
  let previous: Option<Model> = none();
  return {
    paint: (model: Model): void => {
      const active = ++revision;
      const html = view(model);
      if (rootAttributes) {
        const next = rootAttributes(model);
        for (const name of Object.keys(applied)) {
          if (!Object.prototype.hasOwnProperty.call(next, name)) setRootAttributes(root, { [name]: initial.get(name) });
        }
        for (const name of Object.keys(next)) {
          if (!initial.has(name)) initial.set(name, root.getAttribute(name));
        }
        setRootAttributes(root, next);
        applied = next;
      }
      render(html);
      if (active !== revision) return;
      sheet.add(collectCssRules(html));
      const before = previous;
      previous = some(model);
      afterRender?.(root, before, model);
    },
    dispose: (): void => {
      revision++;
      render.dispose();
      setRootAttributes(root, Object.fromEntries(initial));
      sheet.dispose();
    },
  };
};
