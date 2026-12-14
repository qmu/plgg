import {
  type Box,
  type Option,
  type Result,
  box,
  err,
  fromNullable,
  getOr,
  isErr,
  isSome,
  mapOption,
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
  asJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  type RequestMeta,
  SERVER_INFO_META,
  readTraceContext,
} from "plgg-mcp/domain/model/Meta";
import {
  type BundledSkill,
  skillDescriptorOf,
  skillResourcesOf,
} from "plgg-mcp/domain/model/Skill";
import { asPromptArguments } from "plgg-mcp/domain/model/Catalog";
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
  type AsyncHandlerResult,
  type CallContext,
  type HandlerResult,
  type McpServer,
  type RegisteredTool,
  type RegisteredResourceTemplate,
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
  versionParams,
} from "plgg-mcp/domain/usecase/serverRequest";
import { type UriTemplateVariables } from "plgg-mcp/domain/usecase/uriTemplate";

import {
  type InputRequired,
  type ResumedInput,
  inputRequired$,
} from "plgg-mcp/domain/model/Mrtr";
import { type NotificationSink } from "plgg-mcp/domain/model/ServerStreams";
import {
  acceptContinuation,
  asContinuationState,
  canContinue,
  checkInputCapabilities,
  invalidContinuation,
} from "plgg-mcp/domain/usecase/serverInput";
import {
  asSubscriptionFilter,
  listen,
  requestNotifications,
} from "plgg-mcp/domain/usecase/serverStreams";

type HeaderInput =
  | MirrorHeaders
  | Iterable<readonly [string, string]>;
export type PlanningOptions = Readonly<{
  principal: Option<string>;
  signal: AbortSignal;
  headers?: HeaderInput;
  compat?: boolean;
  legacyUnknownTool?: boolean;
  notify?: NotificationSink;
}>;

type Immediate = Box<"Immediate", JsonObject>;
type Operation<E> = Readonly<{
  context: CallContext;
  target: string;
  args: JsonObject;
  run: (context: CallContext) => E;
  start: () => void;
  close: () => void;
}>;
type Invocation<E> = Box<
  "Invocation",
  Operation<E>
>;
type Subscription = Box<
  "Subscription",
  () => Promise<HandlerResult>
>;
export type ExecutionPlan<E> = Result<
  Immediate | Invocation<E> | Subscription,
  RpcWireError
>;
type Reply = RpcSuccess | RpcFailure;

const immediate = (
  value: JsonObject,
): Result<Immediate, never> =>
  ok(box("Immediate")(value));
const invocation = <E>(
  context: CallContext,
  target: string,
  args: JsonObject,
  run: (context: CallContext) => E,
): Result<Invocation<E>, never> =>
  ok(
    box("Invocation")({
      context,
      target,
      args,
      run,
      start: () => {},
      close: () => {},
    }),
  );
const immediate$ = () => pattern("Immediate")();
const invocation$ = () => pattern("Invocation")();
const subscription$ = () =>
  pattern("Subscription")();

const hasResources = <E>(
  server: McpServer<E>,
): boolean =>
  server.resources.length > 0 ||
  server.resourceTemplates.length > 0;

const hasResourceCatalog = <E>(
  server: McpServer<E>,
  version: ProtocolVersion,
): boolean =>
  isSome(server.skills) ||
  hasResources(server) ||
  (version === MODERN_VERSION &&
    (server.subscriptions
      ?.resourcesListChanged === true ||
      server.subscriptions?.resourceUpdates ===
        true));

const hasPromptCatalog = <E>(
  server: McpServer<E>,
  version: ProtocolVersion,
): boolean =>
  server.prompts.length > 0 ||
  (version === MODERN_VERSION &&
    server.subscriptions?.promptsListChanged ===
      true);

