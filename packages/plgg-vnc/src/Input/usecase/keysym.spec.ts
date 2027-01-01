import { getOr } from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  type HeldKeys,
  type KeyStroke,
  keysymOf,
  pressKey,
  releaseAll,
  releaseKey,
  typeStrokes,
} from "plgg-vnc/Input/usecase/keysym";

const key = (
  name: string,
  location = 0,
  code = name,
) => ({ key: name, code, location });
const sym = (name: string, location = 0) =>
  getOr(-1)(keysymOf(key(name, location)));
const none: HeldKeys = new Map();
const show = (
  strokes: ReadonlyArray<KeyStroke>,
) =>
  strokes
    .map(
      (s) =>
        (s.down ? "+" : "-") +
        s.keysym.toString(16),
    )
    .join(" ");

test("maps characters, named keys and key positions", () =>
  all([
    check(sym("a"), toBe(0x61)),
    check(sym("A"), toBe(0x41)),
    check(sym("é"), toBe(0xe9)),
    check(sym("あ"), toBe(0x1003042)),
    check(sym("😀"), toBe(0x101f600)),
    check(sym("Enter"), toBe(0xff0d)),
    check(sym("Enter", 3), toBe(0xff8d)),
    check(sym("5", 3), toBe(0xffb5)),
    check(sym("Shift", 2), toBe(0xffe2)),
    check(sym("F1"), toBe(0xffbe)),
    check(sym("F12"), toBe(0xffc9)),
  ]));

test("sends nothing for keys without a counterpart", () =>
  all(
    [
      "CapsLock",
      "NumLock",
      "Process",
      "Dead",
      "AudioVolumeUp",
      "F25",
    ].map((name) => check(sym(name), toBe(-1))),
  ));

test("releases what was pressed, though Shift changed it since", () => {
  const down = pressKey(
    key("A", 0, "KeyA"),
    false,
  )(none);
  const up = releaseKey("KeyA")(down.held);
  return all([
    check(show(down.strokes), toBe("+41")),
    check(show(up.strokes), toBe("-41")),
    check(up.held.size, toBe(0)),
    check(
      show(releaseKey("KeyA")(up.held).strokes),
      toBe(""),
    ),
  ]);
});

test("takes back the Ctrl Windows adds to AltGr", () => {
  const ctrl = pressKey(
    key("Control", 1, "ControlLeft"),
    false,
  )(none);
  const altGr = pressKey(
    key("AltGraph", 2, "AltRight"),
    false,
  )(ctrl.held);
  return all([
    check(
      show(altGr.strokes),
      toBe("-ffe3 +fe03"),
    ),
    check(
      [...altGr.held.keys()],
      toEqual(["AltRight"]),
    ),
  ]);
});

test("a key without a counterpart changes nothing", () => {
  const held: HeldKeys = new Map([["KeyA", 97]]);
  const dead = pressKey(key("Dead"), false)(held);
  return all([
    check(show(dead.strokes), toBe("")),
    check(dead.held, toBe(held)),
    check(sym("+", 3), toBe(0xffab)),
    check(sym("٣", 3), toBe(0x1000663)),
    check(sym("\u0007"), toBe(0x1000007)),
  ]);
});

test("does not leave a key down under Command", () => {
  const meta = pressKey(
    key("Meta", 1, "MetaLeft"),
    true,
  )(none);
  const c = pressKey(
    key("c", 0, "KeyC"),
    true,
  )(meta.held);
  return all([
    check(show(c.strokes), toBe("+63 -63")),
    check(
      show(releaseAll(c.held).strokes),
      toBe("-ffeb"),
    ),
  ]);
});

test("types a text key by key, line ends as Enter", () =>
  check(
    show(typeStrokes("a\r\nあ\t")),
    toBe(
      "+61 -61 +ff0d -ff0d +1003042 -1003042 +ff09 -ff09",
    ),
  ));
