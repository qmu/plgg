import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  isPaneAssetPath,
  paneAssetFetch,
} from '../packages/plgg-cms/src/public/paneAssetFetch.ts';
import { joinedTo } from '../sites.ts';

type OriginMap = ReadonlyArray<
  Readonly<{ from: string; to: string }>
>;

export { isPaneAssetPath };

export const previewEmbedders = (
  origin: string | undefined,
  origins: OriginMap,
  rewrite: boolean
): ReadonlyArray<string> =>
  origin === undefined
    ? []
    : joinedTo(origin).embedders.flatMap(
        (peer) =>
          rewrite
            ? origins
                .filter(
                  (pair) => pair.from === peer
                )
                .map((pair) => pair.to)
            : [peer]
      );

export const rewritePaneOrigins = (
  bytes: Buffer,
  origins: OriginMap
): Buffer => {
  const content: unknown = JSON.parse(
    bytes.toString('utf8')
  );
  return Buffer.from(
    JSON.stringify(
      content,
      (key, value: unknown) => {
        if (
          key !== 'href' ||
          typeof value !== 'string' ||
          !URL.canParse(value)
        )
          return value;
        const url = new URL(value);
        const mapped = origins.find(
          (entry) => entry.from === url.origin
        );
        return mapped &&
          !url.username &&
          !url.password
          ? mapped.to +
              url.pathname +
              url.search +
              url.hash
          : value;
      }
    ),
    'utf8'
  );
};

export const previewPaneFetch = (
  embedders: ReadonlyArray<string>,
  origins: OriginMap,
  assetPath: (
    pathname: string
  ) => string | undefined
) =>
  paneAssetFetch(embedders, {
    fetch: async (request) => {
      const file = assetPath(
        new URL(request.url).pathname
      );
      if (!file)
        return new Response(null, {
          status: 404,
        });
      const raw = readFileSync(file);
      const bytes = origins.length
        ? rewritePaneOrigins(raw, origins)
        : raw;
      const etag =
        '"' +
        createHash('sha256')
          .update(bytes)
          .digest('hex') +
        '"';
      const condition = request.headers
        .get('if-none-match')
        ?.split(',')
        .map((tag) => tag.trim());
      const headers = {
        'content-type':
          'application/json; charset=utf-8',
        etag,
      };
      return condition?.some(
        (tag) =>
          tag === '*' ||
          tag.replace(/^W\//, '') === etag
      )
        ? new Response(null, {
            status: 304,
            headers,
          })
        : new Response(
            request.method === 'HEAD'
              ? null
              : new Uint8Array(bytes),
            { headers }
          );
    },
  });
