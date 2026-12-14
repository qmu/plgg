import {
  type Defect,
  type InvalidError,
  type Option,
  type Result,
  chainResult,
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
  decodeArray,
  own,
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
import {
  type RequestMeta,
  type TraceContext,
} from "plgg-mcp/domain/model/Meta";
import {
  type GetPromptResult,
  type PromptArguments,
  type PromptDescriptor,
  type ResourceTemplateDescriptor,
  asGetPromptResult,
  asPromptDescriptor,
  asResourceTemplateDescriptor,
} from "plgg-mcp/domain/model/Catalog";
import {
  type UriTemplateVariables,
  compileUriTemplate,
} from "plgg-mcp/domain/usecase/uriTemplate";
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

import {
  isInputRequired,
  type InputRequired,
  type ResumedInput,
  type StateSealer,
} from "plgg-mcp/domain/model/Mrtr";
import {
  type ReportProgress,
  type ReportLog,
  type RequestNotifications,
  type Subscriptions,
} from "plgg-mcp/domain/model/ServerStreams";

import {
  type BundledSkill,
  SKILLS_EXTENSION,
} from "plgg-mcp/domain/model/Skill";

export type CallContext = Readonly<{
  version: ProtocolVersion;
  meta: Option<RequestMeta>;
  trace: TraceContext;
  principal: Option<string>;
  signal: AbortSignal;
  resumed: Option<ResumedInput>;
  reportProgress: ReportProgress;
  log: ReportLog;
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
export type AsyncHandlerResult = Promise<
  HandlerResult | InputRequired
>;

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

export type RegisteredPrompt<
  E = AsyncHandlerResult,
> = Readonly<{
  descriptor: PromptDescriptor;
  get: (
    args: PromptArguments,
    context: CallContext,
  ) => E;
}>;

export type RegisteredResourceTemplate<
  E = AsyncHandlerResult,
> = Readonly<{
  descriptor: ResourceTemplateDescriptor;
  matchUri: (
    uri: string,
  ) => Option<UriTemplateVariables>;
  read: (
    variables: UriTemplateVariables,
    uri: string,
    context: CallContext,
  ) => E;
}>;

export type ServerTarget = Readonly<
  | { kind: "tool"; name: string }
  | { kind: "resource"; uri: string }
  | { kind: "prompt"; name: string }
  | {
      kind: "resourceTemplate";
      uriTemplate: string;
    }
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
    skills: Option<ReadonlyArray<BundledSkill>>;
    prompts: ReadonlyArray<RegisteredPrompt<E>>;
    resourceTemplates: ReadonlyArray<
      RegisteredResourceTemplate<E>
    >;
    instructions: Option<string>;
    cache: CachePolicy;
    extensions: Extensions;
    authorize: Authorize;
    stateSealer?: StateSealer;
    requestNotifications?: RequestNotifications;
    subscriptions?: Subscriptions;
  }>;

export const defineServer = <
  E = AsyncHandlerResult,
>(
  info: ServerInfo,
): McpServer<E> => ({
  info,
  tools: [],
  resources: [],
  skills: none(),
  prompts: [],
  resourceTemplates: [],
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

export const withSkills =
  (skills: ReadonlyArray<BundledSkill>) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    skills: some(skills),
    extensions: {
      ...server.extensions,
      [SKILLS_EXTENSION]: {},
    },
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

export const withPrompt =
  <E>(prompt: RegisteredPrompt<E>) =>
  (server: McpServer<E>): McpServer<E> => ({
    ...server,
    prompts: [
      ...server.prompts.filter(
        ({ descriptor }) =>
          descriptor.name !==
          prompt.descriptor.name,
      ),
      prompt,
    ],
  });

export const withResourceTemplate =
  <E>(template: RegisteredResourceTemplate<E>) =>
  (server: McpServer<E>): McpServer<E> => ({
    ...server,
    resourceTemplates: [
      ...server.resourceTemplates.filter(
        ({ descriptor }) =>
          descriptor.uriTemplate !==
          template.descriptor.uriTemplate,
      ),
      template,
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

export const withStateSealer =
  (stateSealer: StateSealer) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    stateSealer,
  });

export const withRequestNotifications =
  (requestNotifications: RequestNotifications) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    requestNotifications,
  });

export const withSubscriptions =
  (subscriptions: Subscriptions) =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    subscriptions,
  });

