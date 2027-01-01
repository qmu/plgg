import {
  type Box,
  type SoftStr,
  box,
  pattern,
} from "plgg";

/**
 * Why a connection is not there (any more). The content is
 * an English sentence for a log or a message; the tag is
 * what an app decides on.
 *
 * - `Unreachable` — no RFB session was ever started.
 * - `CredentialsRequired` — the server asks for a password
 *   or user name that was not given.
 * - `AuthenticationFailed` — it refused what was given.
 * - `Unsupported` — it only offers something this client
 *   does not speak.
 * - `ProtocolViolation` — it sent something that is not RFB.
 * - `ConnectionLost` — an established session broke off.
 */
export type VncFailure =
  | Box<"Unreachable", SoftStr>
  | Box<"CredentialsRequired", SoftStr>
  | Box<"AuthenticationFailed", SoftStr>
  | Box<"Unsupported", SoftStr>
  | Box<"ProtocolViolation", SoftStr>
  | Box<"ConnectionLost", SoftStr>;

export const unreachable = (
  reason: SoftStr,
): VncFailure => box("Unreachable")(reason);
export const credentialsRequired = (
  reason: SoftStr,
): VncFailure =>
  box("CredentialsRequired")(reason);
export const authenticationFailed = (
  reason: SoftStr,
): VncFailure =>
  box("AuthenticationFailed")(reason);
export const unsupported = (
  reason: SoftStr,
): VncFailure => box("Unsupported")(reason);
export const protocolViolation = (
  reason: SoftStr,
): VncFailure => box("ProtocolViolation")(reason);
export const connectionLost = (
  reason: SoftStr,
): VncFailure => box("ConnectionLost")(reason);

export const unreachable$ = () =>
  pattern("Unreachable")();
export const credentialsRequired$ = () =>
  pattern("CredentialsRequired")();
export const authenticationFailed$ = () =>
  pattern("AuthenticationFailed")();
export const unsupported$ = () =>
  pattern("Unsupported")();
export const protocolViolation$ = () =>
  pattern("ProtocolViolation")();
export const connectionLost$ = () =>
  pattern("ConnectionLost")();
