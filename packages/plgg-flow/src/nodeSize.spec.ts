import { test, check, toBe } from "plgg-test";
import {
  labelWidth,
  nodeSize,
} from "plgg-flow/nodeSize";

test("a broken label is as wide as its longest line", () =>
  check(
    labelWidth("あい\nあいうえ") ===
      labelWidth("あいうえ"),
    toBe(true),
  ));

test("each further line makes the card taller", () => {
  const one = nodeSize({ label: "あいうえ" });
  const two = nodeSize({
    label: "あいうえ\nあ",
  });
  return check(
    two.height > one.height &&
      two.width === one.width,
    toBe(true),
  );
});
