import {
  type Option,
  type SoftStr,
  fromNullable,
  isErr,
  isNone,
  none,
  pipe,
  some,
  tryCatch,
} from "plgg";
import {
  type VncStatus,
  connected,
  connecting,
  disconnected,
} from "plgg-vnc/Client/model/VncStatus";
import { listenInput } from "plgg-vnc/Client/usecase/listenInput";
import { canvasSurface } from "plgg-vnc/Client/usecase/surface";
import {
  type KeyStroke,
  keysym,
  typeStrokes,
} from "plgg-vnc/Input/usecase/keysym";
import { type Bytes } from "plgg-vnc/Rfb/model/Bytes";
import { type RfbEvent } from "plgg-vnc/Rfb/model/Step";
import {
  type VncFailure,
  connectionLost,
  protocolViolation,
  unreachable,
  unsupported,
} from "plgg-vnc/Rfb/model/VncFailure";
import {
  clipboardMessage,
  keyMessage,
} from "plgg-vnc/Rfb/usecase/clientMessage";
import { startFeed } from "plgg-vnc/Rfb/usecase/feed";
import { rfbSession } from "plgg-vnc/Rfb/usecase/session";
import { closeCode } from "plgg-vnc/closeCode";

export type ConnectOptions = Readonly<{
  /** A `ws:` or `wss:` URL that carries RFB: plgg-vnc's own
   * bridge, websockify, or a server with WebSocket built in. */
  url: SoftStr;
  /** Where the remote screen is drawn and operated. It takes
   * the remote size; CSS may show it at any other. */
  canvas: HTMLCanvasElement;
  password?: SoftStr;
  /** Only for servers that ask for one (VeNCrypt Plain). */
  username?: SoftStr;
  /** Show only: mouse and keyboard stay here. */
  viewOnly?: boolean;
  /** How long to wait for the screen; 20 seconds unless set. */
  timeoutMs?: number;
  /** WebSocket subprotocols, for an endpoint that insists. */
  protocols?: ReadonlyArray<SoftStr>;
  onStatus?: (status: VncStatus) => void;
  /** The remote side copied a text. */
  onClipboard?: (text: SoftStr) => void;
  onBell?: () => void;
}>;

/** A running connection. Everything but `disconnect` does
 * nothing unless it is connected and may be operated. */
export type VncConnection = Readonly<{
  disconnect: () => void;
  /** Types a text key by key, in any script. */
  typeText: (text: SoftStr) => void;
  /** Puts a text on the remote clipboard (Latin-1 only, as
   * the protocol defines it). */
  sendClipboard: (text: SoftStr) => void;
  sendCtrlAltDel: () => void;
}>;

const ctrlAltDel: ReadonlyArray<KeyStroke> = [
  { keysym: keysym.controlLeft, down: true },
  { keysym: keysym.altLeft, down: true },
  { keysym: keysym.delete, down: true },
  { keysym: keysym.delete, down: false },
  { keysym: keysym.altLeft, down: false },
  { keysym: keysym.controlLeft, down: false },
];

const given = (
  value: SoftStr | undefined,
): Option<SoftStr> =>
  value === undefined || value === ""
    ? none()
    : some(value);

/** What a socket closing by itself means. */
const closeFailure = (
  event: CloseEvent,
  live: boolean,
): VncFailure => {
  const reason = pipe(event.reason, (r) =>
    r === "" ? "" : `: ${r}`,
  );
  return event.code === closeCode.refused ||
    event.code === closeCode.unreachable
    ? unreachable(
        `The VNC server could not be reached${reason}`,
      )
    : live
      ? connectionLost(
          `The connection to the VNC server was lost${reason}`,
        )
      : unreachable(
          `The VNC endpoint could not be reached${reason}`,
        );
};

/**
 * Connects a canvas to a VNC server and keeps it drawn and
 * operable until either side ends it. Never throws: every
 * outcome arrives through `onStatus`, starting — after this
 * function has returned — with `Connecting` and ending with
 * exactly one `Disconnected`.
 */
