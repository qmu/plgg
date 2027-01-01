# plgg-vnc

> **UNSTABLE** - Experimental study work. Part of the [plgg monorepo](../../README.md).

A **VNC client for the browser**: see and operate a remote screen from a web
app. The RFB protocol is written from scratch on [plgg](../plgg/); the
ready-made viewer is a [plgg-view](../plgg-view/) program drawn with
[plggstrap](../plggstrap/). No third-party dependency.

| Entry | For | What it is |
| --- | --- | --- |
| `plgg-vnc/viewer` | browser | Connection form, screen, controls, and reconnecting |
| `plgg-vnc` | browser | The client alone: a canvas and a URL, no UI |
| `plgg-vnc/node` | Node | The bridge from WebSocket to an ordinary VNC server |

A browser cannot open the TCP connection a VNC server expects, so something has
to carry RFB over a WebSocket: the bridge here, an existing websockify, or a
server with WebSocket built in (QEMU, for example).

## Try it

```sh
npm run example                            # a built-in demo screen, password: demo
VNC_TARGETS=10.0.0.5:5900 npm run example  # your own VNC server
```

Open the printed address. [`example/`](example/) is the whole app.

## Use it

The package is not on npm yet: use it inside this monorepo, after
`npm run build` here (its dependencies' `dist` must be built first).

On the server, attach the bridge to the HTTP server you already have:

```ts
import { createServer } from "node:http";
import { none } from "plgg";
import { allowTargets, attachVncBridge } from "plgg-vnc/node";

const server = createServer(app);
const allowed = allowTargets(["10.0.0.5:5900", "desk.internal:5901"]);

attachVncBridge(server, {
  path: "/vnc",
  // your own login check comes first
  resolve: async (request) =>
    (await isSignedIn(request)) ? allowed(request) : none(),
});
```

On the page, mount the viewer:

```ts
import { kitCss } from "plggstrap";
import { defaultTheme } from "plggstrap/style";
import { mountVncViewer } from "plgg-vnc/viewer";

const style = document.createElement("style");
style.textContent = kitCss(defaultTheme);
document.head.append(style);

const unmount = mountVncViewer({
  url: (target) =>
    `wss://${location.host}/vnc?target=${encodeURIComponent(target)}`,
  target: "10.0.0.5:5900",
})(document.querySelector("#viewer"));
```

`labels: japaneseLabels` switches the texts; `viewOnly: true` shows without
operating. A plgg-view app can embed `initViewer` / `updateViewer` /
`viewViewer` in its own program instead.

Or draw your own UI around the client:

```ts
import { connectVnc } from "plgg-vnc";

const connection = connectVnc({
  url: "wss://example.com/vnc?target=10.0.0.5:5900",
  canvas,
  password,
  onStatus: (status) => {
    // Connecting, Connected {name, width, height}, or
    // Disconnected: none if you ended it, else the reason
  },
});
connection.disconnect();
```

`connectVnc` never throws. Each connection ends with exactly one `Disconnected`;
to reconnect, call it again. The reason is a tagged value: `Unreachable`,
`CredentialsRequired`, `AuthenticationFailed`, `Unsupported`,
`ProtocolViolation` or `ConnectionLost`.

## What works

- **Screen**: Raw, CopyRect, RRE, Hextile and ZRLE; resizing; the remote cursor.
  CSS may show the canvas at any size.
- **Mouse**: three buttons, dragging, and scrolling both ways. A touch acts as
  the left button.
- **Keyboard**: every key while the screen has the focus, Tab included; a click
  elsewhere takes the keyboard back. Shortcuts the browser or the operating
  system keeps (Ctrl+W, Alt+Tab) do not arrive. `typeText` types any text,
  which is also the way in for an input method or a phone; whether a character
  comes out is up to the server.
- **Clipboard**: text both ways, Latin-1 only, as the protocol defines it.
- **Login**: none, the VNC password, or a user name and password (VeNCrypt
  Plain). RFB 3.3, 3.7 and 3.8.

Not supported: TLS inside VNC (VeNCrypt's TLS and X.509 types), Apple's and
RealVNC's own logins, Tight encoding, sound and file transfer. For macOS Screen
Sharing, turn on "VNC viewers may control screen with password".

## Security

- The bridge reaches into the network its server stands in. `resolve` has no
  default for that reason: check who is asking, and list the targets.
- Only pages of the bridge's own host may connect unless `allowOrigin` says
  otherwise.
- Serve the page over HTTPS and use `wss:`. VNC itself does not encrypt: keep
  the bridge near the VNC server, or tunnel that part.
- A VNC password counts for its first eight bytes only. Use a strong login in
  front of the bridge.

## Tests

`npm test` runs the specs. `npm run test:browser` operates the viewer in
Chromium against a small RFB server, through the bridge.
