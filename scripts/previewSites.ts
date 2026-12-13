// Local multi-site preview server for every published site
// and interactive exhibit in the plgg monorepo.
//
// Reproduces Cloudflare Workers Static Assets semantics
// (`html_handling: "auto-trailing-slash"`,
// `not_found_handling: "404-page"`, and `_headers` response
// headers) with zero external dependencies, and rewrites
// cross-site origins (`https://*.qmu.co.jp`) in served HTML
// and CSP headers to their local preview ports so cross-site
// column joining works end-to-end on localhost without
// modifying production `dist` artifacts on disk.
//
// Usage:
//   node scripts/previewSites.ts [--base-port 4170] [--host 127.0.0.1] [--no-rewrite]
//   node scripts/previewSites.ts --site <id> [--port <port>] [--no-rewrite]
import {
  existsSync,
  readFileSync,
  statSync,
} from 'node:fs';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import {
  extname,
  join,
  posix,
  resolve,
  sep,
} from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isPaneAssetPath,
  previewEmbedders,
  previewPaneFetch,
} from './previewPaneAssets.ts';

export type SiteSpec = Readonly<{
  id: string;
  title: string;
  productionOrigin: string | undefined;
  relativeDir: string;
  portOffset: number;
  summaryJa: string;
  quickLinks: ReadonlyArray<
    Readonly<{ label: string; path: string }>
  >;
}>;

export const DEFAULT_BASE_PORT = 4170;
export const DEFAULT_HOST = '127.0.0.1';

export const SITE_SPECS: ReadonlyArray<SiteSpec> = [
  {
    id: 'guide',
    title: 'plgg',
    productionOrigin: 'https://plgg.qmu.co.jp',
    relativeDir: 'packages/guide/dist',
    portOffset: 1,
    summaryJa:
      'plgg ファミリー公式ガイド（日本語 / 英語 / plggstrap 参照展示）',
    quickLinks: [
      { label: '日本語トップ', path: '/' },
      { label: 'はじめに', path: '/getting-started/' },
      { label: 'パッケージ一覧', path: '/packages/' },
      { label: 'English', path: '/en/' },
      {
        label: 'plggstrap Reference',
        path: '/plggstrap-reference/demo1.html',
      },
    ],
  },
  {
    id: 'plggpress',
    title: 'plggpress',
    productionOrigin: 'https://plggpress.qmu.co.jp',
    relativeDir: 'packages/plggpress/dist-site',
    portOffset: 2,
    summaryJa:
      'plggpress ドキュメントサイト（マルチカラム静的サイトジェネレーター）',
    quickLinks: [
      { label: '日本語トップ', path: '/' },
      { label: '最初のサイトを作る', path: '/start/' },
      { label: 'サイトをつなぐ', path: '/joining/' },
      { label: '設定項目', path: '/config/' },
      { label: 'English', path: '/en/' },
    ],
  },
  {
    id: 'plggstrap',
    title: 'plggstrap',
    productionOrigin: 'https://plggstrap.qmu.co.jp',
    relativeDir: 'packages/plggstrap-example/dist-site',
    portOffset: 3,
    summaryJa:
      'plggstrap UI フレームワーク・コンポーネントカタログ＆デモ集',
    quickLinks: [
      { label: '日本語トップ', path: '/' },
      { label: 'レイアウトの基本', path: '/layout/' },
      {
        label: 'コンポーネント一覧',
        path: '/components/',
      },
      { label: 'English', path: '/en/' },
      { label: 'Demo 1', path: '/demo1.html' },
      { label: 'Header Demo', path: '/header-layout-demo.html' },
    ],
  },
  {
    id: 'plgg-flow',
    title: 'plgg-flow',
    productionOrigin: 'https://plgg-flow.qmu.co.jp',
    relativeDir: 'packages/plgg-flow-example/dist',
    portOffset: 4,
    summaryJa:
      'plgg-flow インタラクティブ図解・3D チャートギャラリー＆エディター',
    quickLinks: [
      { label: '日本語トップ', path: '/' },
      { label: 'DSL の構文', path: '/guide/dsl/' },
      { label: 'エディター', path: '/guide/editor/' },
      {
        label: 'チャート一覧',
        path: '/guide/charts/',
      },
      { label: 'English', path: '/en/' },
    ],
  },
  {
    id: 'plggstrap-spa',
    title: 'plggstrap (Standalone SPA)',
    productionOrigin: undefined,
    relativeDir: 'packages/plggstrap-example/dist',
    portOffset: 5,
    summaryJa:
      'plggstrap 単体 SPA カタログ（index.html）およびスタンドアロン展示アプリ群',
    quickLinks: [
      { label: 'SPA カタログ', path: '/index.html' },
      { label: 'Demo 1 (DevDesk)', path: '/demo1.html' },
      { label: 'Demo 2 (Theme)', path: '/demo2.html' },
      { label: 'Demo 3 (Query)', path: '/demo3.html' },
      { label: 'Demo 4 (Workspace)', path: '/demo4.html' },
      { label: 'Forms', path: '/forms.html' },
    ],
  },
];

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest':
    'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