export const connectVnc = (
  options: ConnectOptions,
): VncConnection => {
  // The socket's lifetime is the one mutable seam.
  let socket: Option<WebSocket> = none();
  let stopInput: () => void = () => undefined;
  let stopTimer: () => void = () => undefined;
  let live = false;
  let opened = false;
  let ended = false;

  const report = (status: VncStatus): void =>
    options.onStatus?.(status);

  const transmit = (bytes: Bytes): void => {
    if (
      socket.__tag === "Some" &&
      socket.content.readyState === WebSocket.OPEN
    ) {
      socket.content.send(bytes);
    }
  };

  const end = (
    failure: Option<VncFailure>,
  ): void => {
    if (ended) return;
    stopTimer();
    stopInput();
    surface.__tag === "Some" &&
      surface.content.clearCursor();
    ended = true;
    live = false;
    socket.__tag === "Some" &&
      socket.content.close();
    report(disconnected(failure));
  };

  const surface = canvasSurface(options.canvas);

  const operable = (): boolean =>
    live && options.viewOnly !== true;

  const stroke = (
    strokes: ReadonlyArray<KeyStroke>,
  ): void =>
    operable()
      ? strokes.forEach((s) =>
          transmit(keyMessage(s.keysym, s.down)),
        )
      : undefined;

  const start = (): void => {
    if (ended) return;
    report(connecting());
    if (ended) return;
    if (isNone(surface)) {
      end(
        some(
          unsupported(
            "The canvas cannot be drawn on in 2D",
          ),
        ),
      );
      return;
    }
    const screen = surface.content;
    const made = tryCatch(
      (url: SoftStr) =>
        new WebSocket(url, [
          ...(options.protocols ?? []),
        ]),
      () =>
        unreachable(
          `Not a usable WebSocket address: ${options.url}`,
        ),
    )(options.url);
    if (isErr(made)) {
      end(some(made.content));
      return;
    }
    const ws = made.content;
    socket = some(ws);
    ws.binaryType = "arraybuffer";

    const handle = (event: RfbEvent): void => {
      // a callback may have disconnected meanwhile
      if (ended) return;
      switch (event.__tag) {
        case "Ready": {
          const { width, height } = event.content;
          live = true;
          stopTimer();
          screen.resize(width, height);
          if (options.viewOnly !== true) {
            // focusable, so that it can take the keyboard
            if (
              !options.canvas.hasAttribute(
                "tabindex",
              )
            ) {
              options.canvas.tabIndex = 0;
            }
            options.canvas.style.touchAction =
              "none";
            stopInput = listenInput(
              options.canvas,
              transmit,
            );
          }
          report(connected(event.content));
          break;
        }
        case "Painted":
          screen.paint(
            event.content.area,
            event.content.rgba,
          );
          break;
        case "Copied":
          screen.copy(
            event.content.area,
            event.content.fromX,
            event.content.fromY,
          );
          break;
        case "Resized":
          screen.resize(
            event.content.width,
            event.content.height,
          );
          break;
        case "CursorChanged":
          screen.cursor(
            event.content.area,
            event.content.rgba,
          );
          break;
        case "ClipboardReceived":
          options.onClipboard?.(event.content);
          break;
        case "BellRang":
          options.onBell?.();
          break;
      }
    };

    const feed = startFeed(
      rfbSession({
        username: given(options.username),
        password: given(options.password),
      }),
      {
        send: transmit,
        event: handle,
        fail: (failure) => end(some(failure)),
      },
    );
    ws.addEventListener("open", () => {
      opened = true;
    });
    ws.addEventListener(
      "message",
      (event: MessageEvent<unknown>) => {
        if (ended) return;
        if (event.data instanceof ArrayBuffer) {
          feed(new Uint8Array(event.data));
        } else {
          end(
            some(
              protocolViolation(
                "The endpoint sent text instead of VNC data",
              ),
            ),
          );
        }
      },
    );
    ws.addEventListener("close", (event) =>
      end(some(closeFailure(event, opened))),
    );
    const timer = setTimeout(
      () =>
        end(
          some(
            unreachable(
              "The VNC server did not answer in time",
            ),
          ),
        ),
      pipe(
        fromNullable(options.timeoutMs),
        (ms) =>
          isNone(ms) ? 20_000 : ms.content,
      ),
    );
    stopTimer = () => clearTimeout(timer);
  };

  queueMicrotask(start);

  return {
    disconnect: () => end(none()),
    typeText: (text) => stroke(typeStrokes(text)),
    sendClipboard: (text) =>
      operable()
        ? transmit(clipboardMessage(text))
        : undefined,
    sendCtrlAltDel: () => stroke(ctrlAltDel),
  };
};
