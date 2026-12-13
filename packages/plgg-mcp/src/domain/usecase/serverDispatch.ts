import {
  type Box,
  type Option,
  type Result,
  box,
  err,
  fromNullable,
  isErr,
  isSome,
  mapResult,
  match,
  none,
  ok,
  pattern,
  some,
  tryCatch,
} from "plgg";
import { METHOD_NOT_FOUND } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type JsonObject,
  isJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  type RequestMeta,
  SERVER_INFO_META,
} from "plgg-mcp/domain/model/Meta";
import {
  type ProtocolVersion,
  MODERN_VERSION,
  SUPPORTED_VERSIONS,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  resourceNotFound,
  toolNotFound,
} from "plgg-mcp/domain/model/McpError";
import {
  type RpcCall,
  type RpcSuccess,
  type RpcFailure,
  type RpcWireError,
  rpcSuccess,
  rpcFailure,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type CallContext,
  type HandlerResult,
  type McpServer,
  type RegisteredTool,
  type ServerTarget,
  internalError,
} from "plgg-mcp/domain/model/Server";
import {
  type MirrorHeaders,
  verifyHeaderMirror,
} from "plgg-mcp/domain/usecase/headerMirror";
import {
  invalidParams,
  modernMeta,
  requestParams,
} from "plgg-mcp/domain/usecase/serverRequest";

type HeaderInput =
  | MirrorHeaders
  | Iterable<readonly [string, string]>;
export type PlanningOptions = Readonly<{
  principal: Option<string>;
  signal: AbortSignal;
  headers?: HeaderInput;
  compat?: boolean;
  legacyUnknownTool?: boolean;
}>;

type Immediate = Box<"Immediate", JsonObject>;
type Invocation<E> = Box<"Invocation", () => E>;
export type ExecutionPlan<E> = Result<
  Immediate | Invocation<E>,
  RpcWireError
>;
type Reply = RpcSuccess | RpcFailure;

const immediate = (
  value: JsonObject,
): Result<Immediate, never> =>
  ok(box("Immediate")(value));
const invocation = <E>(
  run: () => E,
): Result<Invocation<E>, never> =>
  ok(box("Invocation")(run));
const immediate$ = () => pattern("Immediate")();
const invocation$ = () => pattern("Invocation")();

const capabilities = <E>(
  server: McpServer<E>,
): JsonObject => ({
  tools: {},
  ...(server.resources.length > 0
    ? { resources: {} }
    : {}),
  ...(Object.keys(server.extensions).length > 0
    ? { extensions: server.extensions }
    : {}),
});

const instructions = <E>(
  server: McpServer<E>,
): JsonObject =>
  isSome(server.instructions)
    ? {
        instructions: server.instructions.content,
      }
    : {};

const compareNames = (
  a: string,
  b: string,
): number => (a < b ? -1 : a > b ? 1 : 0);

const allowed = <E>(
  server: McpServer<E>,
  context: CallContext,
  target: ServerTarget,
): boolean => {
  const decision = tryCatch(() =>
    server.authorize(context, target),
  )(undefined);
  return !isErr(decision) && decision.content;
};

const toolDescriptor = <E>(
  version: ProtocolVersion,
  tool: RegisteredTool<E>,
): JsonObject =>
  version === MODERN_VERSION ||
  isErr(tool.headerParameters)
    ? tool.descriptor
    : tool.headerParameters.content.reduce(
        (descriptor, parameter) => ({
          ...descriptor,
          inputSchema: omitMirror(parameter.path)(
            descriptor.inputSchema,
          ),
        }),
        tool.descriptor,
      );

