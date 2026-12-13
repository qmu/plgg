import {
  type InvalidError,
  type Option,
  type Result,
  asSoftStr,
  box,
  err,
  isErr,
  isSome,
  none,
  ok,
} from "plgg";
import {
  type ClientError,
  type CallToolOptions,
  type ClientPeer,
  type ClientResult,
  type McpClient,
  type RequestOptions,
  invalidPayload,
} from "plgg-mcp/domain/model/Client";
import {
  type JsonObject,
  decodeArray,
  optionalJsonField,
} from "plgg-mcp/domain/model/Json";
import {
  type CallToolResult,
  type ResourceContents,
  asCallToolResult,
  asResourceContents,
} from "plgg-mcp/domain/model/Content";
import {
  type GetPromptResult,
  asGetPromptResult,
  asPromptDescriptor,
  asResourceDescriptor,
  asResourceTemplateDescriptor,
  asToolDescriptor,
} from "plgg-mcp/domain/model/Catalog";
import { MODERN_VERSION } from "plgg-mcp/domain/model/ProtocolVersion";
import { asDiscoveryPeer } from "plgg-mcp/domain/usecase/clientNegotiation";
import { type ToolDescriptor } from "plgg-mcp/domain/model/Server";

const payloadResult = <T>(
  decoded: Result<T, InvalidError>,
): Result<T, ClientError> =>
  isErr(decoded)
    ? err(
        invalidPayload(
          decoded.content.content.message,
        ),
      )
    : decoded;

const methodAllowed = (
  client: McpClient,
  capability: "prompts",
) =>
  client.peer.capabilities[capability] !==
  undefined;

export const close = (
  client: McpClient,
): Promise<void> => client.close();

export const discover =
  (options: RequestOptions = {}) =>
  (client: McpClient): ClientResult<ClientPeer> =>
    client.run(options, (signal) =>
      client.peer.version === MODERN_VERSION
        ? client.request(
            {
              method: "server/discover",
              params: {},
              options,
            },
            signal,
            asDiscoveryPeer,
          )
        : Promise.resolve(ok(client.peer)),
    );

type Catalog<T> = Readonly<{
  method: string;
  key: string;
  decode: (
    wire: unknown,
  ) => Result<T, InvalidError>;
  identity: (value: T) => string;
}>;
type Listing<T> = Readonly<{
  items: ReadonlyArray<T>;
  authorization: number;
}>;

const list = <T>(
  catalog: Catalog<T>,
  options: RequestOptions,
  client: McpClient,
  signal: AbortSignal,
): ClientResult<Listing<T>> => {
  const decode = decodeArray(catalog.decode);
  const cursors = new Set<string>();
  const entries = new Map<string, T>();
  // Track cursors and names across all pages, including cached pages.
  const pages = async (): ClientResult<
    Listing<T>
  > => {
    let cursor: Option<string> = none();
    let authorization = -1;
    for (
      let page = 0;
      page < client.limits.pages;
      page++
    ) {
      const params: JsonObject = isSome(cursor)
        ? { cursor: cursor.content }
        : {};
      const result = await client.request(
        {
          method: catalog.method,
          params,
          options,
        },
        signal,
        (
          payload,
          identity,
        ): Result<
          Readonly<{
            items: ReadonlyArray<T>;
            next: Option<string>;
            identity: number;
          }>,
          ClientError
        > => {
          const items = decode(
            payload[catalog.key],
          );
          const next = optionalJsonField(
            "nextCursor",
            asSoftStr,
          )(payload);
          if (isErr(items))
            return err(
              invalidPayload(
                items.content.content.message,
              ),
            );
          if (isErr(next))
            return err(
              invalidPayload(
                next.content.content.message,
              ),
            );
          return ok({
            items: items.content,
            next: next.content,
            identity,
          });
        },
      );
      if (isErr(result)) return result;
      const { items, next, identity } =
        result.content;
      if (
        authorization !== -1 &&
        authorization !== identity
      )
        return err(
          invalidPayload(
            "Authorization changed during MCP pagination",
          ),
        );
      authorization = identity;
      for (const entry of items) {
        const key = catalog.identity(entry);
        if (entries.has(key))
          return err(
            invalidPayload(
              `Duplicate entry in ${catalog.method}`,
            ),
          );
        if (entries.size === client.limits.items)
          return err(
            box("PaginationLimitExceeded")(
              catalog.method,
            ),
          );
        entries.set(key, entry);
      }
      if (!isSome(next))
        return ok({
          items: Array.from(entries.values()),
          authorization: identity,
        });
      if (cursors.has(next.content))
        return err(
          invalidPayload(
            `Repeated cursor in ${catalog.method}`,
          ),
        );
      cursors.add(next.content);
      cursor = next;
    }
    return err(
      box("PaginationLimitExceeded")(
        catalog.method,
      ),
    );
  };
  return pages();
};

