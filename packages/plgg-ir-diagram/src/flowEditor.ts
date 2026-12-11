import { statusClass } from "plggstrap/hooks";
import {
  fitFlow,
  flowView,
  viewAt,
  type Flow,
  type Change,
} from "plgg-flow";
import {
  parseSpec,
  applySpec,
} from "plgg-flow/dsl";
import { sourceFlow } from "plgg-ir-diagram/flow";
import {
  attr,
  el,
  text,
  mapHtml,
  onClick,
  onInput,
  type Html,
} from "plgg-view";
import {
  cmdNone,
  sandbox,
} from "plgg-view/client";

type Model = Readonly<{
  source: string;
  flow: Flow;
  max: boolean;
  error?: string;
}>;
type Edit = (model: Model) => Model;

/**
 * The four corners of a square: pointing out to open the
 * board full screen, pointing in to bring it back.
 */
const cornerIcon = (max: boolean): Html<Edit> =>
  el(
    "svg",
    [
      attr("viewBox", "0 0 16 16"),
      attr("width", "16"),
      attr("height", "16"),
      attr("aria-hidden", "true"),
      attr("fill", "none"),
      attr("stroke", "currentColor"),
      attr("stroke-width", "1.5"),
    ],
    [
      el(
        "path",
        [
          attr(
            "d",
            max
              ? "M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4"
              : "M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4",
          ),
        ],
        [],
      ),
    ],
  );

/** Mount the interactive board for a `plgg-flow` block. */
export const mountFlow = (
  root: Element,
  source: string,
) => {
  const first = sourceFlow(source);
  if (first.__tag === "Err") return;
  const change =
    (fn: Change): Edit =>
    (m) => ({ ...m, flow: fn(m.flow) });
  const button = (label: string, fn: Change) =>
    el(
      "button",
      [
        attr("type", "button"),
        onClick(change(fn)),
      ],
      [text(label)],
    );
  const retype =
    (value: string): Edit =>
    (m) => {
      const r = parseSpec(value);
      return r.__tag === "Err"
        ? {
            ...m,
            source: value,
            error: r.content,
          }
        : {
            source: value,
            flow: applySpec(r.content)(m.flow),
            max: m.max,
          };
    };
  // full screen and back; a full-screen board re-fits
  const toggle: Edit = (m) => ({
    ...m,
    max: !m.max,
    flow: fitFlow(m.flow),
  });
  const view = (m: Model): Html<Edit> =>
    el(
      "figure",
      [
        attr(
          "class",
          m.max ? "plgg-flow max" : "plgg-flow",
        ),
      ],
      [
        mapHtml(change)(flowView(m.flow)),
        // the view controls belong to the full screen only
        ...(m.max
          ? [
              el(
                "div",
                [attr("class", "controls")],
                [
                  button("平面", viewAt(0, 0)),
                  button(
                    "立体",
                    viewAt(-0.48, 0.42),
                  ),
                  button("全体", fitFlow),
                ],
              ),
            ]
          : []),
        ...(m.error
          ? [
              el(
                "div",
                [
                  attr("class", statusClass),
                  attr("data-error", ""),
                  attr("aria-live", "polite"),
                ],
                [text(m.error)],
              ),
            ]
          : []),
        el(
          "button",
          [
            attr("type", "button"),
            attr("class", "maximise"),
            attr(
              "aria-label",
              m.max
                ? "元の大きさに戻す"
                : "全画面で開く",
            ),
            attr(
              "aria-pressed",
              m.max ? "true" : "false",
            ),
            onClick(toggle),
          ],
          [cornerIcon(m.max)],
        ),
        ...(m.max
          ? [
              el(
                "aside",
                [attr("class", "source")],
                [
                  el(
                    "textarea",
                    [
                      attr(
                        "aria-label",
                        "図のソース",
                      ),
                      attr("spellcheck", "false"),
                      attr("value", m.source),
                      onInput(retype),
                    ],
                    [],
                  ),
                ],
              ),
            ]
          : []),
      ],
    );
  root.replaceChildren();
  return sandbox<Model, Edit>({
    init: [
      {
        source,
        flow: first.content,
        max: false,
      },
      cmdNone(),
    ],
    view,
    update: (edit, m) => [edit(m), cmdNone()],
  })(root);
};
