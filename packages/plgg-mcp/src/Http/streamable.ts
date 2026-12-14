import { type BundledSkill } from "plgg-mcp/domain/model/Skill";
import {
  type Result,
  err,
  isErr,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  asJsonValue,
} from "plgg-mcp/domain/model/Json";
import {
  type HandlerResult,
  type McpServer,
  defineServer,
  withSkills,
  internalError,
} from "plgg-mcp/domain/model/Server";
import { type ServerInfo } from "plgg-mcp/Mcp/model/Tool";
import {
  INVALID_REQUEST,
  INTERNAL_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type RpcSuccess,
  type RpcFailure,
  rpcFailure,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type ProtocolVersion,
  rpcWireEra,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { decodeFrame } from "plgg-mcp/domain/usecase/parseFrame";
import { encodeFrame } from "plgg-mcp/domain/usecase/serializeFrame";
import {
  invalidParams,
  toServerMessage,
} from "plgg-mcp/domain/usecase/serverRequest";
import {
  executeRequest,
  finishRequest,
  planRequest,
} from "plgg-mcp/domain/usecase/serverDispatch";
import {
  httpStatus,
  prepareHttpMessage,
} from "plgg-mcp/domain/usecase/serverHttp";
import { compileHeaderParameters } from "plgg-mcp/domain/usecase/headerParameters";

import { type CachePolicy } from "plgg-mcp/domain/model/CachePolicy";

export type DispatchHttpOptions = Readonly<{
  skills?: ReadonlyArray<BundledSkill>;
  cache?: CachePolicy;
}>;

type HttpReply = {
  status: number;
  body?: unknown;
};

const response = (
  version: ProtocolVersion,
  reply: RpcSuccess | RpcFailure,
  status: number,
): HttpReply => {
  const body = encodeFrame(
    reply,
    rpcWireEra(version),
  );
  return isErr(body)
    ? { status: 500 }
    : { status, body: body.content };
};

const invokeSync = (
  invoke: () => Result<unknown, string>,
  traceId: string,
): HandlerResult => {
  const outcome = tryCatch(invoke)(undefined);
  if (isErr(outcome))
    return err(
      wireError(
        INTERNAL_ERROR,
        "Internal error",
        some({ traceId }),
      ),
    );
  const result = outcome.content;
  if (isErr(result))
    return err(invalidParams(result.content));
  const value = asJsonValue(result.content);
  return isErr(value)
    ? err(internalError())
    : ok({
        content: [
          {
            type: "text",
            text: JSON.stringify(value.content),
          },
        ],
        structuredContent: value.content,
        isError: false,
      });
};

/** Finite synchronous tools adapter for existing hosts. */
export const dispatchHttp = (
  headers: Readonly<Record<string, string>>,
  frame: unknown,
  tools: readonly { name: string }[],
  invoke: (
    name: string,
    args: unknown,
  ) => Result<unknown, string>,
  traceId: string,
  serverInfo: ServerInfo = {
    name: "plgg-mcp",
    version: "1",
  },
  options: DispatchHttpOptions = {},
): HttpReply => {
  const entries = Object.entries(headers);
  const incoming = prepareHttpMessage(
    entries,
    toServerMessage(decodeFrame(frame)),
    true,
  );
  if (isErr(incoming)) {
    const { version, reply, status } =
      incoming.content;
    return response(version, reply, status);
  }
  const { version, message } = incoming.content;
  if (message.__tag === "RpcNotification")
    return message.content.method.startsWith(
      "notifications/",
    )
      ? { status: 202 }
      : response(
          version,
          rpcFailure(
            none(),
            wireError(
              INVALID_REQUEST,
              "Request ID required",
            ),
          ),
          400,
        );
  const base: McpServer<HandlerResult> = {
    ...defineServer<HandlerResult>(serverInfo),
    ...(options.cache === undefined
      ? {}
      : { cache: options.cache }),
    tools: tools.map((tool) => {
      const descriptor = asJsonObject(tool);
      const info: JsonObject = isErr(descriptor)
        ? { name: tool.name }
        : descriptor.content;
      return {
        name: tool.name,
        descriptor: info,
        headerParameters: compileHeaderParameters(
          info.inputSchema === undefined
            ? {}
            : info.inputSchema,
        ),
        call: (args) =>
          invokeSync(
            () => invoke(tool.name, args),
            traceId,
          ),
      };
    }),
  };
  const server =
    options.skills === undefined
      ? base
      : withSkills(options.skills)(base);
  const plan = planRequest(
    server,
    version,
    message,
    {
      headers: entries,
      compat: true,
      principal: none(),
      signal: new AbortController().signal,
    },
  );
  const finish = (
    result: HandlerResult,
  ): HttpReply =>
    response(
      version,
      finishRequest(
        server,
        version,
        message,
        result,
      ),
      isErr(result)
        ? httpStatus(result.content.code)
        : 200,
    );
  return executeRequest(
    plan,
    finish,
    ({ run, context }) => finish(run(context)),
  );
};
