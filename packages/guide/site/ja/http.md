# HTTP API の実装と応答の読み方

受付 API が申請を断ったときも、クライアントは HTTP の応答を受け取れます。一方、応答を最後まで読み取れなかったとき、クライアントには使える応答が返りません。ここでは申請を送信し、クライアントで受付番号、申請を断った理由、通信障害を区別します。受付に成功したという応答が届いても、番号の形式が正しいかは本文を読んで確かめます。

## 入力と保存の結果からステータスを選ぶ

この API は POST で申請を受け付け、成功時に 201 と申請番号を返します。入力不備には 400、満席と番号の重複には 409 を返すのが、この API の取り決めです。

リポジトリで `sh scripts/build.sh` を実行したら、`packages/guide` で `npm run check:examples -- --keep ja` を実行します。表示されたディレクトリに、この章の `booking-api.ts`、`booking.spec.ts` と、そこから読み込む三つのファイルがそろいます。手で保存する場合は、[application.ts](/concepts/validation/#application-ts)、[seats.ts](/storage/#seats-ts)、[sqlite.ts](/storage/#sqlite-ts) を同じディレクトリに置いてください。実行には Node.js 23.9.0 と `plgg`、`plgg-http`、`plgg-server`、`plgg-sql`、`plgg-fetch`、試験用に `plgg-test` を使います。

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

`plgg-http` の応答にはステータス、ヘッダー、本文が入ります。`plgg-server` がメソッドとパスでハンドラーを選び、`toFetch` が標準の `Request` を受けて `Response` を返します。HTTP 固有の変換をこの場所に置けば、同じ予約関数をバッチから呼ぶときは `Full` のような理由をそのまま読めます。この例で保存するのは申請番号だけです。メモの保存を仕様に加えるなら SQL の列と書き込みを一緒に変更します。

## クライアントはステータスを読んでから本文を検証する

成功の本文は JSON の文字列で、エラーの本文はテキストです。どの応答にも成功用のデコーダーを適用すると、満席を「JSON を読めない」と誤って表示します。次の spec は `booking.spec.ts` に保存し、`npx plgg-test .` で実行できます。送信先を同じプロセスのハンドラーに差し替え、実際のルートと SQLite を通します。受付番号に使える文字列には `"409"` もあります。そこでクライアントは各結果にタグを付けて返します。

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

番号 `"409"` の申請が通ると、ステータスは 201、本文は JSON 文字列の `"409"` です。同じ番号でもう一度申し込むとステータスが 409 になり、本文に重複の理由が入ります。満席のときもステータスは 409 ですが、表示する理由は別です。残席表が読めないときはサーバー側で 500 になり、内部の SQL エラーはクライアントに届きません。

パスだけが違えば 404 の応答を読めます。URL として組み立てられない入力では、リクエストを送る前に `NetworkError` が返ります。送信後にタイムアウトした場合も、クライアントが受付番号を読めたかどうかと、サーバーが予約を確定したかどうかは別です。再送を許す API なら、前の予約を番号で照会する方法も用意します。