const toolCatalog: Catalog<ToolDescriptor> = {
  method: "tools/list",
  key: "tools",
  decode: asToolDescriptor,
  identity: (tool) => tool.name,
};

export const listTools =
  (options: RequestOptions = {}) =>
  (
    client: McpClient,
  ): ClientResult<
    ReadonlyArray<ToolDescriptor>
  > =>
    client.run(options, async (signal) => {
      const result = await list(
        toolCatalog,
        options,
        client,
        signal,
      );
      if (isErr(result)) return result;
      client.rememberTools(
        result.content.authorization,
        result.content.items,
      );
      return ok(result.content.items);
    });

const catalogOperation =
  <T>(
    catalog: Catalog<T>,
    capability?: "prompts",
  ) =>
  (options: RequestOptions = {}) =>
  (
    client: McpClient,
  ): ClientResult<ReadonlyArray<T>> =>
    client.run(options, async (signal) => {
      if (
        capability !== undefined &&
        !methodAllowed(client, capability)
      )
        return err(
          box("UnsupportedCapability")(
            capability,
          ),
        );
      const result = await list(
        catalog,
        options,
        client,
        signal,
      );
      return isErr(result)
        ? result
        : ok(result.content.items);
    });

export const listResources = catalogOperation({
  method: "resources/list",
  key: "resources",
  decode: asResourceDescriptor,
  identity: (resource) => resource.uri,
});

export const listResourceTemplates =
  catalogOperation({
    method: "resources/templates/list",
    key: "resourceTemplates",
    decode: asResourceTemplateDescriptor,
    identity: (template) => template.uriTemplate,
  });

export const listPrompts = catalogOperation(
  {
    method: "prompts/list",
    key: "prompts",
    decode: asPromptDescriptor,
    identity: (prompt) => prompt.name,
  },
  "prompts",
);

export const callTool =
  (
    name: string,
    args: JsonObject = {},
    options: CallToolOptions = {},
  ) =>
  (
    client: McpClient,
  ): ClientResult<CallToolResult> =>
    client.run(options, (signal) =>
      client.request(
        {
          method: "tools/call",
          params: { name, arguments: args },
          options,
          toolName: name,
          ...(options.headerParams === undefined
            ? {}
            : {
                headerParams:
                  options.headerParams,
              }),
        },
        signal,
        (wire) =>
          payloadResult(
            asCallToolResult(client.peer.version)(
              wire,
            ),
          ),
      ),
    );

export const readResource =
  (uri: string, options: RequestOptions = {}) =>
  (
    client: McpClient,
  ): ClientResult<
    ReadonlyArray<ResourceContents>
  > =>
    client.run(options, (signal) =>
      client.request(
        {
          method: "resources/read",
          params: { uri },
          options,
        },
        signal,
        (wire) =>
          payloadResult(
            decodeArray(asResourceContents)(
              wire.contents,
            ),
          ),
      ),
    );

export const getPrompt =
  (
    name: string,
    args: Readonly<Record<string, string>> = {},
    options: RequestOptions = {},
  ) =>
  (
    client: McpClient,
  ): ClientResult<GetPromptResult> =>
    client.run(options, (signal) =>
      methodAllowed(client, "prompts")
        ? client.request(
            {
              method: "prompts/get",
              params: { name, arguments: args },
              options,
            },
            signal,
            (wire) =>
              payloadResult(
                asGetPromptResult(wire),
              ),
          )
        : Promise.resolve(
            err(
              box("UnsupportedCapability")(
                "prompts",
              ),
            ),
          ),
    );
