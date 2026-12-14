import { isErr, isOk } from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { rpcSuccess } from "plgg-mcp/domain/model/RpcMessage";
import { parseFrame } from "plgg-mcp/domain/usecase/parseFrame";
import {
  createSseDecoder,
  encodeSseEvent,
  encodeSseFrame,
} from "plgg-mcp/domain/usecase/sseCodec";

const bytes = (text: string) =>
  new TextEncoder().encode(text);

test("SSE framing survives every UTF-8 and CRLF split and ignores priming and comments", () => {
  const input = bytes(
    "\uFEFF: heartbeat\r\nid: ignored\r\ndata:\r\n\r\nevent: message\rdata: 世界\r\ndata:  two\n\n",
  );
  return all(
    Array.from(
      { length: input.length + 1 },
      (_, split) => {
        const created = createSseDecoder();
        if (isErr(created))
          return check(isOk(created), toBe(true));
        const decoder = created.content;
        const first = decoder.push(
          input.slice(0, split),
        );
        const second = decoder.push(
          input.slice(split),
        );
        return all([
          check(
            isOk(first) &&
              isOk(second) && [
                ...first.content,
                ...second.content,
              ],
            toEqual(["世界\n two"]),
          ),
          check(
            isOk(decoder.finish()),
            toBe(true),
          ),
        ]);
      },
    ),
  );
});

test("SSE decoding enforces line and event budgets and fails on invalid UTF-8", () => {
  const line = createSseDecoder({
    maxLineBytes: 7,
  });
  const event = createSseDecoder({
    maxEventBytes: 14,
  });
  const fatal = createSseDecoder();
  const truncated = createSseDecoder();
  if (
    isErr(line) ||
    isErr(event) ||
    isErr(fatal) ||
    isErr(truncated)
  )
    return check(false, toBe(true));
  return all([
    check(
      isErr(
        createSseDecoder({ maxEventBytes: 0 }),
      ),
      toBe(true),
    ),
    check(
      isOk(line.content.push(bytes("data: x"))),
      toBe(true),
    ),
    check(
      isErr(line.content.push(bytes("x"))),
      toBe(true),
    ),
    check(
      isErr(line.content.push(bytes("\n\n"))),
      toBe(true),
    ),
    check(
      isOk(
        event.content.push(bytes("data: x\n")),
      ),
      toBe(true),
    ),
    check(
      isErr(
        event.content.push(bytes("data: y\n")),
      ),
      toBe(true),
    ),
    check(
      isErr(
        fatal.content.push(
          Uint8Array.of(0xff, 10),
        ),
      ),
      toBe(true),
    ),
    check(
      isOk(
        truncated.content.push(
          Uint8Array.of(0xf0),
        ),
      ),
      toBe(true),
    ),
    check(
      isErr(truncated.content.finish()),
      toBe(true),
    ),
  ]);
});

test("SSE encodes complete frames and discards an event without a blank delimiter", () => {
  const created = createSseDecoder();
  const message = rpcSuccess(1, {
    text: "日本語",
    resultType: "complete",
  });
  const encoded = encodeSseFrame(message);
  if (isErr(created) || isErr(encoded))
    return check(false, toBe(true));
  const decoder = created.content;
  const data = decoder.push(
    encodeSseEvent("one\r\ntwo\n"),
  );
  const frame = decoder.push(encoded.content);
  const incomplete = decoder.push(
    bytes("data: incomplete\n"),
  );
  return all([
    check(data.content, toEqual(["one\ntwo\n"])),
    check(
      isOk(frame) &&
        frame.content.map(
          (value) => parseFrame(value).content,
        ),
      toEqual([message]),
    ),
    check(incomplete.content, toEqual([])),
    check(isOk(decoder.finish()), toBe(true)),
    check(
      isErr(decoder.push(bytes("\n"))),
      toBe(true),
    ),
  ]);
});
