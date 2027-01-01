/** The Node side: the bridge from a browser's WebSocket to
 * an ordinary VNC server. */
export {
  type VncTarget,
  type ResolveTarget,
  type BridgeOptions,
  parseTarget,
  allowTargets,
  attachVncBridge,
} from "plgg-vnc/vendors/node/vncBridge";
