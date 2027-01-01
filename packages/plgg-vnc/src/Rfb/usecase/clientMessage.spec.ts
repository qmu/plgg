import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  clipboardMessage,
  keyMessage,
  pointerMessage,
} from "plgg-vnc/Rfb/usecase/clientMessage";

const hex = (bytes: Uint8Array): string =>
  Buffer.from(bytes).toString("hex");

test("input messages have the layout RFC 6143 gives", () =>
  all([
    check(
      hex(keyMessage(0xff0d, true)),
      toBe("040100000000ff0d"),
    ),
    check(
      hex(keyMessage(0x1003042, false)),
      toBe("0400000001003042"),
    ),
    check(
      hex(pointerMessage(1, 300, 2)),
      toBe("0501012c0002"),
    ),
  ]));

test("a clipboard text is Latin-1 with bare line ends", () =>
  check(
    hex(clipboardMessage("é\r\nあ")),
    toBe("0600000000000003" + "e90a3f"),
  ));
