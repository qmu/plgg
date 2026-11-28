# Implementing and consuming an HTTP API

A server that declines a booking still sends an HTTP response. A client that fails to reach the server has neither a status nor a body to read. The handler decides how to represent the business outcome on the wire. The client first decides whether it received a message at all.

## Translate the outcome at the handler

This API accepts a POST and returns 201 with the reference on success. Its contract assigns 400 to invalid input and 409 to a full session or a duplicate reference. Place the three earlier modules in one directory. [application.ts](/concepts/validation/#application-ts) · [seats.ts](/storage/#seats-ts) · [sqlite.ts](/storage/#sqlite-ts). The example uses Node.js 23.9.0, `plgg`, `plgg-http`, `plgg-server`, `plgg-sql`, `plgg-fetch`, and `plgg-test` for its test.

### `booking-api.ts`

```ts
import { mapErr, pipe, proc } from "plgg";
import {
  badRequest,
  internalError,
  jsonResponse,
  statusError,
  statusOf,
} from "plgg-http";
import { post, toFetch, web } from "plgg-server";
import type { Db } from "plgg-sql";
import { readApplication } from "./application.ts";
import { reserve } from "./seats.ts";

export const bookingApi = (db: Db) =>
  toFetch(
    pipe(
      web(),
      post("/bookings", async (ctx) =>
        pipe(
          await proc(
            ctx.req.body,
            readApplication,
            (a) => reserve(db)(a.ref),
            (ref) =>
              jsonResponse(
                ref.content,
                statusOf(201),
              ),
          ),
          mapErr((e) =>
            e.__tag === "InvalidError"
              ? badRequest(
                  "Check the application",
                )
              : e.__tag === "Full" ||
                  e.__tag === "Duplicate"
                ? statusError(
                    statusOf(409),
                    e.content,
                  )
                : internalError(
                    "Storage failure",
                  ),
          ),
        ),
      ),
    ),
  );
```

A `plgg-http` response is data carrying a status, headers and body. `plgg-server` chooses a handler by method and path. Its `toFetch` adapter accepts a standard `Request` and returns a `Response`. Keeping the translation here lets a batch caller use the same reservation function and inspect a `Full` reason directly. This store persists only references. If the contract requires storing notes, change the columns and insert together.

## Check the status before decoding a success body

The success body is a JSON string and the error bodies are text. Applying a success decoder to every response would report a full session as an unreadable JSON document. Save the following as `booking.spec.ts` and run `npx plgg-test .`. It routes the fetch call to the handler in the same process and exercises the real router and SQLite connection.

```ts
import { DatabaseSync } from "node:sqlite";
import { asSoftStr, isErr } from "plgg";
import { decodeJsonBody, post } from "plgg-fetch";
import {
  all,
  check,
  test,
  toBe,
  vi,
} from "plgg-test";
import { bookingApi } from "./booking-api.ts";
import { initSeats } from "./seats.ts";
import { connect } from "./sqlite.ts";

const submit = async (
  url: string,
  body: string,
) => {
  const result = await post(url, {
    body,
    headers: {
      "content-type": "application/json",
    },
  });
  if (isErr(result)) return result.content.__tag;
  const response = result.content;
  if (response.status.content !== 201)
    return String(response.status.content);
  const ref = decodeJsonBody(asSoftStr)(response);
  return isErr(ref)
    ? "Invalid receipt"
    : ref.content;
};

test("submits a booking and reads the outcome", async () => {
  const conn = new DatabaseSync(":memory:");
  const db = connect(conn);
  await initSeats(db);
  vi.stubGlobal("fetch", bookingApi(db));
  const url = "https://seats.test/bookings";
  try {
    return all([
      check(await submit(url, "{"), toBe("400")),
      check(
        await submit(url, '{"ref":"A"}'),
        toBe("A"),
      ),
      check(
        await submit(url, '{"ref":"A"}'),
        toBe("409"),
      ),
      check(
        await submit(url, '{"ref":"B"}'),
        toBe("409"),
      ),
      check(
        await submit(url + "/old", "{}"),
        toBe("404"),
      ),
      check(
        await submit(":", "{}"),
        toBe("NetworkError"),
      ),
    ]);
  } finally {
    vi.unstubAllGlobals();
    conn.close();
  }
});
```

Since A succeeds immediately after the 400, malformed JSON did not consume the last seat. B receives a successfully delivered 409. Changing the path lets the router supply a 404. The final URL cannot form a request, so the client returns `NetworkError` before the handler runs. After a timeout, failure to receive a reply leaves the outcome of the write unknown. One implication for this API is that a caller retrying after a timeout would need a way to check the earlier result by reference.