export const internalError = (): RpcWireError =>
  wireError(INTERNAL_ERROR, "Internal error");

const safelyRun = async <A, B, E>(
  run: (
    value: A,
  ) => Promise<Result<B | InputRequired, E>>,
  input: A,
  encode: (value: B) => HandlerResult,
  onError: (
    error: E,
  ) => RpcWireError = internalError,
): AsyncHandlerResult => {
  const outcome = await tryCatch(
    async (value: A) => {
      const result = await run(value);
      return isErr(result)
        ? err(onError(result.content))
        : isInputRequired(result.content)
          ? result.content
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
    ) => Promise<
      Result<ToolOutput | InputRequired, Defect>
    >;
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
  ) => Promise<
    Result<
      ResourceContents | InputRequired,
      Defect
    >
  >,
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

export const definePrompt = (
  descriptor: PromptDescriptor,
  get: (
    args: PromptArguments,
    context: CallContext,
  ) => Promise<
    Result<
      GetPromptResult | InputRequired,
      Defect
    >
  >,
): Result<RegisteredPrompt, InvalidError> =>
  chainResult(
    (
      prompt: PromptDescriptor,
    ): Result<RegisteredPrompt, InvalidError> => {
      const args = prompt.arguments ?? [];
      const names = args.map(({ name }) => name);
      return prompt.name === "" ||
        names.includes("") ||
        new Set(names).size !== names.length
        ? err(
            invalidWire(
              "Invalid prompt or argument name",
            ),
          )
        : ok({
            descriptor: prompt,
            get: (input, context) =>
              args.some(
                ({ name, required }) =>
                  required && !own(input, name),
              )
                ? Promise.resolve(
                    err(
                      wireError(
                        INVALID_PARAMS,
                        "Missing required prompt argument",
                      ),
                    ),
                  )
                : safelyRun(
                    (value: PromptArguments) =>
                      get(value, context),
                    input,
                    (value) => {
                      const result =
                        asGetPromptResult(value);
                      return isErr(result)
                        ? err(internalError())
                        : ok(result.content);
                    },
                  ),
          });
    },
  )(asPromptDescriptor(descriptor));

export const defineResourceTemplate = (
  descriptor: ResourceTemplateDescriptor,
  read: (
    variables: UriTemplateVariables,
    uri: string,
    context: CallContext,
  ) => Promise<
    Result<
      | ReadonlyArray<ResourceContents>
      | InputRequired,
      Defect | RpcWireError
    >
  >,
): Result<
  RegisteredResourceTemplate,
  InvalidError
> =>
  chainResult(
    (template: ResourceTemplateDescriptor) =>
      pipe(
        compileUriTemplate(template.uriTemplate),
        mapResult(
          (
            matchUri,
          ): RegisteredResourceTemplate => ({
            descriptor: template,
            matchUri,
            read: (variables, uri, context) =>
              safelyRun(
                (values: UriTemplateVariables) =>
                  read(values, uri, context),
                variables,
                (value) => {
                  const contents = decodeArray(
                    asResourceContents,
                  )(value);
                  return isErr(contents)
                    ? err(internalError())
                    : ok({
                        contents:
                          contents.content,
                      });
                },
                (failure) =>
                  "code" in failure
                    ? failure
                    : internalError(),
              ),
          }),
        ),
      ),
  )(asResourceTemplateDescriptor(descriptor));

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
        ...(descriptor._meta === undefined
          ? {}
          : { _meta: descriptor._meta }),
      })),
    ),
  );
