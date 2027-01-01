import {
  type Box,
  type SoftStr,
  box,
} from "plgg";
import { type Bytes } from "plgg-vnc/Rfb/model/Bytes";
import { type VncFailure } from "plgg-vnc/Rfb/model/VncFailure";

/** An area of the remote screen. */
export type Area = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
}>;

/** What the server told us, for the surface to show. */
export type RfbEvent =
  | Box<
      "Ready",
      Readonly<{
        name: SoftStr;
        width: number;
        height: number;
      }>
    >
  | Box<
      "Painted",
      Readonly<{ area: Area; rgba: Bytes }>
    >
  | Box<
      "Copied",
      Readonly<{
        area: Area;
        fromX: number;
        fromY: number;
      }>
    >
  | Box<
      "Resized",
      Readonly<{ width: number; height: number }>
    >
  | Box<
      "CursorChanged",
      Readonly<{ area: Area; rgba: Bytes }>
    >
  | Box<"ClipboardReceived", SoftStr>
  | Box<"BellRang", null>;

/**
 * One thing the protocol asks of its driver. The session is
 * a generator of these, so the whole of RFB is written in
 * the order the specification tells it, touches no socket,
 * and is tested by feeding it bytes.
 */
export type Step =
  | Box<"Need", number>
  | Box<"Send", Bytes>
  | Box<"Event", RfbEvent>
  | Box<"Fail", VncFailure>;

/** A part of the protocol, answered with the bytes it asked for. */
export type Rfb<T> = Generator<Step, T, Bytes>;

export function* take(count: number): Rfb<Bytes> {
  return count === 0
    ? new Uint8Array(0)
    : yield box("Need")(count);
}

export function* send(
  bytes: Uint8Array | ReadonlyArray<number>,
): Rfb<void> {
  yield box("Send")(Uint8Array.from(bytes));
}

export function* emit(
  event: RfbEvent,
): Rfb<void> {
  yield box("Event")(event);
}

/**
 * Ends the session. The driver never resumes a failed
 * session, which is what the `never` says.
 */
export function* fail(
  failure: VncFailure,
): Rfb<never> {
  for (;;) {
    yield box("Fail")(failure);
  }
}