const omitMirror =
  (path: ReadonlyArray<string>) =>
  (
    schema: JsonObject[string] | undefined,
  ): JsonObject => {
    if (
      schema === undefined ||
      !isJsonObject(schema)
    )
      return {};
    // Each compiled path follows literal properties down the schema.
    const [key, ...tail] = path;
    if (key === undefined) {
      const {
        "x-mcp-header": _annotation,
        ...rest
      } = schema;
      return rest;
    }
    const { properties } = schema;
    return properties !== undefined &&
      isJsonObject(properties)
      ? {
          ...schema,
          properties: {
            ...properties,
            [key]: omitMirror(tail)(
              properties[key],
            ),
          },
        }
      : schema;
  };

const planTool = <E>(
  server: McpServer<E>,
  context: CallContext,
  request: RpcCall,
  options: PlanningOptions,
): ExecutionPlan<E> => {
  const { name, arguments: args = {} } =
    requestParams(request);
  if (
    typeof name !== "string" ||
    !isJsonObject(args)
  )
    return err(
      invalidParams(
        "tools/call requires a name and object arguments",
      ),
    );
  const tool = fromNullable(
    server.tools.find(
      (entry) => entry.name === name,
    ),
  );
  if (
    !isSome(tool) ||
    !allowed(server, context, {
      kind: "tool",
      name,
    })
  )
    return err(
      options.legacyUnknownTool &&
        context.version !== MODERN_VERSION
        ? wireError(
            METHOD_NOT_FOUND,
            "Unknown tool",
          )
        : toolNotFound(),
    );
  if (
    context.version === MODERN_VERSION &&
    options.headers !== undefined
  ) {
    const parameters =
      tool.content.headerParameters;
    if (isErr(parameters))
      return err(internalError());
    const verified = verifyHeaderMirror(
      options.headers,
      request,
      {
        era: "modern",
        parameters: parameters.content,
      },
    );
    if (isErr(verified)) return verified;
  }
  return invocation(() =>
    tool.content.call(args, context),
  );
};

const planResource = <E>(
  server: McpServer<E>,
  context: CallContext,
  params: JsonObject,
): ExecutionPlan<E> => {
  const { uri } = params;
  if (typeof uri !== "string")
    return err(
      invalidParams(
        "resources/read requires a URI",
      ),
    );
  const resource = fromNullable(
    server.resources.find(
      (entry) => entry.uri === uri,
    ),
  );
  return isSome(resource) &&
    allowed(server, context, {
      kind: "resource",
      uri,
    })
    ? invocation(() =>
        resource.content.read(context),
      )
    : err(resourceNotFound(context.version));
};

const validCursor = (
  params: JsonObject,
): boolean =>
  !own(params, "cursor") ||
  typeof params.cursor === "string";

const planMethod = <E>(
  server: McpServer<E>,
  context: CallContext,
  request: RpcCall,
  options: PlanningOptions,
): ExecutionPlan<E> => {
  const { method } = request.content;
  const { version } = context;
  const params = requestParams(request);
  switch (method) {
    case "initialize":
      if (version !== MODERN_VERSION)
        return immediate({
          protocolVersion: version,
          serverInfo: server.info,
          capabilities: capabilities(server),
          ...instructions(server),
        });
      break;
    case "ping":
      if (version !== MODERN_VERSION)
        return immediate({});
      break;
    case "server/discover":
      if (version === MODERN_VERSION)
        return immediate({
          supportedVersions: SUPPORTED_VERSIONS,
          capabilities: capabilities(server),
          ...instructions(server),
        });
      break;
    case "tools/list":
      return validCursor(params)
        ? immediate({
            tools: server.tools
              .filter(({ name }) =>
                allowed(server, context, {
                  kind: "tool",
                  name,
                }),
              )
              .map((tool) =>
                toolDescriptor(version, tool),
              )
              .sort((a, b) =>
                compareNames(
                  String(a.name),
                  String(b.name),
                ),
              ),
          })
        : err(
            invalidParams("Invalid tools cursor"),
          );
    case "tools/call":
      return planTool(
        server,
        context,
        request,
        options,
      );
    case "resources/list":
      if (server.resources.length > 0)
        return validCursor(params)
          ? immediate({
              resources: server.resources
                .filter(({ uri }) =>
                  allowed(server, context, {
                    kind: "resource",
                    uri,
                  }),
                )
                .map(
                  ({ descriptor }) => descriptor,
                ),
            })
          : err(
              invalidParams(
                "Invalid resources cursor",
              ),
            );
      break;
    case "resources/read":
      if (server.resources.length > 0)
        return planResource(
          server,
          context,
          params,
        );
      break;
    case "resources/templates/list":
      if (server.resources.length > 0)
        return validCursor(params)
          ? immediate({ resourceTemplates: [] })
          : err(
              invalidParams(
                "Invalid resource templates cursor",
              ),
            );
      break;
  }
  return err(
    wireError(
      METHOD_NOT_FOUND,
      "Method not found",
    ),
  );
};

