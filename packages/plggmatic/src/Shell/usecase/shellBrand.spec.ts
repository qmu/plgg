import {
  test,
  check,
  all,
  toBe,
  toContain,
  not,
} from "plgg-test";
import { none, some } from "plgg";
import { renderToString } from "plgg-view";
import { defaultTheme } from "plggmatic/Style/model/theme";
import { maxWidth } from "plggmatic/Style/model/breakpoint";
import {
  monochrome,
  soft,
} from "plggmatic/Appearance/model/appearance";
import {
  kitSystemCss,
  kitAppearanceCss,
} from "plggmatic/Shell/usecase/kit";
import { shellBrand } from "plggmatic/Shell/usecase/shellBrand";
import {
  shellBrandSystemCss,
  shellBrandAppearanceCss,
} from "plggmatic/Appearance/usecase/shellBrandCss";

test("without a home label the brand keeps its original plain text", () =>
  check(
    renderToString(
      shellBrand({
        fullLabel: "Acme",
        homeLabel: none(),
        home: "/docs/",
        atHome: false,
      }),
    ),
    toBe(
      '<a href="/docs/" class="pm-shell-brand">Acme</a>',
    ),
  ));

test("two escaped labels share one home link and its current state", () =>
  check(
    renderToString(
      shellBrand(
        {
          fullLabel: "Acme & <Co>",
          homeLabel: some("<ホーム> & Home"),
          home: "/ja/",
          atHome: true,
        },
        ["consumer-brand"],
      ),
    ),
    toBe(
      '<a href="/ja/" aria-current="page" class="consumer-brand pm-shell-brand"><span class="pm-shell-brand-full">Acme &amp; &lt;Co&gt;</span><span class="pm-shell-brand-home">&lt;ホーム&gt; &amp; Home</span></a>',
    ),
  ));

test("the kit switches real labels at the drawer boundary, for every theme prefix", () =>
  all(
    ["pm", "custom"].map((prefix) => {
      const theme = { ...defaultTheme, prefix };
      const css = shellBrandSystemCss(theme);
      return all([
        check(
          css,
          toContain(
            `.${prefix}-shell-brand-full{display:inline}\n.${prefix}-shell-brand-home{display:none}`,
          ),
        ),
        check(
          css,
          toContain(
            `@media ${maxWidth("lg")}{\n.${prefix}-shell-brand-full{display:none}\n.${prefix}-shell-brand-home{display:inline}\n}`,
          ),
        ),
        check(css, not(toContain("content:"))),
        check(
          kitSystemCss(theme),
          toContain(css),
        ),
      ]);
    }),
  ));

test("both appearances dress the same link without changing label visibility", () =>
  all(
    [monochrome, soft].map((appearance) => {
      const css =
        shellBrandAppearanceCss(defaultTheme)(
          appearance,
        );
      return all([
        check(
          kitAppearanceCss(
            defaultTheme,
            appearance,
          ),
          toContain(css),
        ),
        check(css, not(toContain("display:"))),
        check(css, not(toContain("@media"))),
        check(
          css,
          toContain(
            `border-radius:${appearance.radius}`,
          ),
        ),
        check(
          css,
          toContain(
            ".pm-shell-brand:focus-visible",
          ),
        ),
        check(
          css,
          toContain(
            ".pm-shell-brand[aria-current]",
          ),
        ),
      ]);
    }),
  ));
