# Implementing and consuming an HTTP API

A server that declines a booking still sends an HTTP response. A client that fails to reach the server has neither a status nor a body to read. The handler decides how to represent the business outcome on the wire. The client checks whether a usable response arrived, then reads the status. Even a 201 needs a body check before the client can use its reference.

## Translate the outcome at the handler

This API accepts a POST and returns 201 with the reference on success. Its contract assigns 400 to invalid input and 409 to a full session or a duplicate reference.

After running `sh scripts/build.sh` at the repository root, run `npm run check:examples -- --keep en` in `packages/guide`. The printed directory contains `booking-api.ts`, `booking.spec.ts` and all three prerequisites. To save the files by hand, use these modules. [application.ts](/concepts/validation/#application-ts) · [seats.ts](/storage/#seats-ts) · [sqlite.ts](/storage/#sqlite-ts). The example uses Node.js 23.9.0, `plgg`, `plgg-http`, `plgg-server`, `plgg-sql`, `plgg-fetch`, and `plgg-test` for its test.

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
          mapErr((e) => {
            switch (e.__tag) {
              case "InvalidError":
                return badRequest("Check the application");
              case "Full":
              case "Duplicate":
                return statusError(statusOf(409), e.content);
              default:
                return internalError("Storage failure");
            }
          }),
        ),
      ),
    ),
  );
```

A `plgg-http` response is data carrying a status, headers and body. `plgg-server` chooses a handler by method and path. Its `toFetch` adapter accepts a standard `Request` and returns a `Response`. Keeping the translation here lets a batch caller use the same reservation function and inspect a `Full` reason directly. This store persists only references. If the contract requires storing notes, change the columns and insert together.

## Check the status before decoding a success body

The success body is a JSON string and the error bodies are text. Applying a success decoder to every response would report a full session as an unreadable JSON document. Save the following as `booking.spec.ts` and run `npx plgg-test .`. It routes the fetch call to the handler in the same process and exercises the real router and SQLite connection. A reference can itself be the string `"409"`, so the client tags each outcome.

### `booking.spec.ts`

```ts
import { DatabaseSync } from "node:sqlite";
import { box, isErr } from "plgg";
import { decodeJsonBody, post } from "plgg-fetch";
import { jsonResponse, statusOf, type HttpResponse } from "plgg-http";
import { all, check, test, toEqual, vi } from "plgg-test";
import { readReference } from "./application.ts";
import { bookingApi } from "./booking-api.ts";
import { initSeats } from "./seats.ts";
import { connect } from "./sqlite.ts";

const receipt = box("Receipt");
const httpStatus = box("HttpStatus");
const refused = (status: number, body: HttpResponse["body"]) =>
  httpStatus({ status, body });
const badReceipt = box("InvalidReceipt");
const clientError = box("ClientError");

const readReply = (response: HttpResponse) => {
  const status = response.status.content;
  if (status !== 201) return refused(status, response.body);
  const ref = decodeJsonBody(readReference)(response);
  return isErr(ref) ? badReceipt(status) : receipt(ref.content.content);
};

const submit = async (url: string, body: string) => {
  const result = await post(url, {
    body,
    headers: { "content-type": "application/json" },
  });
  return isErr(result)
    ? clientError(result.content.__tag)
    : readReply(result.content);
};

test("reads a receipt, a refusal and a transport failure", async () => {
  const conn = new DatabaseSync(":memory:");
  const db = connect(conn);
  await initSeats(db);
  vi.stubGlobal("fetch", bookingApi(db));
  const url = "https://seats.test/bookings";
  try {
    const invalid = await submit(url, "{");
    const accepted = await submit(url, '{"ref":"409"}');
    const duplicate = await submit(url, '{"ref":"409"}');
    const full = await submit(url, '{"ref":"B"}');
    await db.execScript("DROP TABLE seats");
    const unavailable = await submit(url, '{"ref":"C"}');
    return all([
      check(invalid, toEqual(refused(400, "Check the application"))),
      check(accepted, toEqual(receipt("409"))),
      check(duplicate, toEqual(refused(409, "Reference in use"))),
      check(full, toEqual(refused(409, "No seats left"))),
      check(unavailable, toEqual(refused(500, "Internal Server Error"))),
      check(
        await submit(url + "/old", "{}"),
        toEqual(refused(404, "Not Found")),
      ),
      check(await submit(":", "{}"), toEqual(clientError("NetworkError"))),
      check(
        readReply(jsonResponse("", statusOf(201))),
        toEqual(badReceipt(201)),
      ),
    ]);
  } finally {
    vi.unstubAllGlobals();
    conn.close();
  }
});
```

The first application with reference "409" gets a 201 with that JSON string in its body. Submitting it again gives a 409 whose body explains the duplicate. A full session also gives a 409 with a different reason. Dropping the inventory table makes the server return 500 and keeps the SQL error out of the response.

A wrong path still produces a readable 404. An invalid URL fails before sending and returns `NetworkError`. A timeout after sending leaves the outcome of the write unknown. An API that supports retries could let the caller look up the first reservation by reference.
