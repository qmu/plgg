import {
  type Option,
  type SoftStr,
  box,
  isNone,
} from "plgg";
import {
  at,
  concatBytes,
  latin1,
  latin1Bytes,
  u16,
  u32,
  u32Bytes,
} from "plgg-vnc/Rfb/model/Bytes";
import {
  type Area,
  type Rfb,
  emit,
  fail,
  send,
  take,
} from "plgg-vnc/Rfb/model/Step";
import {
  authenticationFailed,
  credentialsRequired,
  protocolViolation,
  unsupported,
} from "plgg-vnc/Rfb/model/VncFailure";
import {
  setEncodings,
  setPixelFormat,
  updateRequest,
} from "plgg-vnc/Rfb/usecase/clientMessage";
import { vncAuthResponse } from "plgg-vnc/Rfb/usecase/des";
import { makeInflate } from "plgg-vnc/Rfb/usecase/inflate";
import {
  encoding,
  rectangle,
} from "plgg-vnc/Rfb/usecase/rectangle";

/** What the session may answer an authentication with. */
export type Login = Readonly<{
  username: Option<SoftStr>;
  password: Option<SoftStr>;
}>;

const security = {
  none: 1,
  vncAuth: 2,
  veNCrypt: 19,
  veNCryptPlain: 256,
} as const;

// a screen of 8192 × 8192; beyond it a size is taken for
// nonsense rather than allocated
const maxPixels = 67_108_864;
const maxText = 16_777_216;

function* reason(): Rfb<SoftStr> {
  const length = u32(yield* take(4), 0);
  return length > maxText
    ? yield* fail(
        protocolViolation(
          "The server sent an oversized message",
        ),
      )
    : latin1(yield* take(length));
}

/** The minor version both sides speak: 3, 7 or 8. */
function* agreeVersion(): Rfb<3 | 7 | 8> {
  const greeting = latin1(yield* take(12));
  const found = /^RFB (\d{3})\.(\d{3})\n$/.exec(
    greeting,
  );
  if (found === null) {
    return yield* fail(
      protocolViolation(
        "The other end is not a VNC server",
      ),
    );
  }
  const major = Number(found[1]);
  const minor = Number(found[2]);
  if (major < 3) {
    return yield* fail(
      unsupported(
        "The server speaks an RFB version older than 3.3",
      ),
    );
  }
  // Newer majors (RealVNC) and Apple's 3.889 all accept 3.8;
  // an unlisted minor below 7 means 3.3
  const agreed =
    major > 3 || minor >= 8
      ? 8
      : minor === 7
        ? 7
        : 3;
  yield* send(
    latin1Bytes(`RFB 003.00${agreed}\n`),
  );
  return agreed;
}

/** Our choice among what is offered: a user name means the
 * method that uses it; otherwise the least that is asked. */
const choose = (
  offered: ReadonlyArray<number>,
  login: Login,
): number | undefined =>
  [
    security.none,
    ...(isNone(login.username)
      ? [security.vncAuth, security.veNCrypt]
      : [security.veNCrypt, security.vncAuth]),
  ].find((kind) => offered.includes(kind));

function* answerChallenge(
  login: Login,
): Rfb<void> {
  // the challenge is left unread when there is no password:
  // the session is over either way
  const password = isNone(login.password)
    ? yield* fail(
        credentialsRequired(
          "The server asks for a password",
        ),
      )
    : login.password.content;
  yield* send(
    vncAuthResponse(password)(yield* take(16)),
  );
}

function* answerPlain(login: Login): Rfb<void> {
  if (
    isNone(login.username) ||
    isNone(login.password)
  ) {
    return yield* fail(
      credentialsRequired(
        "The server asks for a user name and a password",
      ),
    );
  }
  const username = new TextEncoder().encode(
    login.username.content,
  );
  const password = new TextEncoder().encode(
    login.password.content,
  );
  yield* send(
    concatBytes([
      Uint8Array.from([
        ...u32Bytes(username.length),
        ...u32Bytes(password.length),
      ]),
      username,
      password,
    ]),
  );
}

function* negotiateVeNCrypt(
  login: Login,
): Rfb<void> {
  const version = yield* take(2);
  if (u16(version, 0) !== 2) {
    yield* fail(
      unsupported(
        "The server speaks an unknown VeNCrypt version",
      ),
    );
  }
  yield* send([0, 2]);
  if (at(yield* take(1), 0) !== 0) {
    yield* fail(
      unsupported(
        "The server refused VeNCrypt 0.2",
      ),
    );
  }
  const count = at(yield* take(1), 0);
  const list = yield* take(count * 4);
  const offered = Array.from(
    { length: count },
    (_, i) => u32(list, i * 4),
  );
  const chosen = offered.includes(
    security.veNCryptPlain,
  )
    ? security.veNCryptPlain
    : yield* fail(
        unsupported(
          "The server only offers TLS inside VNC (VeNCrypt), which a browser cannot do; leave the user name empty to use the VNC password, or enable VncAuth or Plain on the server",
        ),
      );
  yield* send(u32Bytes(chosen));
  yield* answerPlain(login);
}

