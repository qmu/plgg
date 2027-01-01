import {
  type Box,
  type Icon,
  type Option,
  type SoftStr,
  box,
  icon,
  pattern,
} from "plgg";
import { type VncFailure } from "plgg-vnc/Rfb/model/VncFailure";

/** The remote screen a connection is showing. */
export type RemoteScreen = Readonly<{
  name: SoftStr;
  width: number;
  height: number;
}>;

/**
 * Where a connection stands. `Disconnected` is final — a new
 * connection is a new `connectVnc` — and carries `none` when
 * it was this side that ended it.
 */
export type VncStatus =
  | Icon<"Connecting">
  | Box<"Connected", RemoteScreen>
  | Box<"Disconnected", Option<VncFailure>>;

export const connecting = (): VncStatus =>
  icon("Connecting");
export const connected = (
  screen: RemoteScreen,
): VncStatus => box("Connected")(screen);
export const disconnected = (
  failure: Option<VncFailure>,
): VncStatus => box("Disconnected")(failure);

export const connecting$ = () =>
  pattern("Connecting")();
export const connected$ = () =>
  pattern("Connected")();
export const disconnected$ = () =>
  pattern("Disconnected")();