const capabilities = <E>(
  server: McpServer<E>,
  version: ProtocolVersion,
): JsonObject => {
  const source =
    version === MODERN_VERSION
      ? server.subscriptions
      : undefined;
  return {
    tools:
      source?.toolsListChanged === true
        ? { listChanged: true }
        : {},
    ...(version === MODERN_VERSION &&
    server.requestNotifications?.logging === true
      ? { logging: {} }
      : {}),
    ...(hasResourceCatalog(server, version)
      ? {
          resources: {
            ...(source?.resourcesListChanged ===
            true
              ? { listChanged: true }
              : {}),
            ...(source?.resourceUpdates === true
              ? { subscribe: true }
              : {}),
          },
        }
      : {}),
    ...(hasPromptCatalog(server, version)
      ? {
          prompts:
            source?.promptsListChanged === true
              ? { listChanged: true }
              : {},
        }
      : {}),
    ...(Object.keys(server.extensions).length > 0
      ? { extensions: server.extensions }
      : {}),
  };
};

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
  return invocation(
    context,
    name,
    args,
    (callContext) =>
      tool.content.call(args, callContext),
  );
};

const skillsOf = <E>(
  server: McpServer<E>,
): ReadonlyArray<BundledSkill> =>
  getOr<ReadonlyArray<BundledSkill>>([])(
    server.skills,
  );

// A static manifest must be complete without revealing denied files.
const canDescribe =
  <E>(
    server: McpServer<E>,
    context: CallContext,
  ) =>
  (skill: BundledSkill): boolean =>
    skill.files.every(({ uri }) =>
      allowed(server, context, {
        kind: "resource",
        uri,
      }),
    );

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
  if (
    !allowed(server, context, {
      kind: "resource",
      uri,
    })
  )
    return err(
      resourceNotFound(context.version, uri),
    );
  const resource = fromNullable(
    server.resources.find(
      (entry) => entry.uri === uri,
    ),
  );
  if (isSome(resource))
    return invocation(
      context,
      uri,
      {},
      resource.content.read,
    );
  const file = fromNullable(
    skillsOf(server)
      .flatMap((skill) => skill.files)
      .find((entry) => entry.uri === uri),
  );
  if (!isSome(file))
    return planTemplateRead(server, context, uri);
  const { mimeType, text } = file.content;
  return immediate({
    contents: [{ uri, mimeType, text }],
  });
};

const planTemplateRead = <E>(
  server: McpServer<E>,
  context: CallContext,
  uri: string,
): ExecutionPlan<E> => {
  type Match = Readonly<{
    template: RegisteredResourceTemplate<E>;
    variables: UriTemplateVariables;
  }>;
  const resolved =
    server.resourceTemplates.reduce<
      Option<Match>
    >(
      (found, template) =>
        isSome(found)
          ? found
          : mapOption(
              (
                variables: UriTemplateVariables,
              ): Match => ({
                template,
                variables,
              }),
            )(template.matchUri(uri)),
      none(),
    );
  return isSome(resolved) &&
    allowed(server, context, {
      kind: "resourceTemplate",
      uriTemplate:
        resolved.content.template.descriptor
          .uriTemplate,
    })
    ? invocation(
        context,
        uri,
        {},
        (callContext) =>
          resolved.content.template.read(
            resolved.content.variables,
            uri,
            callContext,
          ),
      )
    : err(resourceNotFound(context.version, uri));
};

