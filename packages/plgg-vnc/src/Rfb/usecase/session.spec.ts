import {
  deflateSync,
  constants,
} from "node:zlib";
import {
  type Option,
  type SoftStr,
  none,
  some,
} from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { type RfbEvent } from "plgg-vnc/Rfb/model/Step";
import { type VncFailure } from "plgg-vnc/Rfb/model/VncFailure";
import { vncAuthResponse } from "plgg-vnc/Rfb/usecase/des";
import { startFeed } from "plgg-vnc/Rfb/usecase/feed";
import { rfbSession } from "plgg-vnc/Rfb/usecase/session";

type Input = string | ReadonlyArray<number>;

const bytesOf = (input: Input) =>
  Uint8Array.from(
    typeof input === "string"
      ? Buffer.from(input, "latin1")
      : input,
  );
const u16 = (n: number) => [n >> 8, n & 255];
const u32 = (n: number) => [
  ...u16(n >>> 16),
  ...u16(n & 65535),
];
const text = (value: string) => [
  ...u32(value.length),
  ...Buffer.from(value, "latin1"),
];

/** Plays a server's bytes, cut into pieces of `cut`. */
const play = (
  input: ReadonlyArray<Input>,
  login: Readonly<{
    username?: string;
    password?: string;
  }> = {},
  cut = Infinity,
) => {
  const sent: Array<string> = [];
  const events: Array<RfbEvent> = [];
  const failures: Array<VncFailure> = [];
  const given = (
    v: string | undefined,
  ): Option<SoftStr> =>
    v === undefined ? none() : some(v);
  const feed = startFeed(
    rfbSession({
      username: given(login.username),
      password: given(login.password),
    }),
    {
      send: (b) =>
        sent.push(Buffer.from(b).toString("hex")),
      event: (e) => events.push(e),
      fail: (f) => failures.push(f),
    },
  );
  const all = Uint8Array.from(
    input.flatMap((i) => [...bytesOf(i)]),
  );
  for (let i = 0; i < all.length; i += cut) {
    feed(all.slice(i, i + cut));
  }
  return { sent, events, failures };
};

const serverInit = (w: number, h: number) => [
  ...u16(w),
  ...u16(h),
  ...Array.from({ length: 16 }, () => 0),
  ...text("desk"),
];
/** An open 3.8 server up to its screen. */
const open = (
  w: number,
  h: number,
): ReadonlyArray<Input> => [
  "RFB 003.008\n",
  [1, 1],
  u32(0),
  serverInit(w, h),
];
const update = (
  ...rects: ReadonlyArray<ReadonlyArray<number>>
) => [
  0,
  0,
  ...u16(rects.length),
  ...rects.flat(),
];
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  encoding: number,
  body: ReadonlyArray<number>,
) => [
  ...[x, y, w, h].flatMap(u16),
  ...u32(encoding >>> 0),
  ...body,
];

const red = [255, 0, 0, 0];
const green = [0, 255, 0, 0];
const blue = [0, 0, 255, 0];

/** The painted pixels as rows of letters. */
const picture = (
  events: ReadonlyArray<RfbEvent>,
): ReadonlyArray<string> =>
  events.flatMap((e) =>
    e.__tag !== "Painted"
      ? []
      : Array.from(
          { length: e.content.area.height },
          (_, y) =>
            Array.from(
              { length: e.content.area.width },
              (__, x) => {
                const i =
                  (y * e.content.area.width + x) *
                  4;
                const p = [
                  ...e.content.rgba.slice(
                    i,
                    i + 4,
                  ),
                ].join();
                return p === "255,0,0,255"
                  ? "r"
                  : p === "0,255,0,255"
                    ? "g"
                    : p === "0,0,255,255"
                      ? "b"
                      : "?";
              },
            ).join(""),
        ),
  );
const tags = (
  list: ReadonlyArray<{ __tag: string }>,
) => list.map((e) => e.__tag).join();

