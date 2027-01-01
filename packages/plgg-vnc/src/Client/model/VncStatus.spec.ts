import { match, none, some } from "plgg";
import { check, test, toEqual } from "plgg-test";
import {
  type VncStatus,
  connected,
  connected$,
  connecting,
  connecting$,
  disconnected,
  disconnected$,
} from "plgg-vnc/Client/model/VncStatus";
import {
  type VncFailure,
  authenticationFailed,
  authenticationFailed$,
  connectionLost,
  connectionLost$,
  credentialsRequired,
  credentialsRequired$,
  protocolViolation,
  protocolViolation$,
  unreachable,
  unreachable$,
  unsupported,
  unsupported$,
} from "plgg-vnc/Rfb/model/VncFailure";

const reason = (failure: VncFailure): string =>
  match(failure)(
    [unreachable$(), (): string => "address"],
    [credentialsRequired$(), (): string => "ask"],
    [
      authenticationFailed$(),
      (): string => "ask again",
    ],
    [unsupported$(), (): string => "method"],
    [
      protocolViolation$(),
      (): string => "not VNC",
    ],
    [connectionLost$(), (): string => "retry"],
  );

const say = (status: VncStatus): string =>
  match(status)(
    [connecting$(), (): string => "…"],
    [
      connected$(),
      ({ content }): string => content.name,
    ],
    [
      disconnected$(),
      ({ content }): string =>
        content.__tag === "None"
          ? "ended"
          : reason(content.content),
    ],
  );

test("an app can fold every status and every reason", () =>
  check(
    [
      connecting(),
      connected({
        name: "desk",
        width: 1,
        height: 1,
      }),
      disconnected(none()),
      ...[
        unreachable,
        credentialsRequired,
        authenticationFailed,
        unsupported,
        protocolViolation,
        connectionLost,
      ].map((make) =>
        disconnected(some(make("x"))),
      ),
    ].map(say),
    toEqual([
      "…",
      "desk",
      "ended",
      "address",
      "ask",
      "ask again",
      "method",
      "not VNC",
      "retry",
    ]),
  ));
