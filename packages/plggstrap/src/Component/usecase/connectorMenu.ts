import { motionVar } from "plggstrap/Style/model/motion";
import { type SoftStr } from "plgg";
import {
  connectorMenuClass,
  connectorToggleClass,
  connectorPanelClass,
  connectorFieldClass,
  connectorCopyClass,
  connectorLinksClass,
} from "plggstrap/Meta/model/classHooks";
import {
  type Html,
  details,
  summary,
  div,
  p,
  strong,
  code,
  button,
  a,
  ul,
  li,
  svg,
  rect,
  path,
  attr,
  class_,
  text,
} from "plgg-view";
import { colorVar } from "plggstrap/Style/model/token";
import { defaultTheme } from "plggstrap/Style/model/theme";

// Baked at module load against the default theme, like
// the language switch: the values resolve through the
// `--pm-*` variables at paint time.
const cvar = colorVar(defaultTheme);

/**
 * One line a reader copies to connect: what it is, and
 * the text itself (an endpoint, a command).
 */
export type ConnectorField = Readonly<{
  label: SoftStr;
  value: SoftStr;
}>;

/**
 * A shortcut to the screen where a service adds a
 * connector, e.g. Claude's organization settings.
 */
export type ConnectorLink = Readonly<{
  label: SoftStr;
  href: SoftStr;
}>;

/**
 * The connector menu's props. `label` names the control
 * for assistive technology; `heading` and `lead` open the
 * panel; `fields` are the lines to copy; `opens` says
 * which way the panel drops.
 */
export type ConnectorMenuProps = Readonly<{
  label: SoftStr;
  heading: SoftStr;
  lead: SoftStr;
  fields: ReadonlyArray<ConnectorField>;
  opens: "up" | "down";
  /** Names each copy button, e.g. "コピー". */
  copyLabel: SoftStr;
  /** The toast a finished copy shows. */
  copied: SoftStr;
  /** Where each service adds a connector. */
  links?: ReadonlyArray<ConnectorLink>;
}>;

// a plug: two prongs and a cord, the shape every
// connector setting is drawn with
const plug: Html<never, "svg"> = svg(
  [
    attr("viewBox", "0 0 24 24"),
    attr("fill", "none"),
    attr("stroke", "currentColor"),
    attr("stroke-width", "2"),
    attr("stroke-linecap", "round"),
    attr("stroke-linejoin", "round"),
    attr("aria-hidden", "true"),
  ],
  [
    path([attr("d", "M9 2v6")], []),
    path([attr("d", "M15 2v6")], []),
    path(
      [attr("d", "M6 8h12v3a6 6 0 0 1-12 0z")],
      [],
    ),
    path([attr("d", "M12 17v5")], []),
  ],
);

// the clipboard the code blocks' copy button draws
const clipboard: Html<never, "svg"> = svg(
  [
    attr("width", "16"),
    attr("height", "16"),
    attr("viewBox", "0 0 16 16"),
    attr("fill", "none"),
    attr("stroke", "currentColor"),
    attr("stroke-width", "1.3"),
    attr("aria-hidden", "true"),
  ],
  [
    rect(
      [
        attr("x", "5.5"),
        attr("y", "1.5"),
        attr("width", "8"),
        attr("height", "10"),
        attr("rx", "1.5"),
      ],
      [],
    ),
    path(
      [
        attr(
          "d",
          "M3.5 4.5v8.5a1.5 1.5 0 0 0 1.5 1.5h6",
        ),
      ],
      [],
    ),
  ],
);

const field =
  (copyLabel: SoftStr) =>
  (f: ConnectorField): Html<never, "div"> =>
    div(
      [class_(connectorFieldClass)],
      [
        strong([], [text(f.label)]),
        div(
          [],
          [
            code([], [text(f.value)]),
            button(
              [
                attr("type", "button"),
                class_(connectorCopyClass),
                attr(
                  "aria-label",
                  copyLabel + ": " + f.label,
                ),
                attr("data-copy", f.value),
              ],
              [clipboard],
            ),
          ],
        ),
      ],
    );

/**
 * The connector menu: a plug that lets down how to
 * connect an agent to the site — its MCP endpoint and the
 * command that registers it. Static, a native
 * disclosure like the language switch, so it opens with
 * no script; each value selects whole on a click, and its
 * clipboard button (wired by `connectorCopyInitScript`)
 * copies it and says so in a toast.
 */
