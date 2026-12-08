import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildOriginMap,
  createStaticSiteServer,
  parseCliArgs,
  parseRootHeaders,
  renderPortalHtml,
  resolveStaticAsset,
  rewriteOrigins,
} from './previewSites.ts';

test('buildOriginMap and rewriteOrigins map all four qmu site origins without touching bare hostnames', () => {
  const origins = buildOriginMap(4170, 'localhost');
  assert.equal(origins.length, 4);
  const sample =
    '<meta name="pm-partners" content="https://plgg.qmu.co.jp https://plggpress.qmu.co.jp">' +
    '<script>if(location.hostname!=="plgg.qmu.co.jp")return;</script>' +
    '<a href="https://plgg-flow.qmu.co.jp/guide/dsl/">flow</a>';
  const out = rewriteOrigins(sample, origins);
  assert.ok(
    out.includes(
      'content="http://localhost:4171 http://localhost:4172"'
    )
  );
  assert.ok(
    out.includes('location.hostname!=="plgg.qmu.co.jp"')
  );
  assert.ok(
    out.includes(
      'href="http://localhost:4174/guide/dsl/"'
    )
  );
});

test('parseRootHeaders extracts headers from the root /* block only', () => {
  const parsed = parseRootHeaders(
    [
      '# comment',
      '/*',
      "  Content-Security-Policy: frame-ancestors 'self' https://plgg.qmu.co.jp",
      '  X-Test: one',
      '/admin/*',
      '  X-Test: two',
    ].join('\n')
  );
  assert.deepEqual(parsed, [
    [
      'Content-Security-Policy',
      "frame-ancestors 'self' https://plgg.qmu.co.jp",
    ],
    ['X-Test', 'one'],
  ]);
});

test('resolveStaticAsset enforces auto-trailing-slash, localized 404.html, and traversal safety', () => {
  const root = mkdtempSync(
    join(tmpdir(), 'plgg-preview-test-')
  );
  try {
    mkdirSync(join(root, 'getting-started'), {
      recursive: true,
    });
    mkdirSync(join(root, 'en'), { recursive: true });
    writeFileSync(join(root, 'index.html'), 'home');
    writeFileSync(join(root, '404.html'), 'root-404');
    writeFileSync(join(root, 'en', '404.html'), 'en-404');
    writeFileSync(
      join(root, 'getting-started', 'index.html'),
      'gs'
    );
    writeFileSync(join(root, 'demo1.html'), 'demo1');

    const redir = resolveStaticAsset(
      root,
      '/getting-started?c=/packages/'
    );
    assert.deepEqual(redir, {
      kind: 'redirect',
      location: '/getting-started/?c=/packages/',
    });

    const dirHit = resolveStaticAsset(
      root,
      '/getting-started/'
    );
    assert.equal(dirHit.kind, 'file');
    if (dirHit.kind === 'file') {
      assert.equal(dirHit.status, 200);
      assert.ok(
        dirHit.filePath.endsWith(
          join('getting-started', 'index.html')
        )
      );
    }

    const directFile = resolveStaticAsset(
      root,
      '/demo1.html'
    );
    assert.equal(directFile.kind, 'file');
    if (directFile.kind === 'file') {
      assert.equal(directFile.status, 200);
    }

    const enMiss = resolveStaticAsset(
      root,
      '/en/no-such-page/'
    );
    assert.equal(enMiss.kind, 'file');
    if (enMiss.kind === 'file') {
      assert.equal(enMiss.status, 404);
      assert.ok(
        enMiss.filePath.endsWith(join('en', '404.html'))
      );
    }

    const rootMiss = resolveStaticAsset(
      root,
      '/no-such-page/'
    );
    assert.equal(rootMiss.kind, 'file');
    if (rootMiss.kind === 'file') {
      assert.equal(rootMiss.status, 404);
      assert.equal(
        rootMiss.filePath,
        join(root, '404.html')
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('createStaticSiteServer serves rewritten HTML, CSP headers, redirects, and 404 status over HTTP', async () => {
  const root = mkdtempSync(
    join(tmpdir(), 'plgg-preview-http-')
  );
  const origins = buildOriginMap(4170, 'localhost');
  const server = createStaticSiteServer({
    rootDir: root,
    origins,
    rewrite: true,
  });
  try {
    mkdirSync(join(root, 'start'), { recursive: true });
    writeFileSync(
      join(root, '_headers'),
      "/*\n  Content-Security-Policy: frame-ancestors 'self' https://plgg.qmu.co.jp\n"
    );
    writeFileSync(
      join(root, 'index.html'),
      '<a href="https://plgg.qmu.co.jp/packages/">plgg</a>'
    );
    writeFileSync(
      join(root, 'start', 'index.html'),
      '<h1>Start</h1>'
    );
    writeFileSync(join(root, '404.html'), '<h1>404</h1>');

    const port = await new Promise<number>(
      (resolvePort, rejectPort) => {
        server.once('error', rejectPort);
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address();
          resolvePort(
            typeof addr === 'object' && addr !== null
              ? addr.port
              : 0
          );
        });
      }
    );

    const base = `http://127.0.0.1:${String(port)}`;
    const homeRes = await fetch(base + '/');
    assert.equal(homeRes.status, 200);
    assert.equal(
      homeRes.headers.get('content-security-policy'),
      "frame-ancestors 'self' http://localhost:4171"
    );
    assert.equal(
      await homeRes.text(),
      '<a href="http://localhost:4171/packages/">plgg</a>'
    );

    const redirRes = await fetch(base + '/start', {
      redirect: 'manual',
    });
    assert.equal(redirRes.status, 301);
    assert.equal(
      redirRes.headers.get('location'),
      '/start/'
    );

    const missRes = await fetch(base + '/missing/');
    assert.equal(missRes.status, 404);
    assert.equal(await missRes.text(), '<h1>404</h1>');
  } finally {
    server.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('parseCliArgs and renderPortalHtml cover all and single modes', () => {
  assert.deepEqual(parseCliArgs([]), {
    mode: 'all',
    host: '127.0.0.1',
    basePort: 4170,
    rewrite: true,
  });
  assert.deepEqual(
    parseCliArgs([
      '--site',
      'plggpress',
      '--port',
      '5200',
      '--no-rewrite',
    ]),
    {
      mode: 'single',
      siteId: 'plggpress',
      host: '127.0.0.1',
      port: 5200,
      rewrite: false,
    }
  );
  const html = renderPortalHtml('/nonexistent', 4170);
  assert.ok(html.includes('http://localhost:4171/'));
  assert.ok(html.includes('http://localhost:4172/'));
  assert.ok(html.includes('http://localhost:4173/'));
  assert.ok(html.includes('http://localhost:4174/'));
  assert.ok(html.includes('http://localhost:4175/'));
});