function* authenticate(
  version: 3 | 7 | 8,
  login: Login,
): Rfb<void> {
  // 3.3 is told the method; later versions choose it
  const offered =
    version === 3
      ? [u32(yield* take(4), 0)].filter(
          (kind) => kind !== 0,
        )
      : Array.from(
          yield* take(at(yield* take(1), 0)),
        );
  if (offered.length === 0) {
    yield* fail(
      authenticationFailed(
        `The server refused the connection: ${yield* reason()}`,
      ),
    );
  }
  const chosen = choose(offered, login);
  if (chosen === undefined) {
    return yield* fail(
      unsupported(
        `The server offers no supported authentication (types ${offered.join(", ")})`,
      ),
    );
  }
  if (version !== 3) yield* send([chosen]);
  if (chosen === security.vncAuth) {
    yield* answerChallenge(login);
  } else if (chosen === security.veNCrypt) {
    yield* negotiateVeNCrypt(login);
  }
  // before 3.8 an open server sends no result
  if (chosen === security.none && version !== 8) {
    return;
  }
  const result = u32(yield* take(4), 0);
  if (result === 0) return;
  yield* fail(
    authenticationFailed(
      version === 8
        ? yield* reason()
        : result === 2
          ? "Too many attempts"
          : "The server refused the login",
    ),
  );
}

function* checkedSize(
  width: number,
  height: number,
): Rfb<Area> {
  return width * height > maxPixels
    ? yield* fail(
        unsupported(
          `The remote screen is too large (${width} × ${height})`,
        ),
      )
    : { x: 0, y: 0, width, height };
}

/**
 * The life of one RFB session from the first byte on. It
 * only ever ends by failing: a wanted end is the transport's
 * business, not the protocol's.
 */
export function* rfbSession(
  login: Login,
): Rfb<never> {
  yield* authenticate(
    yield* agreeVersion(),
    login,
  );
  yield* send([1]); // shared: leave other viewers on
  const init = yield* take(20);
  let screen = yield* checkedSize(
    u16(init, 0),
    u16(init, 2),
  );
  yield* emit(
    box("Ready")({
      name: yield* reason(),
      width: screen.width,
      height: screen.height,
    }),
  );
  yield* send(setPixelFormat);
  yield* send(
    setEncodings([
      encoding.copyRect,
      encoding.zrle,
      encoding.hextile,
      encoding.rre,
      encoding.raw,
      encoding.cursor,
      encoding.desktopSize,
    ]),
  );
  yield* send(updateRequest(false, screen));

  const inflate = makeInflate();
  for (;;) {
    const kind = at(yield* take(1), 0);
    if (kind === 0) {
      const count = u16(yield* take(3), 1);
      let resized = false;
      for (let i = 0; i < count; i++) {
        const head = yield* take(12);
        const area: Area = {
          x: u16(head, 0),
          y: u16(head, 2),
          width: u16(head, 4),
          height: u16(head, 6),
        };
        const encoded = u32(head, 8) | 0;
        if (encoded === encoding.desktopSize) {
          screen = yield* checkedSize(
            area.width,
            area.height,
          );
          resized = true;
          yield* emit(
            box("Resized")({
              width: screen.width,
              height: screen.height,
            }),
          );
          continue;
        }
        // a cursor's x and y are its hotspot, not a place
        // on the screen
        if (
          encoded !== encoding.cursor &&
          (area.x + area.width > screen.width ||
            area.y + area.height > screen.height)
        ) {
          yield* fail(
            protocolViolation(
              "The server painted outside its screen",
            ),
          );
        }
        yield* rectangle(area, encoded, inflate);
      }
      yield* send(
        updateRequest(!resized, screen),
      );
    } else if (kind === 1) {
      // a colour map: not used with true colour, skipped
      yield* take(u16(yield* take(5), 3) * 6);
    } else if (kind === 2) {
      yield* emit(box("BellRang")(null));
    } else if (kind === 3) {
      yield* take(3);
      yield* emit(
        box("ClipboardReceived")(yield* reason()),
      );
    } else {
      yield* fail(
        protocolViolation(
          `The server sent an unknown message (${kind})`,
        ),
      );
    }
  }
}
