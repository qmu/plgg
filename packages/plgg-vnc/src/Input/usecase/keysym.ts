import {
  type Option,
  fromNullable,
  none,
  some,
} from "plgg";

/** What is read of a `KeyboardEvent`. */
export type KeyPress = Readonly<{
  key: string;
  code: string;
  location: number;
}>;

/** X11 keysyms used by name. */
export const keysym = {
  controlLeft: 0xffe3,
  altLeft: 0xffe9,
  delete: 0xffff,
  enter: 0xff0d,
  tab: 0xff09,
} as const;

/*
 * `[standard, right-hand or numeric-keypad]` keysyms by
 * `KeyboardEvent.key`. Caps Lock and Num Lock are left out
 * on purpose: `key` already carries their effect, so
 * forwarding them would apply it twice.
 */
const named = new Map<
  string,
  readonly [number, number]
>([
  ["Backspace", [0xff08, 0xff08]],
  ["Tab", [keysym.tab, keysym.tab]],
  ["Enter", [keysym.enter, 0xff8d]],
  ["Escape", [0xff1b, 0xff1b]],
  ["Delete", [keysym.delete, 0xff9f]],
  ["Home", [0xff50, 0xff95]],
  ["ArrowLeft", [0xff51, 0xff96]],
  ["ArrowUp", [0xff52, 0xff97]],
  ["ArrowRight", [0xff53, 0xff98]],
  ["ArrowDown", [0xff54, 0xff99]],
  ["PageUp", [0xff55, 0xff9a]],
  ["PageDown", [0xff56, 0xff9b]],
  ["End", [0xff57, 0xff9c]],
  ["Clear", [0xff0b, 0xff9d]],
  ["Insert", [0xff63, 0xff9e]],
  ["Pause", [0xff13, 0xff13]],
  ["ScrollLock", [0xff14, 0xff14]],
  ["PrintScreen", [0xff61, 0xff61]],
  ["ContextMenu", [0xff67, 0xff67]],
  ["Shift", [0xffe1, 0xffe2]],
  ["Control", [keysym.controlLeft, 0xffe4]],
  ["Alt", [keysym.altLeft, 0xffea]],
  ["AltGraph", [0xfe03, 0xfe03]],
  ["Meta", [0xffeb, 0xffec]],
  ["Convert", [0xff23, 0xff23]],
  ["NonConvert", [0xff22, 0xff22]],
  ["KanaMode", [0xff27, 0xff27]],
  ["Zenkaku", [0xff28, 0xff28]],
  ["Hankaku", [0xff29, 0xff29]],
  ["ZenkakuHankaku", [0xff2a, 0xff2a]],
]);

/** The keysym of one character: Latin-1 as it is, anything
 * else in X11's Unicode range. */
export const charKeysym = (
  character: string,
): number => {
  const code = character.codePointAt(0) ?? 0;
  return character === "\n" || character === "\r"
    ? keysym.enter
    : character === "\t"
      ? keysym.tab
      : (code >= 0x20 && code <= 0x7e) ||
          (code >= 0xa0 && code <= 0xff)
        ? code
        : 0x01000000 + code;
};

/**
 * The keysym a key press stands for; `none` for what has no
 * counterpart (an input method at work, a dead key, a media
 * key).
 */
export const keysymOf = (
  press: KeyPress,
): Option<number> => {
  const other =
    press.location === 2 || press.location === 3;
  const pair = named.get(press.key);
  const functionKey =
    /^F([1-9]|1\d|2[0-4])$/.exec(press.key);
  return pair !== undefined
    ? some(pair[other ? 1 : 0])
    : functionKey !== null
      ? some(0xffbd + Number(functionKey[1]))
      : Array.from(press.key).length === 1
        ? some(
            press.location === 3
              ? numpadKeysym(press.key)
              : charKeysym(press.key),
          )
        : none();
};

const numpadKeysym = (key: string): number =>
  /^[0-9*+,\-./=]$/.test(key)
    ? 0xff80 + (key.codePointAt(0) ?? 0)
    : charKeysym(key);

/** Which keys are down, as `code → keysym`, so a release
 * matches its press even when a modifier changed `key`. */
export type HeldKeys = ReadonlyMap<
  string,
  number
>;

/** One keysym going down or up. */
export type KeyStroke = Readonly<{
  keysym: number;
  down: boolean;
}>;

export type KeyResult = Readonly<{
  held: HeldKeys;
  strokes: ReadonlyArray<KeyStroke>;
}>;

/**
 * A key going down. Two platform habits are evened out:
 *
 * - Windows reports AltGr as Ctrl + AltGr; the Ctrl is taken
 *   back, or every AltGr character would be a shortcut;
 * - macOS never reports the release of a key pressed
 *   together with Command, so that key is released at once.
 */
export const pressKey =
  (press: KeyPress, withMeta: boolean) =>
  (held: HeldKeys): KeyResult => {
    const found = keysymOf(press);
    if (found.__tag === "None") {
      return { held, strokes: [] };
    }
    const sym = found.content;
    const down: KeyStroke = {
      keysym: sym,
      down: true,
    };
    if (press.key === "AltGraph") {
      const freed = releaseKey("ControlLeft")(
        held,
      );
      return {
        held: new Map([
          ...freed.held,
          [press.code, sym],
        ]),
        strokes: [...freed.strokes, down],
      };
    }
    return withMeta && press.key !== "Meta"
      ? {
          held,
          strokes: [
            down,
            { keysym: sym, down: false },
          ],
        }
      : {
          held: new Map([
            ...held,
            [press.code, sym],
          ]),
          strokes: [down],
        };
  };

export const releaseKey =
  (code: string) =>
  (held: HeldKeys): KeyResult => {
    const sym = fromNullable(held.get(code));
    return sym.__tag === "None"
      ? { held, strokes: [] }
      : {
          held: new Map(
            [...held].filter(
              ([other]) => other !== code,
            ),
          ),
          strokes: [
            { keysym: sym.content, down: false },
          ],
        };
  };

/** Lets go of everything, for when the focus leaves. */
export const releaseAll = (
  held: HeldKeys,
): KeyResult => ({
  held: new Map(),
  strokes: [...held.values()].map((sym) => ({
    keysym: sym,
    down: false,
  })),
});

/** The strokes that type a text, whatever it contains. */
export const typeStrokes = (
  value: string,
): ReadonlyArray<KeyStroke> =>
  Array.from(
    value.replace(/\r\n?/g, "\n"),
  ).flatMap((character) => [
    {
      keysym: charKeysym(character),
      down: true,
    },
    {
      keysym: charKeysym(character),
      down: false,
    },
  ]);