export const contentTypeOf = (filePath: string): string =>
  MIME_TYPES[extname(filePath).toLowerCase()] ??
  'application/octet-stream';

export type OriginMap = ReadonlyArray<
  Readonly<{ from: string; to: string }>
>;

export const buildOriginMap = (
  basePort: number,
  publicHost = 'localhost'
): OriginMap =>
  SITE_SPECS.flatMap((spec) =>
    spec.productionOrigin === undefined
      ? []
      : [
          {
            from: spec.productionOrigin,
            to: `http://${publicHost}:${String(basePort + spec.portOffset)}`,
          },
        ]
  );

export const rewriteOrigins = (
  text: string,
  origins: OriginMap
): string =>
  origins.reduce(
    (acc, pair) => acc.split(pair.from).join(pair.to),
    text
  );

/**
 * Parse a Cloudflare/Netlify `_headers` file's root `/*`
 * block into header key/value pairs.
 */
export const parseRootHeaders = (
  source: string
): ReadonlyArray<Readonly<[string, string]>> => {
  const pairs: Array<Readonly<[string, string]>> = [];
  let inRoot = false;
  for (const rawLine of source.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }
    if (!/^\s/.test(rawLine)) {
      inRoot = trimmed === '/*';
      continue;
    }
    if (!inRoot) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const name = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (name !== '' && value !== '') {
      pairs.push([name, value]);
    }
  }
  return pairs;
};

export type StaticResolution =
  | Readonly<{ kind: 'redirect'; location: string }>
  | Readonly<{
      kind: 'file';
      status: 200 | 404;
      filePath: string;
    }>
  | Readonly<{ kind: 'missing' }>;

const isFile = (candidate: string): boolean => {
  try {
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
};

const isDirectory = (candidate: string): boolean => {
  try {
    return statSync(candidate).isDirectory();
  } catch {
    return false;
  }
};

const withinRoot = (
  rootDir: string,
  candidate: string
): boolean => {
  const root = resolve(rootDir);
  const full = resolve(candidate);
  return full === root || full.startsWith(root + sep);
};

/**
 * Resolve an incoming URL path against a static asset
 * directory using `auto-trailing-slash` and `404-page`.
 */
export const resolveStaticAsset = (
  rootDir: string,
  rawUrl: string
): StaticResolution => {
  const qIndex = rawUrl.indexOf('?');
  const rawPathname =
    qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const search = qIndex >= 0 ? rawUrl.slice(qIndex) : '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(
      rawPathname === '' ? '/' : rawPathname
    );
  } catch {
    return { kind: 'missing' };
  }
  if (decoded.includes('\0')) {
    return { kind: 'missing' };
  }
  const normalized = posix.normalize(
    decoded.startsWith('/') ? decoded : '/' + decoded
  );
  const relative = normalized.replace(/^\/+/, '');
  const target = resolve(rootDir, relative);
  if (!withinRoot(rootDir, target)) {
    return { kind: 'missing' };
  }

  const hasTrailingSlash = decoded.endsWith('/');
  if (hasTrailingSlash) {
    const indexCandidate = join(target, 'index.html');
    if (
      withinRoot(rootDir, indexCandidate) &&
      isFile(indexCandidate)
    ) {
      return {
        kind: 'file',
        status: 200,
        filePath: indexCandidate,
      };
    }
  } else {
    if (isDirectory(target)) {
      const indexCandidate = join(target, 'index.html');
      if (
        withinRoot(rootDir, indexCandidate) &&
        isFile(indexCandidate)
      ) {
        return {
          kind: 'redirect',
          location: normalized + '/' + search,
        };
      }
    }
    if (isFile(target)) {
      return {
        kind: 'file',
        status: 200,
        filePath: target,
      };
    }
    const htmlCandidate = target + '.html';
    if (
      withinRoot(rootDir, htmlCandidate) &&
      isFile(htmlCandidate)
    ) {
      return {
        kind: 'file',
        status: 200,
        filePath: htmlCandidate,
      };
    }
  }

  // Nearest 404.html (e.g., `/en/404.html` before `/404.html`).
  const segments = normalized
    .split('/')
    .filter((s) => s !== '');
  for (let depth = segments.length; depth >= 0; depth--) {
    const prefix = segments.slice(0, depth).join('/');
    const notFoundCandidate = resolve(
      rootDir,
      prefix === '' ? '404.html' : prefix + '/404.html'
    );
    if (
      withinRoot(rootDir, notFoundCandidate) &&
      isFile(notFoundCandidate)
    ) {
      return {
        kind: 'file',
        status: 404,
        filePath: notFoundCandidate,
      };
    }
  }
  return { kind: 'missing' };
};

