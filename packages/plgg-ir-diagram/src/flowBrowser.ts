import { sheetToolNames } from "plgg-ir-diagram/flowSheet";
import { mountSheet } from "plgg-ir-diagram/mountSheet";
import { mountEditor } from "plgg-ir-diagram/flowEditorPage";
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
    : mountSheet(
        root,
        props.code,
        true,
        names,
        true,
      );
};
