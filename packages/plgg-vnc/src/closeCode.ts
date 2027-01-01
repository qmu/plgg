/**
 * WebSocket close codes the bridge explains itself with, so
 * the client can tell "no such server" from a lost session.
 */
export const closeCode = {
  /** The target may not be connected to. */
  refused: 4403,
  /** The target did not accept the connection. */
  unreachable: 4502,
  /** The VNC server closed an established connection. */
  serverClosed: 4500,
} as const;
