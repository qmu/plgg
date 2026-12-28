import { arrangeSpec } from "plgg-ir-diagram/arranged";
import {
  session,
  edit,
  apply,
  diagram,
  travelSheet,
  fileUpdate,
  type Action,
  type Session,
} from "plgg-ir-diagram/sheetSession";
import { some, none, isSome } from "plgg";
import {
  el,
  attr,
  mapHtml,
  text,
  onEvent,
  type Html,
} from "plgg-view";
import {
  custom,
  subBatch,
  sandbox,
  cmdNone,
} from "plgg-view/client";
import {
  selectedNodes,
  deleteSelected,
  reflow,
  type Change,
  type Flow,
} from "plgg-flow";
import {
  parseSpec,
  printSpec,
  specFlow,
} from "plgg-flow/dsl";
import {
  type Travel,
  roomFrames,
  sheetHint,
  stillHint,
  resetViewButton,
  addButton,
  removeButton,
  addSheetNode,
  sheetToolbar,
  sheetTools,
  sheetHelp,
  createDslPanel,
  sheetStage,
  observeFrame,
  fitDemo,
  naturalSize,
  resizeDemo,
  roomsOpening,
  readSheetSource,
} from "plgg-ir-diagram/flowSheet";
import {
  followLink,
  markOpened,
} from "plgg-ir-diagram/nodeLinks";

// The maximise control and its way back: a press, a close
// and Escape, written as one attribute the stylesheet reads.
const wireMaximise = (
  root: Element,
  options: AddEventListenerOptions,
) => {
  const sheet = root.querySelector(".flow-sheet");
  const maximise = (on: boolean) => {
    sheet?.setAttribute("data-max", String(on));
    root
      .querySelector(".maximise")
      ?.setAttribute("aria-pressed", String(on));
  };
  const maximised = () =>
    sheet?.getAttribute("data-max") === "true";
  root
    .querySelector(".maximise")
    ?.addEventListener(
      "click",
      () => maximise(!maximised()),
      options,
    );
  root
    .querySelector("[data-close-max]")
    ?.addEventListener(
      "click",
      () => maximise(false),
      options,
    );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && maximised())
        maximise(false);
    },
    options,
  );
};