test("opens a server without authentication and asks for the screen", () => {
  const { sent, events, failures } = play(
    open(640, 480),
  );
  return all([
    check(
      sent.slice(0, 3),
      toEqual([
        Buffer.from("RFB 003.008\n").toString(
          "hex",
        ),
        "01",
        "01",
      ]),
    ),
    // pixel format, encodings, then a full update request
    check(sent[3]?.slice(0, 2), toBe("00")),
    check(sent[4]?.slice(0, 2), toBe("02")),
    check(
      sent[5],
      toBe("03000000000002800" + "1e0"),
    ),
    check(
      JSON.stringify(events[0]?.content),
      toBe(
        '{"name":"desk","width":640,"height":480}',
      ),
    ),
    check(failures.length, toBe(0)),
  ]);
});

test("understands the older and the odd versions", () => {
  const challenge = Array.from(
    { length: 16 },
    (_, i) => i,
  );
  const v33 = play(
    [
      "RFB 003.003\n",
      u32(2),
      challenge,
      u32(0),
      serverInit(1, 1),
    ],
    { password: "pw" },
  );
  const v37 = play([
    "RFB 003.007\n",
    [1, 1],
    serverInit(1, 1),
  ]);
  const apple = play([
    "RFB 003.889\n",
    [1, 1],
    u32(0),
    serverInit(1, 1),
  ]);
  const answer = Buffer.from(
    vncAuthResponse("pw")(
      Uint8Array.from(challenge),
    ),
  ).toString("hex");
  return all([
    check(v33.sent[1], toBe(answer)),
    check(tags(v33.events), toBe("Ready")),
    check(tags(v37.events), toBe("Ready")),
    check(tags(apple.events), toBe("Ready")),
  ]);
});

test("answers a user name and password in VeNCrypt Plain", () => {
  const server = [
    "RFB 003.008\n",
    [2, 2, 19],
    [0, 2],
    [0, 1],
    u32(256),
    u32(0),
    serverInit(1, 1),
  ];
  const { sent, events } = play(server, {
    username: "ana",
    password: "pässe",
  });
  return all([
    check(
      sent.slice(1, 5),
      toEqual([
        "13",
        "0002",
        "00000100",
        "0000000300000006" +
          Buffer.from("anapässe").toString("hex"),
      ]),
    ),
    check(tags(events), toBe("Ready")),
  ]);
});

test("names every way a login can fail", () => {
  const head = "RFB 003.008\n";
  const challenge = Array.from(
    { length: 16 },
    () => 0,
  );
  const failing = (
    input: ReadonlyArray<Input>,
    login: Readonly<{
      username?: string;
      password?: string;
    }>,
    tag: string,
    says: string,
  ) => {
    const [failure, ...more] = play(
      input,
      login,
    ).failures;
    return all([
      check(failure?.__tag, toBe(tag)),
      check(
        failure?.content.includes(says),
        toBe(true),
      ),
      check(more.length, toBe(0)),
    ]);
  };
  return all([
    failing(
      ["HTTP/1.1 400"],
      {},
      "ProtocolViolation",
      "not a VNC server",
    ),
    failing(
      ["RFB 000.000\n"],
      {},
      "Unsupported",
      "older",
    ),
    failing(
      [head, [1, 2], challenge],
      {},
      "CredentialsRequired",
      "password",
    ),
    failing(
      [
        head,
        [1, 2],
        challenge,
        u32(1),
        text("no entry"),
      ],
      { password: "x" },
      "AuthenticationFailed",
      "no entry",
    ),
    failing(
      [
        "RFB 003.007\n",
        [1, 2],
        challenge,
        u32(2),
      ],
      { password: "x" },
      "AuthenticationFailed",
      "Too many",
    ),
    failing(
      [
        "RFB 003.003\n",
        u32(2),
        challenge,
        u32(1),
      ],
      { password: "x" },
      "AuthenticationFailed",
      "refused",
    ),
    failing(
      ["RFB 003.003\n", u32(0), text("full")],
      {},
      "AuthenticationFailed",
      "full",
    ),
    failing(
      [head, [0], u32(1 << 30)],
      {},
      "ProtocolViolation",
      "oversized",
    ),
    failing(
      [head, [1, 19], [0, 2], [0, 1], u32(256)],
      { username: "u" },
      "CredentialsRequired",
      "user name",
    ),
    failing(
      [head, [0], text("busy")],
      {},
      "AuthenticationFailed",
      "busy",
    ),
    failing(
      [head, [2, 30, 5]],
      {},
      "Unsupported",
      "30, 5",
    ),
    failing(
      [head, [1, 19], [0, 2], [0, 1], u32(256)],
      { password: "x" },
      "CredentialsRequired",
      "user name",
    ),
    failing(
      [head, [1, 19], [0, 2], [0, 1], u32(259)],
      { username: "u", password: "x" },
      "Unsupported",
      "TLS",
    ),
    failing(
      [head, [1, 19], [0, 1]],
      { username: "u", password: "x" },
      "Unsupported",
      "version",
    ),
    failing(
      [head, [1, 19], [0, 2], [1]],
      { username: "u", password: "x" },
      "Unsupported",
      "0.2",
    ),
  ]);
});

