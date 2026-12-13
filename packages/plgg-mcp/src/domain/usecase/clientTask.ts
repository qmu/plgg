import { box, err, isErr, tryCatch } from "plgg";
import {
  type ClientResult,
  requestCancelled,
  transportFailure,
} from "plgg-mcp/domain/model/Client";

export const positiveLimit = (
  value: number,
): boolean =>
  Number.isSafeInteger(value) &&
  value > 0 &&
  value <= 2_147_483_647;

/** Settle even when an injected callback ignores cancellation. */
export const runClientTask = async <T>(
  signals: ReadonlyArray<AbortSignal>,
  timeoutMs: number,
  work: (signal: AbortSignal) => ClientResult<T>,
): ClientResult<T> => {
  if (signals.some((signal) => signal.aborted))
    return err(requestCancelled());
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  const cancelled = new Promise<
    Awaited<ClientResult<T>>
  >((resolve) => {
    controller.signal.addEventListener(
      "abort",
      () =>
        resolve(
          err(
            controller.signal.reason === "timeout"
              ? box("RequestTimeout")(timeoutMs)
              : requestCancelled(),
          ),
        ),
      { once: true },
    );
  });
  signals.forEach((signal) =>
    signal.addEventListener("abort", onAbort, {
      once: true,
    }),
  );
  const timer = setTimeout(
    () => controller.abort("timeout"),
    timeoutMs,
  );
  const finished = tryCatch(
    async () => work(controller.signal),
    () =>
      transportFailure(
        "MCP client callback failed",
      ),
  )(undefined).then((result) =>
    isErr(result) ? result : result.content,
  );
  return Promise.race([
    cancelled,
    finished,
  ]).finally(() => {
    clearTimeout(timer);
    signals.forEach((signal) =>
      signal.removeEventListener(
        "abort",
        onAbort,
      ),
    );
  });
};
