# HTTP API の実装と応答の読み方

受付 API が申請を断ったときも、クライアントは HTTP の応答を受け取れます。一方、通信に失敗したときにはステータスも本文もありません。サーバーは何を HTTP に載せるか、クライアントは届いたものをどう読むか、それぞれの側で分岐の位置を決めます。

## 入力と保存の結果を HTTP に移す

この API は POST で申請を受け付け、成功時に 201 と申請番号を返します。入力不備は 400、満席と番号の重複は 409 というのがこの例の取り決めです。[application.ts](/concepts/validation/#application-ts)、[seats.ts](/storage/#seats-ts)、[sqlite.ts](/storage/#sqlite-ts) を同じディレクトリに置いてください。Node.js 23.9.0 と `plgg`、`plgg-http`、`plgg-server`、`plgg-sql`、`plgg-fetch`、試験用に `plgg-test` を使います。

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

`plgg-http` が持つ応答は、ステータス、ヘッダー、本文を持つ値です。`plgg-server` がメソッドとパスでハンドラーを選び、`toFetch` が標準の `Request` を受けて `Response` を返します。HTTP 固有の変換をこの場所に置けば、同じ予約関数をバッチから呼ぶときは `Full` のような理由をそのまま読めます。この例で保存するのは申請番号だけです。メモの保存を仕様に加えるなら SQL の列と書き込みを一緒に変更します。

## クライアントはステータスを読んでから本文を検証する

成功の本文は JSON の文字列で、エラーの本文はテキストです。どの応答にも成功用のデコーダーを適用すると、満席を「JSON を読めない」と誤って表示します。次の spec は `booking.spec.ts` に保存し、`npx plgg-test .` で実行できます。送信先を同じプロセスのハンドラーに差し替え、実際のルートと SQLite を通します。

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

400 の直後に A が成功しているので、壊れた JSON が最後の一席を消費していないことも確認できます。B に届くのは受信に成功した 409 の応答です。末尾を変えた URL にはルーターが 404 を返します。最後の URL はリクエストを作れないため、ハンドラーに届く前に `NetworkError` になります。タイムアウトなどで返事を受け取れなかった場合には、サーバーで書き込みが済んだかは分かりません。この性質から、再送に対応するなら、申請番号で前の結果を照会する仕組みが考えられます。