export const connectorMenu = (
  props: ConnectorMenuProps,
): Html<never, "details"> =>
  details(
    [
      class_(connectorMenuClass),
      attr("data-opens", props.opens),
      attr("data-copied", props.copied),
    ],
    [
      summary(
        [
          class_(connectorToggleClass),
          attr("aria-label", props.label),
        ],
        [plug],
      ),
      div(
        [class_(connectorPanelClass)],
        [
          strong([], [text(props.heading)]),
          p([], [text(props.lead)]),
          ...props.fields.map(
            field(props.copyLabel),
          ),
          ...(props.links?.length
            ? [
                ul(
                  [class_(connectorLinksClass)],
                  props.links.map((l) =>
                    li(
                      [],
                      [
                        a(
                          [
                            attr("href", l.href),
                            attr(
                              "target",
                              "_blank",
                            ),
                            attr(
                              "rel",
                              "noopener noreferrer",
                            ),
                          ],
                          [text(l.label)],
                        ),
                      ],
                    ),
                  ),
                ),
              ]
            : []),
        ],
      ),
    ],
  );

export {
  connectorMenuClass,
  connectorToggleClass,
  connectorPanelClass,
  connectorFieldClass,
  connectorCopyClass,
  connectorLinksClass,
};

const menu = `.${connectorMenuClass}`;
const toggle = `.${connectorToggleClass}`;
const panel = `.${connectorPanelClass}`;
const item = `.${connectorFieldClass}`;
const copy = `.${connectorCopyClass}`;
const links = `.${connectorLinksClass}`;

/**
 * The menu's chrome as one escape-safe CSS body, the
 * toggle drawn like the language switch it sits beside,
 * the panel a bordered card on `surface` whose values
 * stand on `surface-2` with a hairline, so they read in
 * both schemes. Composed into the kit's appearance half.
 */
export const connectorMenuCss: SoftStr =
  `${menu}{position:relative;display:inline-flex}` +
  `${toggle}{display:inline-flex;align-items:center;` +
  `justify-content:center;width:2rem;height:2rem;` +
  `border:0;border-radius:var(--${defaultTheme.prefix}-radius);background:none;` +
  `color:${cvar("text")};cursor:pointer;list-style:none;` +
  `transition:background-color ${motionVar()("quick")} ${motionVar()("fade")}}` +
  `${toggle}::-webkit-details-marker{display:none}` +
  `${toggle}:hover,${menu}[open] ${toggle}{background:color-mix(in srgb,${cvar("text")} 7%,transparent)}` +
  `${toggle}:focus-visible{outline:1.5px solid ` +
  `${cvar("text")};outline-offset:2px}` +
  `${toggle} svg{display:block;width:18px;height:18px}` +
  `${panel}{position:absolute;z-index:60;` +
  `width:min(22rem,calc(100vw - 2rem));` +
  `padding:.75rem;display:flex;flex-direction:column;` +
  `gap:.5rem;background:${cvar("surface")};` +
  `color:${cvar("text")};` +
  `border:1px solid ${cvar("border")};border-radius:var(--${defaultTheme.prefix}-radius);` +
  `box-shadow:0 .2rem .65rem color-mix(in srgb,${cvar("text")} 12%,transparent);` +
  `font-size:.8125rem;line-height:1.5}` +
  `${menu}[data-opens="down"] ${panel}{` +
  `top:calc(100% + 4px);right:0}` +
  `${menu}[data-opens="up"] ${panel}{` +
  `bottom:calc(100% + 4px);left:0}` +
  `${panel} strong{font-weight:600}` +
  `${panel} p{margin:0;color:${cvar("muted")}}` +
  `${item}{display:flex;flex-direction:column;gap:.2rem}` +
  `${item} strong{font-weight:400;font-size:.75rem;` +
  `color:${cvar("muted")}}` +
  `${item} div{display:flex;align-items:stretch;gap:.3rem}` +
  `${item} code{flex:1;min-width:0;display:block;padding:.35rem .5rem;` +
  `border:1px solid ${cvar("border")};border-radius:var(--${defaultTheme.prefix}-radius);` +
  `background:${cvar("surface-2")};` +
  `font-family:ui-monospace,SFMono-Regular,Menlo,monospace;` +
  `font-size:.75rem;overflow-wrap:anywhere;` +
  `user-select:all;-webkit-user-select:all}` +
  `${copy}{flex:none;display:inline-flex;align-items:center;` +
  `justify-content:center;width:1.9rem;padding:0;` +
  `border:1px solid ${cvar("border")};border-radius:var(--${defaultTheme.prefix}-radius);` +
  `background:none;color:${cvar("muted")};cursor:pointer}` +
  `${copy}:hover,${copy}:focus-visible{color:${cvar("text")};` +
  `background:color-mix(in srgb,${cvar("text")} 7%,transparent);outline:0}` +
  `${links}{margin:0;padding:.5rem 0 0;list-style:none;` +
  `display:flex;flex-direction:column;gap:.25rem;` +
  `border-top:1px solid ${cvar("border")}}` +
  `${links} a{color:${cvar("text")};text-decoration:underline;` +
  `text-underline-offset:2px}`;