const planPrompt = <E>(
  server: McpServer<E>,
  context: CallContext,
  params: JsonObject,
): ExecutionPlan<E> => {
  const { name, arguments: raw = {} } = params;
  const args = asPromptArguments(raw);
  if (typeof name !== "string" || isErr(args))
    return err(
      invalidParams(
        "prompts/get requires a name and string arguments",
      ),
    );
  const prompt = fromNullable(
    server.prompts.find(
      ({ descriptor }) =>
        descriptor.name === name,
    ),
  );
  return isSome(prompt) &&
    allowed(server, context, {
      kind: "prompt",
      name,
    })
    ? invocation(
        context,
        name,
        args.content,
        (callContext) =>
          prompt.content.get(
            args.content,
            callContext,
          ),
      )
    : err(invalidParams("Unknown prompt"));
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
          capabilities: capabilities(
            server,
            version,
          ),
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
          capabilities: capabilities(
            server,
            version,
          ),
          ...instructions(server),
        });
      break;
    case "subscriptions/listen": {
      const source = server.subscriptions;
      const notify = options.notify;
      if (
        version !== MODERN_VERSION ||
        source === undefined ||
        notify === undefined
      )
        break;
      const filter = asSubscriptionFilter(
        params.notifications,
      );
      return isErr(filter)
        ? filter
        : ok(
            box("Subscription")(() =>
              listen(
                source,
                context,
                filter.content,
                request.content.id,
                notify,
                (uri) =>
                  allowed(server, context, {
                    kind: "resource",
                    uri,
                  }),
              ),
            ),
          );
    }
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
    case "prompts/list":
      if (hasPromptCatalog(server, version))
        return validCursor(params)
          ? immediate({
              prompts: server.prompts
                .map(
                  ({ descriptor }) => descriptor,
                )
                .filter(({ name }) =>
                  allowed(server, context, {
                    kind: "prompt",
                    name,
                  }),
                )
                .sort((a, b) =>
                  compareNames(a.name, b.name),
                ),
            })
          : err(
              invalidParams(
                "Invalid prompts cursor",
              ),
            );
      break;
    case "prompts/get":
      if (hasPromptCatalog(server, version))
        return planPrompt(
          server,
          context,
          params,
        );
      break;
    case "skills/list":
      if (isSome(server.skills))
        return own(params, "cursor")
          ? err(
              invalidParams(
                "Invalid skills cursor",
              ),
            )
          : immediate({
              resultType: "complete",
              ...server.cache,
              skills: server.skills.content
                .filter(
                  canDescribe(server, context),
                )
                .sort((a, b) =>
                  compareNames(a.uri, b.uri),
                )
                .map(skillDescriptorOf),
            });
      break;
    case "skills/get": {
      if (!isSome(server.skills)) break;
      const skill = fromNullable(
        server.skills.content.find(
          (entry) => entry.uri === params.uri,
        ),
      );
      return isSome(skill) &&
        canDescribe(
          server,
          context,
        )(skill.content)
        ? immediate({
            resultType: "complete",
            ...server.cache,
            skill: skillDescriptorOf(
              skill.content,
            ),
          })
        : err(invalidParams("Unknown skill URI"));
    }
    case "resources/list":
      if (hasResourceCatalog(server, version))
        return validCursor(params)
          ? immediate({
              resources: [
                ...server.resources.map(
                  ({ descriptor }) => descriptor,
                ),
                ...skillsOf(server).flatMap(
                  skillResourcesOf,
                ),
              ].filter(({ uri }) =>
                allowed(server, context, {
                  kind: "resource",
                  uri,
                }),
              ),
            })
          : err(
              invalidParams(
                "Invalid resources cursor",
              ),
            );
      break;
    case "resources/read":
      if (hasResourceCatalog(server, version))
        return planResource(
          server,
          context,
          params,
        );
      break;
    case "resources/templates/list":
      if (hasResourceCatalog(server, version))
        return validCursor(params)
          ? immediate({
              resourceTemplates:
                server.resourceTemplates
                  .map(
                    ({ descriptor }) =>
                      descriptor,
                  )
                  .filter(({ uriTemplate }) =>
                    allowed(server, context, {
                      kind: "resourceTemplate",
                      uriTemplate,
                    }),
                  ),
            })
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
  const params = requestParams(request);
  const hasContinuation =
    own(params, "requestState") ||
    own(params, "inputResponses");
  if (
    hasContinuation &&
    (version === MODERN_VERSION ||
      server.stateSealer !== undefined) &&
    (version !== MODERN_VERSION ||
      !canContinue(request.content.method) ||
      server.stateSealer === undefined ||
      !isSome(options.principal) ||
      options.principal.content === "" ||
      typeof params.requestState !== "string")
  )
    return err(invalidContinuation());
  const wireMeta = getOr<JsonObject>({})(
    versionParams(request),
  );
  const notifications = requestNotifications(
    version,
    wireMeta,
    server.requestNotifications,
    request.content.method ===
      "subscriptions/listen"
      ? none()
      : fromNullable(options.notify),
    options.signal,
  );
  const plan = isErr(meta)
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
          trace: readTraceContext(wireMeta),
          principal: options.principal,
          signal: options.signal,
          resumed: none(),
          reportProgress:
            notifications.reportProgress,
          log: notifications.log,
        },
        request,
        options,
      );
  return !isErr(plan) &&
    plan.content.__tag === "Invocation"
    ? ok(
        box("Invocation")({
          ...plan.content.content,
          start: notifications.start,
          close: notifications.close,
        }),
      )
    : plan;
};

