import {
  type Bytes,
  concatBytes,
  latin1Bytes,
  u16Bytes,
  u32Bytes,
} from "plgg-vnc/Rfb/model/Bytes";
import { type Area } from "plgg-vnc/Rfb/model/Step";

/**
 * 32 bits per pixel, little-endian, red in the lowest byte:
 * the layout of `ImageData`, so nothing is converted here.
 */
export const setPixelFormat: Bytes =
  Uint8Array.from([
    0, 0, 0, 0, 32, 24, 0, 1, 0, 255, 0, 255, 0,
    255, 0, 8, 16, 0, 0, 0,
  ]);

/** In order of preference. */
export const setEncodings = (
  encodings: ReadonlyArray<number>,
): Bytes =>
  Uint8Array.from([
    2,
    0,
    ...u16Bytes(encodings.length),
    ...encodings.flatMap(u32Bytes),
  ]);

export const updateRequest = (
  incremental: boolean,
  area: Area,
): Bytes =>
  Uint8Array.from([
    3,
    incremental ? 1 : 0,
    ...u16Bytes(area.x),
    ...u16Bytes(area.y),
    ...u16Bytes(area.width),
    ...u16Bytes(area.height),
  ]);

export const keyMessage = (
  keysym: number,
  down: boolean,
): Bytes =>
  Uint8Array.from([
    4,
    down ? 1 : 0,
    0,
    0,
    ...u32Bytes(keysym),
  ]);

export const pointerMessage = (
  buttons: number,
  x: number,
  y: number,
): Bytes =>
  Uint8Array.from([
    5,
    buttons,
    ...u16Bytes(x),
    ...u16Bytes(y),
  ]);

export const clipboardMessage = (
  value: string,
): Bytes => {
  const text = latin1Bytes(
    value.replace(/\r\n?/g, "\n"),
  );
  return concatBytes([
    Uint8Array.from([
      6,
      0,
      0,
      0,
      ...u32Bytes(text.length),
    ]),
    text,
  ]);
};
