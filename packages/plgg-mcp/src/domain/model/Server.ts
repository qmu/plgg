import {
  type Defect,
  type InvalidError,
  type Option,
  type Result,
  err,
  getOr,
  isErr,
  mapResult,
  none,
  ok,
  pipe,
  some,
  tryCatch,
} from "plgg";
import {
  type JsonObject,
  type JsonValue,
  invalidWire,
  asJsonObject,
} from "plgg-mcp/domain/model/Json";
import {
  type ContentBlock,
  type ResourceContents,
  asCallToolResult,
  asResourceContents,
} from "plgg-mcp/domain/model/Content";
import {
  type ProtocolVersion,
  MODERN_VERSION,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { type RequestMeta } from "plgg-mcp/domain/model/Meta";
import {
  type CachePolicy,
  defaultCachePolicy,
} from "plgg-mcp/domain/model/CachePolicy";
import { type Extensions } from "plgg-mcp/domain/model/Capabilities";
import {
  type RpcWireError,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  INTERNAL_ERROR,
  INVALID_PARAMS,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type HeaderParameter,
  compileHeaderParameters,
} from "plgg-mcp/domain/usecase/headerParameters";
import {
  type Resource,
  type ServerInfo,
  type Tool,
} from "plgg-mcp/Mcp/model/Tool";

export type CallContext = Readonly<{
  version: ProtocolVersion;
  meta: Option<RequestMeta>;
  principal: Option<string>;
  signal: AbortSignal;
}>;

export type ToolDescriptor = JsonObject &
  Readonly<{
    name: string;
    inputSchema: JsonObject;
    description?: string;
    outputSchema?: JsonObject;
    annotations?: JsonObject;
    _meta?: JsonObject;
  }>;

export type ResourceDescriptor = JsonObject &
  Readonly<{
    uri: string;
    name: string;
    mimeType?: string;
    description?: string;
    _meta?: JsonObject;
  }>;

export type ToolOutput = JsonObject &
  Readonly<{
    content: ReadonlyArray<ContentBlock>;
    isError?: boolean;
    structuredContent?: JsonValue;
    _meta?: JsonObject;
  }>;

export type HandlerResult = Result<
  JsonObject,
  RpcWireError
>;
type AsyncHandlerResult = Promise<HandlerResult>;

export type RegisteredTool<
  E = AsyncHandlerResult,
> = Readonly<{
  name: string;
  descriptor: JsonObject;
  headerParameters: Result<
    ReadonlyArray<HeaderParameter>,
    InvalidError
  >;
  call: (
    args: JsonObject,
    context: CallContext,
  ) => E;
}>;

export type RegisteredResource<
  E = AsyncHandlerResult,
> = Readonly<{
  uri: string;
  descriptor: ResourceDescriptor;
  read: (context: CallContext) => E;
}>;

export type ServerTarget = Readonly<
  | { kind: "tool"; name: string }
  | { kind: "resource"; uri: string }
>;

type Authorize = (
  context: CallContext,
  target: ServerTarget,
) => boolean;

export type McpServer<E = AsyncHandlerResult> =
  Readonly<{
    info: ServerInfo;
    tools: ReadonlyArray<RegisteredTool<E>>;
    resources: ReadonlyArray<
      RegisteredResource<E>
    >;
    instructions: Option<string>;
    cache: CachePolicy;
    extensions: Extensions;
    authorize: Authorize;
  }>;

export const defineServer = <
  E = AsyncHandlerResult,
>(
  info: ServerInfo,
): McpServer<E> => ({
  info,
  tools: [],
  resources: [],
  instructions: none(),
  cache: defaultCachePolicy,
  extensions: {},
  authorize: () => true,
});

export const withTool =
  <E>(tool: RegisteredTool<E>) =>
  (server: McpServer<E>): McpServer<E> => ({
    ...server,
    tools: [
      ...server.tools.filter(
        (entry) => entry.name !== tool.name,
      ),
      tool,
    ],
  });

export const withResource =
  <E>(resource: RegisteredResource<E>) =>
  (server: McpServer<E>): McpServer<E> => ({
    ...server,
    resources: [
      ...server.resources.filter(
        (entry) => entry.uri !== resource.uri,
      ),
      resource,
    ],
  });

export const withInstructions =
  (instructions: string) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    instructions: some(instructions),
  });

