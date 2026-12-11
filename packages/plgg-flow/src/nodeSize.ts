export const grid = 16;
export const alignBox = (
  centre: number,
  size: number,
  step = grid,
) =>
  Math.round((centre - size / 2) / step) * step +
  size / 2;
type Card = {
  label: string;
  width?: number;
  height?: number;
  /** The box is exactly as sized; the label stands
   * beside it and does not widen it. */
  bare?: boolean;
};
const fullWidth =
  /(?![\uff61-\uffdc])[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}\p{Script=Hiragana}\u3000-\u30ff\uff01-\uff60\uffe0-\uffe6]/u;
/** A label breaks onto a new line at each "\n". */
export const labelLines = (label: string) =>
  label.split("\n");
/** The distance between two lines of one label. */
export const lineHeight = 18;
export const labelWidth = (
  label: string,
): number =>
  label.includes("\n")
    ? Math.max(
        ...labelLines(label).map(lineWidth),
      )
    : lineWidth(label);
const lineWidth = (label: string) => {
  if (/^[ -~]*$/.test(label))
    return label.length * 8.7;
  let width = 0;
  for (const ch of label) {
    if (
      /[\u3099\u309a\ufe00-\ufe0f\u{e0100}-\u{e01ef}]/u.test(
        ch,
      )
    )
      continue;
    width += fullWidth.test(ch) ? 15 : 8.7;
  }
  return width;
};
export const nodeSize = (node: Card) => {
  return {
    width:
      node.width !== undefined
        ? !node.bare && fullWidth.test(node.label)
          ? Math.max(
              node.width,
              labelWidth(node.label) + 24,
            )
          : node.width
        : Math.max(
            4 * grid,
            grid *
              Math.ceil(
                (labelWidth(node.label) + 24) /
                  grid,
              ),
          ),
    height:
      node.height ??
      Math.max(
        2 * grid,
        grid *
          Math.ceil(
            ((labelLines(node.label).length - 1) *
              lineHeight +
              2 * grid) /
              grid,
          ),
      ),
  };
};

type PositionedCard = Card & {
  position: { x: number; y: number; z: number };
};
export const freePosition = (
  node: PositionedCard,
  occupied: readonly PositionedCard[],
) => {
  const size = nodeSize(node),
    { z } = node.position;
  const x = alignBox(node.position.x, size.width),
    y = alignBox(node.position.y, size.height);
  const boxes = occupied
    .filter((n) => n.position.z === z)
    .map((n) => ({
      ...nodeSize(n),
      ...n.position,
    }));
  let best:
    | { x: number; y: number; z: number }
    | undefined;
  let distance = Infinity;
  for (
    let radius = 0;
    (Math.max(0, radius - 0.5) * grid) ** 2 <=
    distance;
    radius++
  ) {
    for (let dx = -radius; dx <= radius; dx++)
      for (let dy = -radius; dy <= radius; dy++) {
        if (
          Math.max(Math.abs(dx), Math.abs(dy)) !==
          radius
        )
          continue;
        const p = {
          x: x + dx * grid,
          y: y + dy * grid,
          z,
        };
        const d =
          (p.x - node.position.x) ** 2 +
          (p.y - node.position.y) ** 2;
        if (
          d < distance &&
          boxes.every(
            (b) =>
              Math.abs(b.x - p.x) * 2 >=
                b.width + size.width ||
              Math.abs(b.y - p.y) * 2 >=
                b.height + size.height,
          )
        ) {
          best = p;
          distance = d;
        }
      }
  }
  return best ?? { x, y, z };
};