const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const renderPortalHtml = (
  repoRoot: string,
  basePort: number,
  publicHost = 'localhost'
): string => {
  const cards = SITE_SPECS.map((spec) => {
    const port = basePort + spec.portOffset;
    const baseUrl = `http://${publicHost}:${String(port)}`;
    const dir = resolve(repoRoot, spec.relativeDir);
    const ready = existsSync(dir);
    const links = spec.quickLinks
      .map(
        (q) =>
          `<a class="chip" href="${escapeHtml(baseUrl + q.path)}">${escapeHtml(q.label)}</a>`
      )
      .join('');
    const prodBadge =
      spec.productionOrigin === undefined
        ? ''
        : `<span class="prod">${escapeHtml(spec.productionOrigin.replace(/^https:\/\//, ''))}</span>`;
    const statusBadge = ready
      ? `<span class="status ok">配信中 :${String(port)}</span>`
      : `<span class="status warn">未ビルド (${escapeHtml(spec.relativeDir)})</span>`;
    return `<section class="card">
      <div class="head">
        <h2><a href="${escapeHtml(baseUrl + '/')}">${escapeHtml(spec.title)}</a></h2>
        <div class="badges">${prodBadge}${statusBadge}</div>
      </div>
      <p class="summary">${escapeHtml(spec.summaryJa)}</p>
      <p class="origin"><a href="${escapeHtml(baseUrl + '/')}">${escapeHtml(baseUrl)}/</a></p>
      <div class="links">${links}</div>
    </section>`;
  }).join('\n');

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>plgg 全サイト ローカルプレビュー</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #ffffff;
      --fg: #111111;
      --muted: #555555;
      --border: #d8d8d8;
      --surface: #f7f7f7;
      --ok-bg: #eef7f0;
      --ok-fg: #166534;
      --warn-bg: #fef3c7;
      --warn-fg: #92400e;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f0f10;
        --fg: #f2f2f3;
        --muted: #a1a1aa;
        --border: #2c2c30;
        --surface: #18181b;
        --ok-bg: #0f291a;
        --ok-fg: #86efac;
        --warn-bg: #3b2506;
        --warn-fg: #fcd34d;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 24px 64px;
      font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Noto Sans JP", sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.65;
    }
    main { max-width: 920px; margin: 0 auto; }
    h1 { font-size: 1.6rem; margin: 0 0 8px; letter-spacing: -0.01em; }
    .lead { color: var(--muted); margin: 0 0 28px; font-size: 0.95rem; }
    .grid { display: grid; gap: 16px; }
    .card {
      border: 1px solid var(--border);
      padding: 20px 22px;
      background: var(--surface);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    h2 { font-size: 1.2rem; margin: 0; }
    h2 a { color: inherit; text-decoration: none; }
    h2 a:hover { text-decoration: underline; }
    .badges { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .prod, .status {
      font-size: 0.78rem;
      padding: 2px 8px;
      border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .status.ok { background: var(--ok-bg); color: var(--ok-fg); border-color: transparent; }
    .status.warn { background: var(--warn-bg); color: var(--warn-fg); border-color: transparent; }
    .summary { margin: 8px 0 6px; font-size: 0.93rem; }
    .origin {
      margin: 0 0 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85rem;
    }
    .origin a { color: var(--muted); }
    .links { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip {
      display: inline-block;
      padding: 4px 11px;
      font-size: 0.84rem;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--fg);
      text-decoration: none;
    }
    .chip:hover { background: var(--fg); color: var(--bg); }
    footer {
      margin-top: 28px;
      font-size: 0.84rem;
      color: var(--muted);
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85em;
      padding: 2px 6px;
      border: 1px solid var(--border);
    }
  </style>
</head>
<body>
  <main>
    <h1>plgg 全サイト ローカルプレビュー</h1>
    <p class="lead">モノレポ内の全公開サイトと単体カタログを同時に配信しています。サイト間の列接続（クロスサイト・カラム表示）もローカルポート同士でそのまま動作します。</p>
    <div class="grid">
      ${cards}
    </div>
    <footer>
      全サイトの再ビルド: <code>./scripts/build-sites.sh</code> ／ プレビュー起動: <code>./scripts/preview-sites.sh</code>
    </footer>
  </main>
</body>
</html>`;
};

export const createStaticSiteServer = (options: Readonly<{
  rootDir: string;
  origins: OriginMap;
  rewrite: boolean;
  paneEmbedders?: ReadonlyArray<string>;
}>): Server => {
  const headersPath = join(options.rootDir, '_headers');
  const paneFetch = previewPaneFetch(
    options.paneEmbedders ?? [],
    options.rewrite ? options.origins : [],
    (path) => {
      const asset = resolveStaticAsset(options.rootDir, path);
      return asset.kind === 'file' && asset.status === 200
        ? asset.filePath
        : undefined;
    },
  );


  return createServer(
    (req: IncomingMessage, res: ServerResponse): void => {
      const method = req.method ?? 'GET';
      const target = req.url ?? '/';
      const address = `http://${req.headers.host ?? 'localhost'}${target}`;
      if (
        target.startsWith('/') &&
        URL.canParse(address) &&
        isPaneAssetPath(new URL(address).pathname)
      ) {
        const headers = new Headers();
        for (let index = 0; index < req.rawHeaders.length; index += 2) {
          const name = req.rawHeaders[index];
          const value = req.rawHeaders[index + 1];
          if (name && value !== undefined) headers.append(name, value);
        }
        const fetchMethod = ['GET', 'HEAD', 'OPTIONS'].includes(method)
          ? method
          : 'PUT';
        void paneFetch(
          new Request(address, { method: fetchMethod, headers })
        ).then(
          async (response) => {
            const body = response.body
              ? Buffer.from(await response.arrayBuffer())
              : undefined;
            const headers = Object.fromEntries(response.headers);
            if (body) headers['Content-Length'] = String(body.byteLength);
            res.writeHead(response.status, headers);
            res.end(body);
          }
        );
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, {
          Allow: 'GET, HEAD',
          'Content-Type': 'text/plain; charset=utf-8',
        });
        res.end('Method Not Allowed');
        return;
      }

      if (!existsSync(options.rootDir)) {
        res.writeHead(503, {
          'Content-Type': 'text/plain; charset=utf-8',
        });
        res.end(
          `Build output directory not found: ${options.rootDir}\nRun ./scripts/build-sites.sh first.\n`
        );
        return;
      }

      const resolution = resolveStaticAsset(
        options.rootDir,
        req.url ?? '/'
      );

      if (resolution.kind === 'redirect') {
        res.writeHead(301, {
          Location: resolution.location,
          'Cache-Control': 'no-cache',
        });
        res.end();
        return;
      }

      if (resolution.kind === 'missing') {
        res.writeHead(404, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(method === 'HEAD' ? undefined : 'Not Found');
        return;
      }

      const rootHeaders = existsSync(headersPath)
        ? parseRootHeaders(readFileSync(headersPath, 'utf8'))
        : [];
      const mime = contentTypeOf(resolution.filePath);
      const responseHeaders: Record<string, string> = {
        'Content-Type': mime,
        'Cache-Control': 'no-cache',
      };
      for (const [name, value] of rootHeaders) {
        responseHeaders[name] = options.rewrite
          ? rewriteOrigins(value, options.origins)
          : value;
      }

      const rawBytes = readFileSync(resolution.filePath);
      const body =
        options.rewrite && mime.startsWith('text/html')
          ? Buffer.from(
              rewriteOrigins(
                rawBytes.toString('utf8'),
                options.origins
              ),
              'utf8'
            )
          : rawBytes;
      responseHeaders['Content-Length'] = String(
        body.byteLength
      );
      res.writeHead(resolution.status, responseHeaders);
      res.end(method === 'HEAD' ? undefined : body);
    }
  );
};