const zipped = (data: ReadonlyArray<number>) => {
  const packed = [
    ...deflateSync(Uint8Array.from(data), {
      finishFlush: constants.Z_SYNC_FLUSH,
    }),
  ];
  return [...u32(packed.length), ...packed];
};

test("decodes every encoding to the same picture, in one piece or byte by byte", () => {
  const want = ["rrg", "rbg"];
  const bodies = [
    rect(0, 0, 3, 2, 0, [
      ...red,
      ...red,
      ...green,
      ...red,
      ...blue,
      ...green,
    ]),
    rect(0, 0, 3, 2, 2, [
      ...u32(2),
      ...red,
      ...green,
      ...[2, 0, 1, 2].flatMap(u16),
      ...blue,
      ...[1, 1, 1, 1].flatMap(u16),
    ]),
    // Hextile: coloured subrectangles, then plain foreground
    rect(0, 0, 3, 2, 5, [
      2 | 8 | 16,
      ...red,
      2,
      ...green,
      0x20,
      0x01,
      ...blue,
      0x11,
      0x00,
    ]),
    rect(0, 0, 3, 2, 5, [
      1,
      ...red,
      ...red,
      ...green,
      ...red,
      ...blue,
      ...green,
    ]),
    // ZRLE: raw, packed palette, plain runs, palette runs
    ...[
      [
        0, 255, 0, 0, 255, 0, 0, 0, 255, 0, 255,
        0, 0, 0, 0, 255, 0, 255, 0,
      ],
      [
        3, 255, 0, 0, 0, 255, 0, 0, 0, 255,
        0b00000100, 0b00100100,
      ],
      [
        128, 255, 0, 0, 1, 0, 255, 0, 0, 255, 0,
        0, 0, 0, 0, 255, 0, 0, 255, 0, 0,
      ],
      [
        131, 255, 0, 0, 0, 255, 0, 0, 0, 255, 128,
        1, 1, 0, 2, 1,
      ],
    ].map((data) =>
      rect(0, 0, 3, 2, 16, zipped(data)),
    ),
  ];
  return all(
    bodies.flatMap((body) =>
      [Infinity, 1].map((cut) =>
        check(
          picture(
            play(
              [...open(3, 2), update(body)],
              {},
              cut,
            ).events,
          ),
          toEqual(want),
        ),
      ),
    ),
  );
});

test("carries Hextile colours over and tiles beyond one tile", () => {
  const { events } = play([
    ...open(18, 1),
    update(
      rect(0, 0, 18, 1, 5, [
        2 | 4 | 8,
        ...red,
        ...green,
        1,
        0x00,
        0x00,
        8,
        1,
        0x10,
        0x00,
      ]),
    ),
  ]);
  return check(
    picture(events),
    toEqual(["g" + "r".repeat(15) + "rg"]),
  );
});