let mountedSheets = 0;
export const mountSheet = (
  root: Element,
  code: string,
  dsl: boolean,
  names: readonly string[] = [],
  // a plain fence: the board alone in the page, the DSL
  // editor and properties beside it only while maximised
  dslOnMax = false,
  // told the sheet's source text after every change, so a
  // host (the online editor) can keep it
  onSource: (text: string) => void = () => {},
  // a diagram in a document is read, not worked: it
  // neither turns, pans, zooms, selects nor edits; a
  // node with a link opens it, beside the page
  still = false,
) => {
  const sheetId = ++mountedSheets;
  const parsed = parseSpec(code);
  if (parsed.__tag === "Err") return;
  const width =
    root instanceof HTMLElement &&
    root.clientWidth > 0
      ? root.clientWidth
      : 736;
  const written = specFlow(
    arrangeSpec(parsed.content, width),
  );
  // read in a page, a sheet too wide for its column is
  // placed in it instead of drawn too small to read
  const flow = still
    ? reflow(width)(written)
    : written;
  // a plain flat fence is as tall as its diagram drawn
  // to the column's width, never taller than one pixel
  // a unit: no band of empty board above and below
  if (
    dslOnMax &&
    !flow.rooms &&
    flow.camera.pitch === 0 &&
    flow.camera.yaw === 0 &&
    root instanceof HTMLElement
  ) {
    const size = naturalSize(flow),
      margin = 96,
      room = root.clientWidth - margin,
      fit =
        size.width > 0 && room > 0
          ? Math.min(1, room / size.width)
          : 1;
    root.style.setProperty(
      "--board-height",
      `${Math.round(
        Math.min(
          // a sheet placed in a column is read downward
          flow === written ? 760 : Infinity,
          Math.max(
            200,
            // the board's own fit keeps 96 units, which a
            // narrow board draws wider than 96 pixels
            size.height * fit +
              margin *
                Math.max(
                  1,
                  (900 / root.clientWidth) * 0.55,
                ) +
              // its last card clears the corner control
              (flow === written ? 0 : 32),
          ),
        ),
      )}px`,
    );
  }
  const opened = fitDemo(
    flow.rooms ? roomsOpening(flow) : flow,
  );
  const initial: Session = {
    ...session(opened, parsed.content.rules),
    dsl: { text: code, flow: opened },
  };
  const navigate = (way: Travel) =>
    edit((s) => {
      const next = travelSheet(way)(s);
      const fitted =
        next.flow.camera === next.fittedCamera;
      const flow = resizeDemo(
        next.flow,
        s.flow.frame?.y ?? 580,
        fitted,
        s.flow.cover,
        s.flow.sheetInsets,
      );
      return {
        ...next,
        flow,
        fittedCamera: fitted
          ? flow.camera
          : next.fittedCamera,
      };
    });
  const change = (fn: Change, fit = false) =>
    edit((s) => {
      const next = apply(fn, fit)(s);
      return fit
        ? {
            ...next,
            fittedCamera: next.flow.camera,
          }
        : next;
    });
  const toggle: Action = (s) => ({
    ...s,
    help: !s.help,
  });
  const retype = (value: string, edited?: Flow) =>
    edit((s) => {
      const draft = readSheetSource(
        value,
        s.flow,
        s.rules,
        edited,
      );
      const next = apply(() => draft.flow)(s);
      return {
        ...next,
        rules: draft.rules,
        fittedCamera:
          draft.flow.camera !== s.flow.camera
            ? draft.flow.camera
            : s.fittedCamera,
        dsl: {
          text: value,
          flow: draft.flow,
          error: draft.error,
        },
      };
    });
  const controls = (m: Session) => {
    const current = m.flow;
    return el<Action>(
      "div",
      [attr("class", "board-controls")],
      [
        sheetToolbar(
          navigate,
          !!m.before.length,
          !!m.after.length,
          (fn) => change(fn, true),
          current.layered?.options.layerAxis
            ? "layer"
            : !!current.rooms,
          [
            ...names.flatMap((name) => {
              const tool = sheetTools.get(name);
              return !tool
                ? []
                : "view" in tool
                  ? [board(tool.view(current))]
                  : [
                      el(
                        "span",
                        [
                          attr(
                            "class",
                            "session-tool",
                          ),
                        ],
                        [
                          el(
                            "button",
                            [
                              attr(
                                "type",
                                "button",
                              ),
                              attr(
                                "class",
                                "tool-trigger",
                              ),
                              attr(
                                "title",
                                tool.label,
                              ),
                              attr(
                                "aria-label",
                                tool.label,
                              ),
                              attr(
                                "data-icon",
                                tool.icon,
                              ),
                              attr(
                                "popovertarget",
                                `tool-${sheetId}-${name}`,
                              ),
                            ],
                            [text(tool.label)],
                          ),
                          el(
                            "div",
                            [
                              attr(
                                "id",
                                `tool-${sheetId}-${name}`,
                              ),
                              attr(
                                "class",
                                "tool-content",
                              ),
                              attr(
                                "popover",
                                "auto",
                              ),
                            ],
                            tool.sessionView(m),
                          ),
                        ],
                      ),
                    ];
            }),
            ...(selectedNodes(current).length ||
            current.activeEdge
              ? [
                  removeButton(
                    change(deleteSelected),
                  ),
                ]
              : []),
            addButton(change(addSheetNode)),
          ],
          current,
        ),
      ],
    );
  };
  const frame = observeFrame<Action>(
    root,
    (height, cover, insets) => (m) => {
      const fitted =
        m.flow.camera === m.fittedCamera ||
        m.flow.cover !== cover ||
        JSON.stringify(m.flow.sheetInsets) !==
          JSON.stringify(insets);
      const flow = resizeDemo(
        m.flow,
        height,
        fitted,
        cover,
        insets,
      );
      return {
        ...m,
        flow,
        fittedCamera: fitted
          ? flow.camera
          : m.fittedCamera,
        ...(m.dsl?.flow === m.flow
          ? { dsl: { ...m.dsl, flow } }
          : {}),
      };
    },
  );
  const compact = window.matchMedia(
    "(max-width:759px),(orientation:landscape) and (max-height:499px)",
  );
  // a still diagram's camera moves; what it shows does
  // not: its nodes, wires and selection stay as written
  const seen = (fn: Change): Change =>
    !still
      ? fn
      : (f) => {
          const { activeEdge: _, ...state } =
            fn(f);
          return {
            ...state,
            nodes: f.nodes,
            edges: f.edges,
            selected: f.selected,
            source: f.source,
            ...(f.selection
              ? { selection: f.selection }
              : {}),
            ...(f.activeEdge
              ? { activeEdge: f.activeEdge }
              : {}),
          };
        };
  const board = mapHtml(
    (fn: Change): Action =>
      (m) => {
        const next = change((f) => {
          const state = seen(fn)(f);
          const settled =
            f.rooms &&
            !state.manualZoom &&
            isSome(f.drag) &&
            f.drag.content.mode === "orbit" &&
            !isSome(state.drag);
          return settled ||
            state.focus !== f.focus
            ? fitDemo(state)
            : state;
        })(m);
        if (
          compact.matches &&
          (selectedNodes(next.flow).some(
            (id) =>
              !selectedNodes(m.flow).includes(id),
          ) ||
            (next.flow.activeEdge &&
              m.flow.activeEdge !==
                next.flow.activeEdge))
        ) {
          root
            .querySelector(".flow-sheet")
            ?.setAttribute("data-level", "half");
        }
        return next;
      },
  );
  const panel = createDslPanel(
    change,
    toggle,
    retype,
  );
  // the view the diagram opened with, turned and zoomed
  // as it was written and fitted to the board as it is
  const backToOpening: Action = (m) => {
    const flow = fitDemo({
      ...m.flow,
      camera: opened.camera,
      manualZoom: false,
    });
    return {
      ...m,
      flow,
      fittedCamera: flow.camera,
    };
  };
  const stillInput = custom<Action>(
    "sheet-still",
    (dispatch) => {
      const stop = new AbortController();
      // a double click on the ground brings back the view
      // the diagram opened with, turned and zoomed as it
      // was written
      root.addEventListener(
        "dblclick",
        (e) => {
          if (
            !(e.target instanceof Element) ||
            !e.target.closest(".flow-board") ||
            e.target.closest("[data-node]")
          )
            return;
          dispatch(backToOpening);
        },
        { capture: true, signal: stop.signal },
      );
      // the board's own handlers sit below this root.
      // Stopped here, on the way down, they never hear
      // what would pick, move or change a node: a press
      // on a node, a wire or a socket, a Shift press, a
      // double click, a key. A press on the ground still
      // reaches them, to pan, and to turn with ⌘ (Ctrl);
      // a ⌘ wheel zooms. A touch in the page is the
      // page's, to scroll, until the board is maximised.
      const picks = (e: Event, at: Element) =>
        [
          "dblclick",
          "contextmenu",
          "keydown",
          "click",
        ].includes(e.type) ||
        !!at.closest(
          "[data-node],[data-port],[data-handle],[data-wire-control],[data-wire-label],[data-group-handle],[data-group]",
        ) ||
        (e instanceof MouseEvent && e.shiftKey) ||
        ((e.type.startsWith("touch") ||
          e.type.startsWith("gesture") ||
          (e instanceof PointerEvent &&
            e.pointerType === "touch")) &&
          root
            .querySelector(".flow-sheet")
            ?.getAttribute("data-max") !==
            "true");
      for (const type of [
        "pointerdown",
        "pointermove",
        "pointerup",
        "pointercancel",
        "pointerover",
        "pointerout",
        "wheel",
        "dblclick",
        "contextmenu",
        "gesturestart",
        "gesturechange",
        "touchstart",
        "touchmove",
        "keydown",
        "click",
      ])
        root.addEventListener(
          type,
          (e) => {
            // the board's own presses only: the
            // maximise control and Escape still answer
            if (
              !(e.target instanceof Element) ||
              !e.target.closest(".flow-board") ||
              !picks(e, e.target)
            )
              return;
            e.stopPropagation();
            const node =
              e.target instanceof Element
                ? e.target.closest("[data-link]")
                : null;
            const link =
              node?.getAttribute("data-link");
            if (!link) return;
            const opens =
              (e instanceof MouseEvent &&
                e.type === "click" &&
                e.button === 0) ||
              (e instanceof KeyboardEvent &&
                e.type === "keydown" &&
                (e.key === "Enter" ||
                  e.key === " "));
            if (!opens) return;
            e.preventDefault();
            followLink(link, root, {
              newTab:
                (e instanceof MouseEvent ||
                  e instanceof KeyboardEvent) &&
                (e.metaKey || e.ctrlKey),
            });
          },
          { capture: true, signal: stop.signal },
        );
      wireMaximise(root, {
        signal: stop.signal,
      });
      // the node whose page stands in the column to the
      // right is marked, as the link it was opened from
      const mark = () => markOpened(root);
      document.addEventListener(
        "plgg:columns",
        mark,
        { signal: stop.signal },
      );
      const redrawn = new MutationObserver(mark);
      redrawn.observe(root, {
        childList: true,
        subtree: true,
      });
      mark();
      return () => {
        redrawn.disconnect();
        stop.abort();
      };
    },
  );
  const interactions = custom<Action>(
    "sheet-input",
    () => {
      const stop = new AbortController();
      const options = { signal: stop.signal };
      const handle = root.querySelector(
        ".dsl-handle",
      );
      const landscape = () =>
        matchMedia(
          "(orientation:landscape) and (max-height:499px)",
        ).matches;
      const step = (direction: number) => {
        if (!compact.matches) {
          root
            .querySelector(".flow-sheet")
            ?.setAttribute(
              "data-folded",
              String(
                getComputedStyle(
                  root.querySelector(".dsl")!,
                ).width !== "28px",
              ),
            );
          return;
        }
        const levels = ["closed", "half", "full"];
        const index = levels.indexOf(
          root
            .querySelector(".flow-sheet")
            ?.getAttribute("data-level") ??
            "closed",
        );
        root
          .querySelector(".flow-sheet")
          ?.setAttribute(
            "data-level",
            levels[
              direction === 0
                ? (index + 1) % 3
                : Math.max(
                    0,
                    Math.min(
                      2,
                      index + direction,
                    ),
                  )
            ]!,
          );
      };
      let start = 0,
        dragged = false;
      if (handle instanceof HTMLElement) {
        handle.addEventListener(
          "pointerdown",
          (e) => {
            start = landscape()
              ? e.clientX
              : e.clientY;
            dragged = false;
            handle.setPointerCapture(e.pointerId);
          },
          options,
        );
        handle.addEventListener(
          "pointerup",
          (e) => {
            const delta =
              start -
              (landscape()
                ? e.clientX
                : e.clientY);
            if (Math.abs(delta) > 18) {
              dragged = true;
              step(Math.sign(delta));
            }
          },
          options,
        );
        handle.addEventListener(
          "click",
          () => {
            if (!dragged) step(0);
            dragged = false;
          },
          options,
        );
      }
      const sheet = root.querySelector(
        ".flow-sheet",
      );
      if (dslOnMax)
        sheet?.setAttribute("data-dsl-max", "");
      // The panel's two bars. A drag is a run of pointer
      // moves between a down and an up — an imperative
      // seam; what it writes is two lengths on the sheet,
      // which the stylesheet reads.
      const sizing = (
        bar: Element,
        apply: (e: PointerEvent) => void,
      ) => {
        if (!(bar instanceof HTMLElement)) return;
        bar.addEventListener(
          "pointerdown",
          (e) => {
            bar.setPointerCapture(e.pointerId);
            bar.setAttribute("data-dragging", "");
            e.preventDefault();
          },
          options,
        );
        bar.addEventListener(
          "pointermove",
          (e) => {
            if (
              bar.hasPointerCapture(e.pointerId)
            )
              apply(e);
          },
          options,
        );
        for (const end of [
          "pointerup",
          "pointercancel",
        ])
          bar.addEventListener(
            end,
            () =>
              bar.removeAttribute(
                "data-dragging",
              ),
            options,
          );
      };
      const within = (
        least: number,
        value: number,
        most: number,
      ) => Math.max(least, Math.min(most, value));
      root.addEventListener(
        "pointerover",
        (e) => {
          // the bars are redrawn with the panel; each is
          // wired once, when first pointed at
          const bar =
            e.target instanceof Element
              ? e.target.closest(".dsl-size")
              : null;
          if (
            !(bar instanceof HTMLElement) ||
            !(sheet instanceof HTMLElement) ||
            bar.hasAttribute("data-wired")
          )
            return;
          bar.setAttribute("data-wired", "");
          const dsl = bar.closest(".dsl");
          const stage = bar.closest(".stage");
          if (!dsl || !stage) return;
          sizing(
            bar,
            bar.classList.contains("dsl-size-x")
              ? (move) => {
                  const box =
                    stage.getBoundingClientRect();
                  sheet.style.setProperty(
                    "--dsl-wide",
                    within(
                      200,
                      box.right - move.clientX,
                      box.width * 0.7,
                    ) + "px",
                  );
                }
              : (move) => {
                  const box =
                    dsl.getBoundingClientRect();
                  sheet.style.setProperty(
                    "--dsl-props",
                    within(
                      48,
                      box.bottom - move.clientY,
                      box.height - 120,
                    ) + "px",
                  );
                  sheet.style.setProperty(
                    "--dsl-props-most",
                    "none",
                  );
                },
          );
        },
        options,
      );
      wireMaximise(root, options);
      const subtitle = root
        .closest(".vp-shell")
        ?.querySelector(".vp-mobile-description");
      const subtitleObserver = new ResizeObserver(
        () => {
          if (!(subtitle instanceof HTMLElement))
            return;
          const range = document.createRange();
          range.selectNodeContents(subtitle);
          subtitle.toggleAttribute(
            "data-overflow",
            range.getBoundingClientRect().width >
              (subtitle.parentElement
                ?.clientWidth ?? 0),
          );
        },
      );
      if (subtitle?.parentElement)
        subtitleObserver.observe(
          subtitle.parentElement,
        );
      const hint = root.querySelector(
        ".flow-sheet > small",
      );
      let hintTimer = 0;
      const showHint = () => {
        if (!(hint instanceof HTMLElement))
          return;
        clearTimeout(hintTimer);
        if (!compact.matches) {
          hint.hidden = false;
          return;
        }
        let seen = false;
        try {
          seen =
            sessionStorage.getItem(
              "flow-touch-hint",
            ) === "seen";
          sessionStorage.setItem(
            "flow-touch-hint",
            "seen",
          );
        } catch {}
        hint.hidden = seen;
        hintTimer = window.setTimeout(
          () => (hint.hidden = true),
          4000,
        );
      };
      showHint();
      compact.addEventListener(
        "change",
        showHint,
        options,
      );
      return () => {
        subtitleObserver.disconnect();
        stop.abort();
        clearTimeout(hintTimer);
      };
    },
  );
  const view = (m: Session): Html<Action> =>
    el(
      "div",
      [
        attr("class", "flow-sheet"),
        ...(still
          ? [attr("data-still", "")]
          : []),
        onEvent<Action>("keydown", (event) => {
          if (
            !(event instanceof KeyboardEvent) ||
            event.isComposing ||
            !(event.metaKey || event.ctrlKey) ||
            !["y", "z"].includes(
              event.key.toLowerCase(),
            ) ||
            (event.target instanceof Element &&
              event.target.closest(
                "input,textarea,[contenteditable=true]",
              ))
          )
            return none();
          event.preventDefault();
          return some(
            navigate(
              event.shiftKey ||
                event.key.toLowerCase() === "y"
                ? "next"
                : "back",
            ),
          );
        }),
      ],
      [
        sheetStage(
          board(
            diagram(
              names.includes("computed"),
              m.flow,
            ),
          ),
          still
            ? m.flow.camera === m.fittedCamera
              ? el("span", [], [])
              : resetViewButton(backToOpening)
            : controls(m),
          [
            ...(dsl && !still
              ? [
                  panel(
                    m.flow,
                    m.rules,
                    m.dsl?.flow === m.flow
                      ? m.dsl.text
                      : printSpec(
                          m.flow,
                          m.rules,
                        ),
                    m.dsl?.flow === m.flow
                      ? m.dsl.error
                      : undefined,
                  ),
                ]
              : []),
            ...(m.help && !still
              ? [sheetHelp(toggle)]
              : []),
          ],
          still,
        ),
        still ? stillHint : sheetHint,
      ],
    );
  root.replaceChildren();
  return sandbox<Session, Action>({
    init: [initial, cmdNone()],
    view,
    update: (action, m) => {
      const next = fileUpdate(action(m));
      const [after] = next;
      onSource(
        after.dsl?.flow === after.flow
          ? after.dsl.text
          : printSpec(after.flow, after.rules),
      );
      return next;
    },
    subscriptions: (m) =>
      m.flow.roomMotion
        ? subBatch([
            frame,
            still ? stillInput : interactions,
            roomFrames<Action>(
              m.flow,
              (fn) => (model) => {
                const flow = fn(model.flow);
                return {
                  ...model,
                  flow,
                  ...(model.dsl?.flow ===
                  model.flow
                    ? {
                        dsl: {
                          ...model.dsl,
                          flow,
                        },
                      }
                    : {}),
                };
              },
            ),
          ])
        : subBatch([
            frame,
            still ? stillInput : interactions,
          ]),
  })(root);
};