export const planRequest = <E>(
  server: McpServer<E>,
  version: ProtocolVersion,
  request: RpcCall,
  options: PlanningOptions,
): ExecutionPlan<E> => {
  const meta =
    version === MODERN_VERSION
      ? mapResult((value: RequestMeta) =>
          some(value),
        )(
          modernMeta(
            request,
            options.compat === true,
          ),
        )
      : ok(none());
  return isErr(meta)
    ? err(
        invalidParams(
          "Missing or invalid request metadata",
        ),
      )
    : planMethod(
        server,
        {
          version,
          meta: meta.content,
          principal: options.principal,
          signal: options.signal,
        },
        request,
        options,
      );
};

const cacheableMethods = new Set([
  "server/discover",
  "tools/list",
  "resources/list",
  "resources/templates/list",
  "resources/read",
]);

const legacyResult = (
  method: string,
  result: JsonObject,
): JsonObject => {
  const { structuredContent, ...rest } = result;
  return method === "tools/call" &&
    structuredContent !== undefined &&
    !isJsonObject(structuredContent) &&
    Array.isArray(rest.content)
    ? {
        ...rest,
        content: [
          ...rest.content,
          {
            type: "text",
            text: JSON.stringify(
              structuredContent,
            ),
          },
        ],
      }
    : result;
};

export const finishRequest = <E>(
  server: McpServer<E>,
  version: ProtocolVersion,
  { content: { method, id } }: RpcCall,
  result: HandlerResult,
): Reply =>
  isErr(result)
    ? rpcFailure(some(id), result.content)
    : rpcSuccess(
        id,
        version === MODERN_VERSION
          ? {
              ...result.content,
              resultType: "complete",
              ...(cacheableMethods.has(method)
                ? server.cache
                : {}),
              _meta: {
                ...metadata(result.content),
                [SERVER_INFO_META]: server.info,
              },
            }
          : legacyResult(method, result.content),
      );

const metadata = (
  result: JsonObject,
): JsonObject =>
  result._meta !== undefined &&
  isJsonObject(result._meta)
    ? result._meta
    : {};

export const executeRequest = <E, R>(
  plan: ExecutionPlan<E>,
  resolve: (result: HandlerResult) => R,
  invoke: (run: () => E) => R,
): R =>
  isErr(plan)
    ? resolve(plan)
    : match(plan.content)(
        [
          immediate$(),
          ({ content }: Immediate): R =>
            resolve(ok(content)),
        ],
        [
          invocation$(),
          ({ content }: Invocation<E>): R =>
            invoke(content),
        ],
      );

export const executeAsync = (
  server: McpServer,
  version: ProtocolVersion,
  request: RpcCall,
  plan: ExecutionPlan<Promise<HandlerResult>>,
): Promise<Reply> => {
  const finish = (result: HandlerResult) =>
    finishRequest(
      server,
      version,
      request,
      result,
    );
  return executeRequest(
    plan,
    (result) => Promise.resolve(finish(result)),
    (run) =>
      tryCatch(async () => run())(undefined).then(
        (outcome) =>
          finish(
            isErr(outcome)
              ? err(internalError())
              : outcome.content,
          ),
      ),
  );
};
