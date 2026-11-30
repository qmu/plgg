import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { guardDevRequests } from "plggpress/framework/DevServer/usecase/guardDevRequests";

test("dev authoring admits local clients and the configured HTTPS proxy before dispatch", async () => {
  let dispatched = 0;
  const handler = guardDevRequests(
    ["preview.test"],
    async () => {
      dispatched++;
      return new Response("", { status: 200 });
    },
  );
  const post = async (
    host: string,
    headers: Record<string, string>,
  ) =>
    (
      await handler(
        new Request("http://" + host + "/edit", {
          method: "POST",
          headers: {
            "content-type":
              "application/json; charset=utf-8",
            ...headers,
          },
        }),
      )
    ).status;
  return all([
    check(
      await post("localhost:5173", {}),
      toBe(200),
    ),
    check(
      await post("preview.test", {
        origin: "https://preview.test",
      }),
      toBe(200),
    ),
    check(
      await post("unknown.test", {}),
      toBe(403),
    ),
    check(
      await post("localhost", { origin: "null" }),
      toBe(403),
    ),
    check(
      await post("localhost", {
        origin: "http://localhost:8000",
      }),
      toBe(403),
    ),
    check(
      await post("localhost", {
        "sec-fetch-site": "cross-site",
      }),
      toBe(403),
    ),
    check(
      await post("localhost", {
        "content-type": "text/plain",
      }),
      toBe(415),
    ),
    check(dispatched, toBe(2)),
  ]);
});
