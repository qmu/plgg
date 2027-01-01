import {
  type Bytes,
  concatBytes,
} from "plgg-vnc/Rfb/model/Bytes";
import {
  type Rfb,
  type RfbEvent,
} from "plgg-vnc/Rfb/model/Step";
import { type VncFailure } from "plgg-vnc/Rfb/model/VncFailure";

export type FeedHandlers = Readonly<{
  send: (bytes: Bytes) => void;
  event: (event: RfbEvent) => void;
  fail: (failure: VncFailure) => void;
}>;

/**
 * Drives a session: returns the function that takes the
 * bytes as they arrive, in whatever pieces the transport
 * cuts them. The queue of pieces and the pending need are
 * the one mutable seam; pieces are joined only when a read
 * spans them, so a large update is not copied per packet.
 */
export const startFeed = (
  session: Rfb<never>,
  handlers: FeedHandlers,
): ((bytes: Bytes) => void) => {
  const queue: Array<Bytes> = [];
  let buffered = 0;
  let need = 0;
  let ended = false;

  const dequeue = (count: number): Bytes => {
    const parts: Array<Bytes> = [];
    let left = count;
    while (left > 0) {
      const head = queue[0];
      if (head === undefined) break;
      const part = head.subarray(0, left);
      parts.push(part);
      left -= part.length;
      if (part.length === head.length) {
        queue.shift();
      } else {
        queue[0] = head.subarray(part.length);
      }
    }
    buffered -= count;
    const only = parts[0];
    return parts.length === 1 &&
      only !== undefined
      ? only
      : concatBytes(parts);
  };

  const run = (): void => {
    while (!ended && buffered >= need) {
      const step = session.next(
        dequeue(need),
      ).value;
      need = 0;
      switch (step.__tag) {
        case "Need":
          need = step.content;
          break;
        case "Send":
          handlers.send(step.content);
          break;
        case "Event":
          handlers.event(step.content);
          break;
        case "Fail":
          ended = true;
          handlers.fail(step.content);
          break;
      }
    }
  };

  run();
  return (bytes) => {
    queue.push(bytes);
    buffered += bytes.length;
    run();
  };
};
