# 予約を受け付ける HTTP API を作り、クライアントで応答を読む

座席の予約を送信して受付番号が届かなかったとき、満席を知らせる応答が届いたのか、通信が途切れて応答を最後まで読めなかったのかで、利用者に伝える内容は変わります。ここではクライアントが、受付番号、予約を断った理由、通信障害の三つを区別できるようにします。予約に成功したというステータスが届いたときも、本文を読んで、受付番号が正しい形式になっているかを確かめます。

## 申請の内容と予約の結果に応じて HTTP ステータスを返す

この API は POST で申請を受け付けます。予約できればステータス 201 と申請番号を、入力に不備があれば 400 を返します。満席の場合と、すでに同じ番号で予約がある場合は、どちらも 409 を返す取り決めにします。

例を手元で試すには、リポジトリのルートで `sh scripts/build.sh` を実行し、次に `packages/guide` で `npm run check:examples -- --keep ja` を実行してください。表示されたディレクトリには、この章の `booking-api.ts` と `booking.spec.ts` のほか、両者が読み込む三つのファイルもそろっています。

自分でファイルを保存する場合は、[application.ts](/concepts/validation/#application-ts)、[seats.ts](/storage/#seats-ts)、[sqlite.ts](/storage/#sqlite-ts) をこの章の二つのファイルと同じディレクトリに置いてください。この例では Node.js 23.9.0 と `plgg`、`plgg-http`、`plgg-server`、`plgg-sql`、`plgg-fetch` を使い、テストには `plgg-test` を使います。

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

`plgg-server` はリクエストのメソッドとパスを基に、どのハンドラーを呼ぶか決めます。`POST /bookings` のハンドラーは申請を読み、予約の結果に応じて `plgg-http` の応答を作ります。この応答にはステータス、ヘッダー、本文が含まれます。`toFetch` を使うと、この API に標準の `Request` を渡し、`Response` を受け取れます。

満席を 409 に変換する処理はハンドラーに置いています。そのため、同じ予約関数をバッチ処理から呼ぶときには、`Full` という失敗理由をそのまま受け取れます。この予約関数が保存するのは申請番号だけです。メモも保存する仕様に変えるなら、データベースにメモの列を追加し、書き込みに使う SQL も変更します。

## クライアントでステータスを確かめてから受付番号を読み取る

予約に成功したとき、本文には受付番号が JSON の文字列として入ります。エラーの本文はテキストなので、すべての応答を受付番号として読み取ろうとすると、満席で予約できなかった人に「JSON を読めない」と案内してしまいます。受付番号そのものが `"409"` という文字列の場合もあります。そこでクライアントは先にステータスを調べ、受付番号やエラーを返すときには種類が分かるタグを付けます。

次のテストを `booking.spec.ts` に保存し、`npx plgg-test .` で実行してください。`fetch` の送信先を同じプロセス内のハンドラーに差し替えるので、実際に `/bookings` のルートを通り、SQLite に予約を書き込むところまで試せます。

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

番号 `"409"` で最初に申し込むと、ステータスは 201、本文は JSON 文字列の `"409"` です。同じ番号でもう一度申し込むと、今度はステータスが 409 になり、本文には `Reference in use` と書かれています。満席の場合もステータスは 409 ですが、本文が `No seats left` なので、クライアントは二つを区別して表示できます。残席テーブルを削除してサーバーから読み取れなくすると 500 が返ります。クライアントが読む本文には、内部で発生した SQL エラーの詳細は含まれません。

URL のパスを存在しないものに変えた場合は、サーバーから 404 の応答が届きます。`:` のように URL を組み立てられない値を渡した場合は、リクエストを送る前に `NetworkError` が返ります。送信したあとにタイムアウトした場合には、クライアントが受付番号を読めていなくても、サーバーではすでに予約が確定しているかもしれません。再送を受け付ける API なら、前の予約を申請番号で照会する方法も用意します。
