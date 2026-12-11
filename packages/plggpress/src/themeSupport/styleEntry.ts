/**
 * The `plggpress/themeSupport/styleEntry` subpath — now a
 * THIN RE-EXPORT of the real `plggstrap/style` surface.
 *
 * plggpress once vendored a byte-for-byte COPY of
 * plggstrap's Style/Component/Meta layers under
 * `themeSupport/` because it did not depend on the
 * framework. Mission
 * `plggpress-column-layout-and-voice-ai-editing` retires
 * that copy: plggpress now takes a real `plggstrap`
 * dependency and renders through the framework, so the
 * theme surface is the framework's own. This module stays
 * only as the historical import path the theme layer
 * (`shell`, `baseCss`, `navBar`, `appearanceScripts`)
 * still spells — every symbol it forwards is
 * `plggstrap/style`'s, unchanged. The monochrome qmu
 * palette is plggstrap's `defaultTheme`, so the visual
 * result is identical.
 */
export * from "plggstrap/style";
