import { type JsonObject } from "plgg-mcp/domain/model/Json";
import { type McpServer } from "plgg-mcp/domain/model/Server";
import { type Resource } from "plgg-mcp/Mcp/model/Tool";

export const UI_EXTENSION =
  "io.modelcontextprotocol/ui";
export const UI_RESOURCE_MIME_TYPE =
  "text/html;profile=mcp-app";

export type UiResourceUri = `ui://${string}`;
export type UiVisibility = "model" | "app";
export type UiToolMeta<
  U extends UiResourceUri = UiResourceUri,
> = Readonly<{
  ui: Readonly<{
    resourceUri: U;
    visibility?: ReadonlyArray<UiVisibility>;
  }>;
}>;

export const uiToolMeta = <
  U extends UiResourceUri,
>(
  resourceUri: U,
  visibility?: ReadonlyArray<UiVisibility>,
): UiToolMeta<U> => ({
  ui: {
    resourceUri,
    ...(visibility === undefined
      ? {}
      : { visibility }),
  },
});

export type UiResourceCsp = Readonly<{
  connectDomains?: ReadonlyArray<string>;
  resourceDomains?: ReadonlyArray<string>;
  frameDomains?: ReadonlyArray<string>;
  baseUriDomains?: ReadonlyArray<string>;
}>;

export type UiResourceMeta = Readonly<{
  csp?: UiResourceCsp;
  permissions?: Readonly<
    Partial<
      Record<
        | "camera"
        | "microphone"
        | "geolocation"
        | "clipboardWrite",
        JsonObject
      >
    >
  >;
  domain?: string;
  prefersBorder?: boolean;
}>;

export type UiAppResource<
  U extends UiResourceUri = UiResourceUri,
> = Omit<Resource, "uri" | "mimeType" | "_meta"> &
  Readonly<{
    uri: U;
    mimeType: typeof UI_RESOURCE_MIME_TYPE;
    _meta?: Readonly<{ ui: UiResourceMeta }>;
  }>;

export const uiAppResource = <
  U extends UiResourceUri,
>(
  resource: Omit<
    UiAppResource<U>,
    "mimeType" | "_meta"
  >,
  meta?: UiResourceMeta,
): UiAppResource<U> => ({
  ...resource,
  mimeType: UI_RESOURCE_MIME_TYPE,
  ...(meta === undefined
    ? {}
    : { _meta: { ui: meta } }),
});

export const withUiExtension =
  () =>
  <E>(server: McpServer<E>): McpServer<E> => ({
    ...server,
    extensions: {
      ...server.extensions,
      [UI_EXTENSION]: {},
    },
  });
