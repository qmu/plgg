import { sheetToolNames } from "plgg-ir-diagram/flowSheet";
import { mountSheet } from "plgg-ir-diagram/mountSheet";
import { mountEditor } from "plgg-ir-diagram/flowEditorPage";
import { parseSpec } from "plgg-flow/dsl";
import { arrangementKey } from "plgg-ir-diagram/arranged";

// a plain fence is read in its page: still, its linked
// nodes opening beside it; `edit` hands the reader the
// board to turn and change. A sheet placed by its relations
// is placed again when its column changes enough that it
// would be arranged otherwise.
const stillSheet = (
  root: Element,
  code: string,
  options: readonly string[],
) => {
  const mount = () =>
    mountSheet(
      root,
      code,
      true,
      sheetToolNames(options.join(" ")),
      true,
      undefined,
      !options.includes("edit"),
    );
  const parsed = parseSpec(code);
  let dispose = mount();
  if (parsed.__tag === "Err") return dispose;
  const keyAt = () =>
    arrangementKey(
      parsed.content,
      root.clientWidth,
    );
  let key = keyAt();
  const observer = new ResizeObserver(() => {
    const next = keyAt();
    if (next === key || root.clientWidth === 0)
      return;
    key = next;
    dispose?.();
    dispose = mount();
  });
  observer.observe(root);
  return () => {
    observer.disconnect();
    dispose?.();
  };
};

// plgg-bundle exposes the entry module.exports as its ESM default.
module.exports = (
  root: Element,
  props: Readonly<{ code: string; info: string }>,
) => {
  const options = props.info.split(/\s+/);
  const names = sheetToolNames(props.info);
  if (options.includes("editor"))
    return mountEditor(root, props.code);
  return names.length ||
    options.includes("fill") ||
    options.includes("dsl")
    ? mountSheet(
        root,
        props.code,
        options.includes("dsl"),
        names,
      )
    : stillSheet(root, props.code, options);
};
