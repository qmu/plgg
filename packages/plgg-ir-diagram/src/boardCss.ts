export const boardCss = (root: string) => `
@scope (${root}) {
  .engine-drawing .up {
    --facet-base: var(--tint, light-dark(var(--surface, var(--paper)), var(--wash)));
    fill: var(--facet-base);
  }
  .engine-drawing .lit {
    --facet-base: var(--tint, light-dark(var(--surface, var(--wash)), #1f1f1f));
    fill: var(--facet-base);
  }
  .engine-drawing .shade {
    --facet-base: var(--tint, light-dark(var(--surface, var(--shade)), #0a0a0a));
    fill: var(--facet-base);
  }
  .engine-drawing :is(.up, .lit, .shade) {
    fill-opacity: var(--opacity, 1);
  }
  .engine-drawing
    :is(.line, .silhouette, .crease, .hidden) {
    fill: none;
    stroke: var(--stroke, var(--ink));
  }
  .engine-drawing .silhouette {
    stroke-width: calc(1.5 * var(--depth, 1));
  }
  .engine-drawing .crease {
    stroke-width: calc(0.75 * var(--depth, 1));
  }
  .engine-drawing .line {
    stroke-width: calc(var(--weight, 1.25) * var(--depth, 1));
  }
  .engine-drawing .hidden {
    stroke: var(--pencil, gray);
    stroke-dasharray: 1 3;
  }
  .engine-drawing .node.hidden {
    stroke-dasharray: 4 3;
  }
  .engine-drawing .quiet {
    --stroke: var(--pencil, gray);
  }
  .engine-drawing .active {
    --weight: 2.5;
    --stroke: var(--ink);
  }
  .engine-drawing .leader {
    stroke: var(--pencil, gray);
    stroke-width: 0.75;
  }
  .engine-drawing :is(.arrow, .mark, text).quiet,
  .engine-drawing .quiet text,
  .engine-drawing .covered text,
  .engine-drawing .covered {
    fill: var(--pencil, gray) !important;
  }
  .engine-drawing .arrow,
  .engine-drawing .mark {
    fill: var(--ink);
  }
  .engine-drawing .hole {
    fill: var(--paper);
    stroke: var(--ink);
    stroke-width: 0.75;
  }
  .engine-drawing .shadow {
    fill: light-dark(color-mix(in srgb,var(--shade) 60%,transparent), #000);
  }
  .engine-drawing .board.shadow {
    fill: light-dark(color-mix(in srgb,var(--shade) 35%,transparent), #000);
  }
  .engine-drawing .node.active.silhouette {
    stroke-width: 2.4;
  }
  .flow-board {
    --shade: light-dark(#e9e9e9, #1f1f1f);
    display: block;
    width: 100%;
    height: var(
      --board-height,
      clamp(340px, 64vh, 760px)
    );
    margin: 0;
    background-color: var(--paper) !important;
    border: 1px solid var(--ink);
    border-radius: 0;
    touch-action: none;
    user-select: none;
  }
  .flow-board text {
    font: 500 15px var(--body);
    fill: var(--ink) !important;
  }
  /* the ordinary arrow over the sheet and its nodes, a
       closed hand only while something is being dragged, a
       pointing hand on a wire, a cross on a socket */
  .flow-board,
  .flow-board g {
    cursor: default;
  }
  /* a node is clicked to select it: the pointing
     finger, held through a press so the hand never
     closes over it */
  .flow-board [data-node],
  .flow-board [data-node] *,
  .flow-board:active [data-node],
  .flow-board:active [data-node] * {
    cursor: pointer;
  }
  .flow-board:active,
  .flow-board:active g:not([data-node]) {
    cursor: grabbing;
  }
  .flow-board [data-node] circle {
    cursor: crosshair;
  }
  .flow-board circle {
    cursor: crosshair;
  }
  /* Monochrome: every colour drawn by the library or the
       examples is folded onto the ink scale. */
  .flow-board [stroke]:not([stroke='none']) {
    stroke: var(--ink);
  }
  .flow-board [fill]:not([fill='none']) {
    fill: var(--paper);
  }
  .flow-board [fill='#000'],
  .flow-board [fill='black'],
  .flow-board [fill='currentColor'],
  .flow-board
    circle[fill]:not([fill='none']):not(
      [fill='#fff']
    ):not([fill='white']):not([data-cap][stroke]) {
    fill: var(--ink);
  }
  .flow-board polygon[data-arrow][fill] {
    fill: var(--ink);
  }
  /* a hollow end mark is paper inside, ink at its rim */
  .flow-board [data-cap][stroke] {
    stroke: var(--ink);
  }
  .flow-board [data-cap][stroke]:is(polygon, circle) {
    fill: var(--paper);
  }
  .flow-board [data-cap]:is(polyline) {
    fill: none;
  }
  .flow-board .scroll-hint rect {
    fill: var(--ink) !important;
  }
  .flow-board .scroll-hint text {
    fill: var(--paper) !important;
    font-size: 16px;
  }
  .flow-board [data-node]:focus,
  .flow-board [data-port]:focus {
    outline: none;
  }
  .flow-board [data-node]:focus-visible polygon[data-node-face] {
    stroke-dasharray: 3 2;
  }
  .flow-board
    [data-node][aria-pressed='true']
    polygon[data-node-face] {
    stroke-width: 2.4;
  }
  .flow-board polygon[data-group][fill='var(--wash)'] {
    fill: var(--wash);
  }
  /* a flat frame takes a faint wash of ink: frames laid
     inside frames stack it, so each depth of nesting
     reads a step deeper without naming a colour */
  .flow-board polygon[data-group][fill='none'] {
    fill: color-mix(in srgb, var(--ink) 4%, transparent);
    fill-opacity: 1;
  }
  .flow-board [data-node]:focus-visible .tray-label {
    text-decoration: underline;
  }
  /* every line of a flat board is one weight on screen,
     however small the board draws: wires, cards, frames */
  .flow-board
    :is(path.edge, polygon[data-node-face], polygon[data-group]) {
    vector-effect: non-scaling-stroke;
    stroke-width: 1.25px;
  }
  .flow-board path.edge[data-chosen] {
    stroke-width: 2.5px;
  }
  /* turned, a frame's name keeps the flat board's
     caption: smaller, unbolded, its halo parting the
     frame's edge under it */
  .engine-drawing .tray-caption text {
    font-size: 12px;
    font-weight: 400;
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 6px;
    stroke-linejoin: round;
  }
  /* a frame's name reads as a caption of its members:
     smaller than their names, in the same weight */
  .flow-board .tray-label {
    font-size: 12px;
    font-weight: 400;
    fill: var(--graphite, currentColor);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 6px;
    stroke-linejoin: round;
  }
  .flow-board [data-group-handle] {
    cursor: nwse-resize;
    opacity: 0;
    transition: opacity 0.12s;
  }
  .flow-board [data-group-handle]:hover,
  .flow-board [data-group-handle][data-shown] {
    opacity: 1;
  }
  :focus:not(:focus-visible),
  .flow-board:focus,
  .flow-board :focus {
    outline: none;
  }
  .flow-board path.edge[stroke='#e36731'] {
    stroke-width: 3px;
  }
  .flow-board path.edge,
  .flow-board .edge-hit {
    cursor: pointer;
  }
  .flow-board [stroke-dasharray] {
    stroke: var(--graphite);
  }
  .world-grid,
  .flow-board .world-grid {
    stroke: var(--trace) !important;
    stroke-width: 0.8;
  }
  .flow-board .quiet-node:not(:hover) [stroke], .flow-board path.quiet-wire { stroke: var(--pencil); }
  .flow-board .quiet-node:not(:hover) text, .flow-board polygon.quiet-wire { fill: var(--pencil) !important; }
  .flow-board g:has(> .edge-hit):hover > .quiet-wire { stroke: var(--ink); }
  /* the selected node is highlighted: a tinted face
     and a heavier edge, the text left as it is */
  .flow-board [data-node][aria-pressed="true"] [data-node-face] {
    fill: color-mix(in srgb, var(--paper) 78%, var(--ink)) !important;
    stroke-width: 2px;
  }
  /* the node under the pointer: a lighter tint than the
     selection, the same heavier edge */
  .flow-board [data-node][data-hovered="true"] [data-node-face] {
    fill: color-mix(in srgb, var(--paper) 90%, var(--ink)) !important;
    stroke-width: 2px;
  }
  .flow-board .edge-label {
    fill: var(--ink) !important;
    stroke: none !important;
  }
  .flow-board .edge-label-card {
    fill: var(--paper) !important;
    stroke: var(--trace);
    stroke-width: 1px;
  }
  .animated {
    stroke-dasharray: 9 6;
    animation: travel 0.8s linear infinite;
  }
  @keyframes travel {
    from {
      stroke-dashoffset: var(--arc, 0px);
    }
    to {
      stroke-dashoffset: calc(
        var(--arc, 0px) - 30px
      );
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .animated {
      animation: none;
    }
  }
  /* the selection area: a faint wash inside a dashed
       line that walks slowly round it */
  /* !important: the monochrome fold above paints every
       filled shape with paper, which made this an opaque
       white box hiding what was being selected */
  .flow-board .marquee {
    fill: var(--ink) !important;
    fill-opacity: 0.07;
    stroke: var(--ink);
    stroke-opacity: 0.8;
    stroke-width: 1;
    stroke-dasharray: 5 4;
    vector-effect: non-scaling-stroke;
    animation: marquee 1.8s linear infinite;
  }
  @keyframes marquee {
    to {
      stroke-dashoffset: -18;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .flow-board .marquee {
      animation: none;
    }
  }
  .flow-board .edge-hit {
    stroke-opacity: 0 !important;
  }
}
`;
