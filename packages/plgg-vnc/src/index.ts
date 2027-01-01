/**
 * The browser client: everything needed to put a remote
 * screen on a canvas, without a UI of its own. The ready-made
 * viewer is `plgg-vnc/viewer`, the bridge `plgg-vnc/node`.
 */
export {
  type ConnectOptions,
  type VncConnection,
  connectVnc,
} from "plgg-vnc/Client/usecase/connectVnc";
export {
  type RemoteScreen,
  type VncStatus,
  connecting$,
  connected$,
  disconnected$,
} from "plgg-vnc/Client/model/VncStatus";
export {
  type VncFailure,
  unreachable$,
  credentialsRequired$,
  authenticationFailed$,
  unsupported$,
  protocolViolation$,
  connectionLost$,
} from "plgg-vnc/Rfb/model/VncFailure";