export type CliOptions =
  | Readonly<{
      mode: 'all';
      host: string;
      basePort: number;
      rewrite: boolean;
    }>
  | Readonly<{
      mode: 'single';
      siteId: string;
      host: string;
      port: number;
      rewrite: boolean;
    }>;

export const parseCliArgs = (
  args: ReadonlyArray<string>
): CliOptions => {
  let host = DEFAULT_HOST;
  let basePort = DEFAULT_BASE_PORT;
  let explicitPort: number | undefined;
  let siteId: string | undefined;
  let rewrite = true;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--no-rewrite') {
      rewrite = false;
    } else if (arg === '--host') {
      const next = args[++i];
      if (next === undefined) {
        throw new Error('--host requires a value');
      }
      host = next;
    } else if (arg === '--base-port') {
      const next = args[++i];
      const parsed = Number(next);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --base-port: ${String(next)}`);
      }
      basePort = parsed;
    } else if (arg === '--port') {
      const next = args[++i];
      const parsed = Number(next);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`Invalid --port: ${String(next)}`);
      }
      explicitPort = parsed;
    } else if (arg === '--site') {
      const next = args[++i];
      if (next === undefined) {
        throw new Error('--site requires a site id');
      }
      siteId = next;
    } else {
      throw new Error(`Unknown argument: ${String(arg)}`);
    }
  }

  if (siteId !== undefined) {
    const spec = SITE_SPECS.find((s) => s.id === siteId);
    if (spec === undefined) {
      throw new Error(
        `Unknown --site "${siteId}". Available: ${SITE_SPECS.map((s) => s.id).join(', ')}`
      );
    }
    return {
      mode: 'single',
      siteId: spec.id,
      host,
      port: explicitPort ?? basePort + spec.portOffset,
      rewrite,
    };
  }

  return {
    mode: 'all',
    host,
    basePort,
    rewrite,
  };
};

const listenOn = (
  server: Server,
  port: number,
  host: string
): Promise<number> =>
  new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise);
    server.listen(port, host, () => {
      const addr = server.address();
      const boundPort =
        typeof addr === 'object' && addr !== null
          ? addr.port
          : port;
      resolvePromise(boundPort);
    });
  });

const publicHostOf = (bindHost: string): string =>
  bindHost === '127.0.0.1' ||
  bindHost === '0.0.0.0' ||
  bindHost === '::'
    ? 'localhost'
    : bindHost;

const main = async (
  args: ReadonlyArray<string>
): Promise<void> => {
  const repoRoot = resolve(
    fileURLToPath(new URL('..', import.meta.url))
  );
  const cli = parseCliArgs(args);
  const servers: Array<Server> = [];

  if (cli.mode === 'single') {
    const spec = SITE_SPECS.find(
      (s) => s.id === cli.siteId
    );
    if (spec === undefined) {
      throw new Error(`Unknown site: ${cli.siteId}`);
    }
    const origins = buildOriginMap(
      DEFAULT_BASE_PORT,
      publicHostOf(cli.host)
    );
    const server = createStaticSiteServer({
      paneEmbedders: previewEmbedders(spec.productionOrigin, origins, cli.rewrite),
      rootDir: resolve(repoRoot, spec.relativeDir),
      origins,
      rewrite: cli.rewrite,
    });
    const boundPort = await listenOn(
      server,
      cli.port,
      cli.host
    );
    servers.push(server);
    console.log(
      `${spec.title} (${spec.id}) -> http://${publicHostOf(cli.host)}:${String(boundPort)}/ (${spec.relativeDir})`
    );
  } else {
    const pubHost = publicHostOf(cli.host);
    const origins = buildOriginMap(cli.basePort, pubHost);

    const portalServer = createServer(
      (req: IncomingMessage, res: ServerResponse): void => {
        const method = req.method ?? 'GET';
        if (method !== 'GET' && method !== 'HEAD') {
          res.writeHead(405, { Allow: 'GET, HEAD' });
          res.end();
          return;
        }
        const html = Buffer.from(
          renderPortalHtml(repoRoot, cli.basePort, pubHost),
          'utf8'
        );
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Content-Length': String(html.byteLength),
        });
        res.end(method === 'HEAD' ? undefined : html);
      }
    );
    const portalPort = await listenOn(
      portalServer,
      cli.basePort,
      cli.host
    );
    servers.push(portalServer);

    console.log(
      '=== plgg ローカルプレビュー（全サイト同時配信） ==='
    );
    console.log(
      `  [Portal]            http://${pubHost}:${String(portalPort)}/`
    );

    for (const spec of SITE_SPECS) {
      const server = createStaticSiteServer({
        paneEmbedders: previewEmbedders(spec.productionOrigin, origins, cli.rewrite),
        rootDir: resolve(repoRoot, spec.relativeDir),
        origins,
        rewrite: cli.rewrite,
      });
      const port = await listenOn(
        server,
        cli.basePort + spec.portOffset,
        cli.host
      );
      servers.push(server);
      const label = spec.title.padEnd(28, ' ');
      console.log(
        `  ${label} http://${pubHost}:${String(port)}/  (${spec.relativeDir})`
      );
    }
  }

  const shutdown = (): void => {
    for (const s of servers) {
      s.close();
    }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

if (
  process.argv[1] === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch((e: unknown) => {
    process.stderr.write(
      `previewSites: ${e instanceof Error ? e.message : String(e)}\n`
    );
    process.exitCode = 1;
  });
}
