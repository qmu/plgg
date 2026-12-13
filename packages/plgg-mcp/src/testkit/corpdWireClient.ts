import {
  type Result,
  err,
  isErr,
  ok,
  tryCatch,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  isJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";

const version = "2025-06-18";
const encoder = new TextEncoder();
const failure = "Invalid corpd MCP response";
type PeerResult = Result<JsonObject, string>;

const candidates = (
  type: string,
  body: string,
): Result<ReadonlyArray<string>, string> =>
  type === "application/json"
    ? ok([body])
    : type === "text/event-stream"
      ? ok(
          body
            .replaceAll("\r\n", "\n")
            .split("\n\n")
            .map((event) =>
              event
                .split("\n")
                .filter((line) =>
                  line.startsWith("data:"),
                )
                .map((line) =>
                  line.slice(5).replace(/^ /, ""),
                )
                .join("\n"),
            )
            .filter((event) => event !== ""),
        )
      : err(failure);

const parse = tryCatch((frame: string): unknown =>
  JSON.parse(frame),
);

const matchedReply = (
  frames: ReadonlyArray<string>,
  id: number,
): PeerResult => {
  // The Go client scans a finite body for exactly one matching reply.
  let matched: PeerResult = err(failure);
  for (const frame of frames) {
    const parsed = parse(frame);
    const object = isErr(parsed)
      ? parsed
      : asJsonObject(parsed.content);
    if (isErr(object)) return err(failure);
    if (!own(object.content, "id")) continue;
    const {
      jsonrpc,
      id: replyId,
      result,
    } = object.content;
    if (
      !isErr(matched) ||
      jsonrpc !== "2.0" ||
      replyId !== id ||
      own(object.content, "error") ||
      result === undefined ||
      !isJsonObject(result)
    )
      return err(failure);
    matched = ok(result);
  }
  return matched;
};

const boundedText = async (
  response: Response,
  limit: number,
): Promise<Result<string, string>> => {
  if (response.body === null) return ok("");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  const chunks: string[] = [];
  // Read at most the configured response allowance before inspecting frames.
  try {
    while (true) {
      const part = await reader.read();
      if (part.done)
        return ok(
          chunks.join("") + decoder.decode(),
        );
      length += part.value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return err(failure);
      }
      chunks.push(
        decoder.decode(part.value, {
          stream: true,
        }),
      );
    }
  } finally {
    reader.releaseLock();
  }
};

/** In-process port of corpd's business_mcp_http.go wire client. */
export const corpdWireClient = (
  send: (request: Request) => Promise<Response>,
  {
    endpoint = "https://example.test/mcp",
    headers: credentials = {},
    requestLimit = 65_536,
    responseLimit = 131_072,
    check = () => true,
  }: Readonly<{
    endpoint?: string;
    headers?: Readonly<Record<string, string>>;
    requestLimit?: number;
    responseLimit?: number;
    check?: () => boolean;
  }> = {},
) => {
  // corpd retains the optional session and consumes a sequence number even
  // for notifications. Calls are sequential in the mediated workflow.
  let sequence = 0;
  let session = "";
  const request = async (
    method: string,
    params: JsonObject,
    notification = false,
  ): Promise<PeerResult> => {
    if (!check()) return err(failure);
    sequence += 1;
    const id = sequence;
    const body = JSON.stringify({
      jsonrpc: "2.0",
      method,
      params,
      ...(notification ? {} : { id }),
    });
    if (
      encoder.encode(body).byteLength >
      requestLimit
    )
      return err(failure);
    const headers = new Headers(credentials);
    headers.set(
      "Content-Type",
      "application/json",
    );
    headers.set(
      "Accept",
      "application/json, text/event-stream",
    );
    headers.set("MCP-Protocol-Version", version);
    if (session !== "")
      headers.set("Mcp-Session-Id", session);
    const exchange = await tryCatch(
      async (): Promise<PeerResult> => {
        const response = await send(
          new Request(endpoint, {
            method: "POST",
            headers,
            body,
          }),
        );
        if (!response.ok) {
          await response.body?.cancel();
          return err(failure);
        }
        if (method === "initialize") {
          const issued =
            response.headers.get(
              "Mcp-Session-Id",
            ) ?? "";
          if (
            encoder.encode(issued).byteLength >
              256 ||
            /[\r\n\x00]/.test(issued)
          ) {
            await response.body?.cancel();
            return err(failure);
          }
          session = issued;
        }
        const text = await boundedText(
          response,
          method === "tools/call"
            ? responseLimit
            : 131_072,
        );
        if (isErr(text)) return text;
        if (notification) return ok({});
        const media =
          response.headers
            .get("content-type")
            ?.split(";")[0]
            ?.trim() ?? "";
        const frames = candidates(
          media,
          text.content,
        );
        return isErr(frames)
          ? frames
          : matchedReply(frames.content, id);
      },
    )(undefined);
    return isErr(exchange)
      ? err(failure)
      : exchange.content;
  };

  const initialize =
    async (): Promise<PeerResult> => {
      const result = await request("initialize", {
        protocolVersion: version,
        capabilities: {},
        clientInfo: {
          name: "corpd",
          version: "1",
        },
      });
      if (isErr(result)) return result;
      const { capabilities, protocolVersion } =
        result.content;
      return protocolVersion === version &&
        capabilities !== undefined &&
        isJsonObject(capabilities) &&
        own(capabilities, "tools")
        ? request(
            "notifications/initialized",
            {},
            true,
          )
        : err(failure);
    };

  const verifyTool = async (
    name: string,
    readOnly: boolean,
  ): Promise<PeerResult> => {
    const result = await request(
      "tools/list",
      {},
    );
    if (isErr(result)) return result;
    const { tools, nextCursor } = result.content;
    if (
      (nextCursor !== undefined &&
        nextCursor !== "") ||
      !Array.isArray(tools) ||
      tools.length > 256
    )
      return err(failure);
    const selected = tools
      .map(asJsonObject)
      .filter(
        (tool) =>
          !isErr(tool) &&
          tool.content.name === name,
      );
    const tool = selected[0];
    if (
      selected.length !== 1 ||
      tool === undefined ||
      isErr(tool) ||
      !own(tool.content, "inputSchema")
    )
      return err(failure);
    const { annotations } = tool.content;
    return readOnly &&
      (annotations === undefined ||
        !isJsonObject(annotations) ||
        annotations.readOnlyHint !== true)
      ? err(failure)
      : result;
  };

  return {
    initialize,
    verifyTool,
    call: (name: string, args: JsonObject) =>
      request("tools/call", {
        name,
        arguments: args,
      }),
  };
};