const cacheableMethods = new Set([
  "server/discover",
  "tools/list",
  "prompts/list",
  "skills/list",
  "skills/get",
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
  invoke: (operation: Operation<E>) => R,
  subscribe: (
    run: () => Promise<HandlerResult>,
  ) => R = () => resolve(err(internalError())),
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
        [
          subscription$(),
          ({ content }: Subscription): R =>
            subscribe(content),
        ],
      );

const runOperation = async (
  server: McpServer,
  request: RpcCall,
  operation: Operation<AsyncHandlerResult>,
): Promise<HandlerResult | RpcSuccess> => {
  const { context, target, args, run } =
    operation;
  const { method, id } = request.content;
  const params = requestParams(request);
  const sealer = server.stateSealer;
  // Keep the original wire arguments independent of application handler mutations.
  const snapshot =
    sealer === undefined
      ? ok(args)
      : asJsonObject(args);
  if (isErr(snapshot))
    return err(internalError());
  const binding =
    context.version === MODERN_VERSION &&
    isSome(context.principal) &&
    context.principal.content !== "" &&
    canContinue(method)
      ? some({
          principal: context.principal.content,
          method,
          target,
          arguments: snapshot.content,
        })
      : none();
  const client = isSome(context.meta)
    ? context.meta.content.clientCapabilities
    : {};
  const resumed: Result<
    Option<ResumedInput>,
    RpcWireError
  > = context.version === MODERN_VERSION &&
  typeof params.requestState === "string"
    ? sealer !== undefined && isSome(binding)
      ? mapResult((input: ResumedInput) =>
          some(input),
        )(
          await sealer.open(
            binding.content,
            params.requestState,
            acceptContinuation(
              id,
              params,
              client,
            ),
          ),
        )
      : err(invalidContinuation())
    : ok(none());
  if (isErr(resumed)) return resumed;
  if (context.signal.aborted)
    return err(
      invalidParams("MCP request cancelled"),
    );
  operation.start();
  const result = await run({
    ...context,
    resumed: resumed.content,
  }).finally(operation.close);
  return match(result)(
    [
      pattern("Ok")(),
      (
        value: Extract<
          HandlerResult,
          { __tag: "Ok" }
        >,
      ): Promise<HandlerResult | RpcSuccess> =>
        Promise.resolve(value),
    ],
    [
      pattern("Err")(),
      (
        value: Extract<
          HandlerResult,
          { __tag: "Err" }
        >,
      ): Promise<HandlerResult | RpcSuccess> =>
        Promise.resolve(value),
    ],
    [
      inputRequired$(),
      async ({
        content,
      }: InputRequired): Promise<
        HandlerResult | RpcSuccess
      > => {
        if (
          sealer === undefined ||
          !isSome(binding) ||
          context.signal.aborted
        )
          return err(
            invalidParams(
              "Interactive continuation is unavailable",
            ),
          );
        const state = asContinuationState({
          state: content.state,
          requests: content.requests,
          previousId: id,
        });
        if (isErr(state))
          return err(internalError());
        const supported = checkInputCapabilities(
          client,
          state.content.requests,
        );
        if (isErr(supported)) return supported;
        const token = await sealer.seal(
          binding.content,
          state.content,
        );
        return isErr(token)
          ? token
          : rpcSuccess(id, {
              resultType: "input_required",
              requestState: token.content,
              ...(Object.keys(
                state.content.requests,
              ).length > 0
                ? {
                    inputRequests:
                      state.content.requests,
                  }
                : {}),
              _meta: {
                [SERVER_INFO_META]: server.info,
              },
            });
      },
    ],
  );
};

export const executeAsync = (
  server: McpServer,
  version: ProtocolVersion,
  request: RpcCall,
  plan: ExecutionPlan<AsyncHandlerResult>,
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
    async (operation) => {
      const outcome = await tryCatch(() =>
        runOperation(server, request, operation),
      )(undefined);
      operation.close();
      return isErr(outcome)
        ? finish(err(internalError()))
        : outcome.content.__tag === "RpcSuccess"
          ? outcome.content
          : finish(outcome.content);
    },
    async (run) => {
      const outcome = await tryCatch(async () =>
        run(),
      )(undefined);
      return finish(
        isErr(outcome)
          ? err(internalError())
          : outcome.content,
      );
    },
  );
};
