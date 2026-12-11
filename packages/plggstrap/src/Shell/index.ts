/**
 * The plggstrap Shell module: the framework's STANDARD
 * SCREEN — what a product gets when it says "build it with
 * plggstrap" and nothing more. A sidebar pinned on the
 * left and the open pages sharing the width beside it
 * ({@link shell}), and the one call that styles it
 * ({@link kitCss}): the UI system's sheet, then an
 * appearance's.
 *
 * The two are kept apart. `System` says where things are
 * and how they behave; `Appearance` says how they look,
 * and the monochrome one is only the default. An explicit
 * named barrel (house style).
 */
export {
  type ShellPage,
  type ShellProps,
  type ShellDrawer,
  shell,
} from "plggstrap/Shell/usecase/shell";
export {
  type ShellBrandProps,
  shellBrand,
} from "plggstrap/Shell/usecase/shellBrand";
export {
  kitCss,
  kitSystemCss,
  kitTypesetCss,
  kitAppearanceCss,
} from "plggstrap/Shell/usecase/kit";
export {
  type KitPart,
  kitParts,
} from "plggstrap/Meta/model/parts";
export { systemCss } from "plggstrap/System/usecase/systemCss";
export {
  type Mark,
  type Appearance,
  monochrome,
  soft,
} from "plggstrap/Appearance/model/appearance";
export { appearanceCss } from "plggstrap/Appearance/usecase/appearanceCss";
export { asAppearance } from "plggstrap/Appearance/usecase/asAppearance";