export const withDefaultCache =
  (cache: CachePolicy) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    cache,
  });

export const withExtensions =
  (extensions: Extensions) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    extensions,
  });

export const withAuthorization =
  (authorize: Authorize) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    authorize,
  });

export const internalError = (): RpcWireError =>
  wireError(INTERNAL_ERROR, "Internal error");

const safelyRun = async <A, B>(
  run: (value: A) => Promise<Result<B, Defect>>,
  input: A,
  encode: (value: B) => HandlerResult,
): AsyncHandlerResult => {
  const outcome = await tryCatch(
    async (value: A) => {
      const result = await run(value);
      return isErr(result)
        ? err(internalError())
        : encode(result.content);
    },
  )(input);
  return isErr(outcome)
    ? err(internalError())
    : outcome.content;
};

export const encodeToolResult = (
  raw: unknown,
): HandlerResult =>
  pipe(
    asJsonObject(raw),
    (object): HandlerResult =>
      isErr(object) ||
      isErr(
        asCallToolResult(MODERN_VERSION)(
          object.content,
        ),
      )
        ? err(internalError())
        : ok(object.content),
  );

export const defineTool = <A>(
  spec: Readonly<{
    descriptor: ToolDescriptor;
    decode: (
      raw: unknown,
    ) => Result<A, InvalidError>;
    run: (
      args: A,
      context: CallContext,
    ) => Promise<Result<ToolOutput, Defect>>;
  }>,
): Result<RegisteredTool, InvalidError> =>
  spec.descriptor.name.length === 0 ||
  spec.descriptor.inputSchema.type !== "object"
    ? err(
        invalidWire(
          "A tool requires a name and an object input schema",
        ),
      )
    : pipe(
        compileHeaderParameters(
          spec.descriptor.inputSchema,
        ),
        mapResult(
          (parameters): RegisteredTool => ({
            name: spec.descriptor.name,
            descriptor: spec.descriptor,
            headerParameters: ok(parameters),
            call: (args, context) => {
              const input = spec.decode(args);
              return isErr(input)
                ? Promise.resolve(
                    err(
                      wireError(
                        INVALID_PARAMS,
                        input.content.content
                          .message,
                      ),
                    ),
                  )
                : safelyRun(
                    (value: A) =>
                      spec.run(value, context),
                    input.content,
                    encodeToolResult,
                  );
            },
          }),
        ),
      );

export const defineResource = (
  descriptor: ResourceDescriptor,
  read: (
    context: CallContext,
  ) => Promise<Result<ResourceContents, Defect>>,
): RegisteredResource => ({
  uri: descriptor.uri,
  descriptor,
  read: (context) =>
    safelyRun(read, context, (raw) => {
      const body = asResourceContents(raw);
      return isErr(body)
        ? err(internalError())
        : ok({ contents: [body.content] });
    }),
});

export const registerLegacyTool = (
  tool: Tool,
): RegisteredTool => ({
  name: tool.name,
  descriptor: getOr<JsonObject>({
    name: tool.name,
  })(
    pipe(
      asJsonObject({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        ...(tool.meta === undefined
          ? {}
          : { _meta: tool.meta }),
        ...(tool.outputSchema === undefined
          ? {}
          : { outputSchema: tool.outputSchema }),
        ...(tool.annotations === undefined
          ? {}
          : { annotations: tool.annotations }),
      }),
      (result) =>
        isErr(result)
          ? none()
          : some(result.content),
    ),
  ),
  headerParameters: compileHeaderParameters(
    tool.inputSchema,
  ),
  call: (args) =>
    safelyRun(tool.call, args, encodeToolResult),
});

export const registerLegacyResource = ({
  read,
  ...descriptor
}: Resource): RegisteredResource =>
  defineResource(descriptor, () =>
    read().then(
      mapResult((text) => ({
        uri: descriptor.uri,
        mimeType: descriptor.mimeType,
        text,
      })),
    ),
  );