test("a long ZRLE run crosses its length bytes", () => {
  const { events } = play([
    ...open(64, 5),
    update(
      rect(
        0,
        0,
        64,
        5,
        16,
        // 320 pixels: 319 = 255 + 64
        zipped([128, 0, 0, 255, 255, 64]),
      ),
    ),
  ]);
  return check(
    picture(events),
    toEqual(
      Array.from({ length: 5 }, () =>
        "b".repeat(64),
      ),
    ),
  );
});

test("reports copies, a new size, the cursor, the clipboard and the bell", () => {
  const { sent, events, failures } = play([
    ...open(8, 8),
    update(
      rect(4, 4, 2, 2, 1, [...u16(1), ...u16(0)]),
      rect(1, 0, 2, 1, -239, [
        ...red,
        ...green,
        0b01000000,
      ]),
    ),
    update(rect(0, 0, 20, 10, -223, [])),
    [
      1,
      0,
      ...u16(0),
      ...u16(1),
      0,
      0,
      0,
      0,
      0,
      0,
    ],
    [2],
    [3, 0, 0, 0, ...text("h\xe9")],
  ]);
  const cursor = events[2];
  return all([
    check(
      tags(events),
      toBe(
        "Ready,Copied,CursorChanged,Resized,BellRang,ClipboardReceived",
      ),
    ),
    check(
      cursor?.__tag === "CursorChanged"
        ? [...cursor.content.rgba]
        : [],
      toEqual([255, 0, 0, 0, 0, 255, 0, 255]),
    ),
    check(events[5]?.content, toBe("h\xe9")),
    // incremental as before, whole after a resize
    check(
      sent.slice(6),
      toEqual([
        "03010000000000080008",
        "0300000000000014000a",
      ]),
    ),
    check(failures.length, toBe(0)),
  ]);
});

test("ends on anything that is not RFB, once", () => {
  const bad = (
    w: number,
    h: number,
    ...input: ReadonlyArray<Input>
  ) => {
    const { failures } = play([
      ...open(w, h),
      ...input,
      [0, 0, 0, 0],
    ]);
    return check(
      tags(failures),
      toBe("ProtocolViolation"),
    );
  };
  return all([
    bad(4, 4, [99]),
    bad(4, 4, update(rect(0, 0, 1, 1, 7, []))),
    bad(4, 4, update(rect(3, 0, 2, 1, 0, []))),
    bad(
      4,
      4,
      update(
        rect(0, 0, 2, 2, 2, [
          ...u32(1),
          ...red,
          ...green,
          ...[1, 1, 2, 2].flatMap(u16),
        ]),
      ),
    ),
    bad(
      4,
      4,
      update(
        rect(0, 0, 4, 4, 5, [8, 1, 0x30, 0x10]),
      ),
    ),
    // too short, an unknown tile, a run past the tile
    bad(
      4,
      4,
      update(
        rect(0, 0, 4, 4, 16, zipped([0, 1])),
      ),
    ),
    bad(
      4,
      4,
      update(
        rect(0, 0, 4, 4, 16, zipped([129, 1])),
      ),
    ),
    bad(
      4,
      4,
      update(
        rect(
          0,
          0,
          4,
          4,
          16,
          zipped([128, 0, 0, 0, 200]),
        ),
      ),
    ),
    bad(
      4,
      4,
      update(
        rect(0, 0, 4, 4, 16, [
          ...u32(3),
          1,
          2,
          3,
        ]),
      ),
    ),
    bad(4, 4, [3, 0, 0, 0, ...u32(1 << 30)]),
    check(
      tags(play(open(60000, 60000)).failures),
      toBe("Unsupported"),
    ),
  ]);
});
