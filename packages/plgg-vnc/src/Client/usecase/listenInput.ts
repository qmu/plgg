import {
  type HeldKeys,
  type KeyResult,
  pressKey,
  releaseAll,
  releaseKey,
} from "plgg-vnc/Input/usecase/keysym";
import {
  type Point,
  buttonMask,
  toRemote,
  wheelClicks,
} from "plgg-vnc/Input/usecase/pointer";
import { type Bytes } from "plgg-vnc/Rfb/model/Bytes";
import {
  keyMessage,
  pointerMessage,
} from "plgg-vnc/Rfb/usecase/clientMessage";

/**
 * Forwards what happens on the canvas to the server, until
 * the returned cleanup is called. The held keys and the
 * scroll remainder are the mutable seam of the listeners.
 *
 * While the canvas has the focus every key goes to the
 * remote screen, Tab included: that is what a remote desktop
 * is for, and a click elsewhere takes the keyboard back.
 */
export const listenInput = (
  canvas: HTMLCanvasElement,
  send: (message: Bytes) => void,
): (() => void) => {
  const listening = new AbortController();
  let held: HeldKeys = new Map();
  let rest: Point = { x: 0, y: 0 };

  const apply = (result: KeyResult): void => {
    held = result.held;
    result.strokes.forEach((stroke) =>
      send(
        keyMessage(stroke.keysym, stroke.down),
      ),
    );
  };
  const place = (event: MouseEvent): Point =>
    toRemote(
      { x: event.clientX, y: event.clientY },
      canvas.getBoundingClientRect(),
      canvas,
    );
  const pointer = (
    event: PointerEvent,
    buttons: number,
  ): void => {
    // a second finger is not a second mouse
    if (!event.isPrimary) return;
    const at = place(event);
    send(
      pointerMessage(
        buttonMask(buttons),
        at.x,
        at.y,
      ),
    );
  };
  const options = {
    signal: listening.signal,
    passive: false,
  };

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      event.preventDefault();
      canvas.focus({ preventScroll: true });
      // a drag may leave the canvas and still be released
      canvas.setPointerCapture(event.pointerId);
      pointer(event, event.buttons);
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => pointer(event, event.buttons),
    options,
  );
  canvas.addEventListener(
    "pointerup",
    (event) => pointer(event, event.buttons),
    options,
  );
  canvas.addEventListener(
    "pointercancel",
    (event) => pointer(event, 0),
    options,
  );
  canvas.addEventListener(
    "contextmenu",
    (event) => event.preventDefault(),
    options,
  );
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const at = place(event);
      const buttons = buttonMask(event.buttons);
      const scrolled = wheelClicks(
        { x: event.deltaX, y: event.deltaY },
        event.deltaMode,
        rest,
      );
      rest = scrolled.rest;
      scrolled.buttons.forEach((wheel) => {
        send(
          pointerMessage(
            buttons | wheel,
            at.x,
            at.y,
          ),
        );
        send(pointerMessage(buttons, at.x, at.y));
      });
    },
    options,
  );
  canvas.addEventListener(
    "keydown",
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.isComposing) return;
      apply(pressKey(event, event.metaKey)(held));
    },
    options,
  );
  canvas.addEventListener(
    "keyup",
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      apply(releaseKey(event.code)(held));
    },
    options,
  );
  canvas.addEventListener(
    "blur",
    () => apply(releaseAll(held)),
    options,
  );

  return () => {
    listening.abort();
    apply(releaseAll(held));
  };
};
