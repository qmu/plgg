import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  injectGtm,
  GTM_ID,
} from './injectGtm.ts';

const count = (s: string, needle: string) =>
  s.split(needle).length - 1;

test('puts one loader in head and one noscript after body', () => {
  const out = injectGtm(
    '<!doctype html><html><head><meta charset="utf-8"></head><body class="x"><p>a</p></body></html>',
    'plgg.qmu.co.jp'
  );
  assert.equal(count(out, 'gtm.js?id='), 1);
  assert.equal(
    count(out, 'ns.html?id=' + GTM_ID),
    1
  );
  assert.ok(
    out.includes(
      'location.hostname!=="plgg.qmu.co.jp"'
    )
  );
  assert.ok(out.includes('</script></head>'));
  assert.ok(
    out.includes('<body class="x"><noscript>')
  );
});

test('is idempotent', () => {
  const once = injectGtm(
    '<head></head><body></body>',
    'h'
  );
  assert.equal(injectGtm(once, 'h'), once);
});

test('handles a head-less redirect stub', () => {
  const out = injectGtm(
    '<!doctype html><meta charset="utf-8"><a href="/">/</a>',
    'h'
  );
  assert.equal(count(out, 'gtm.js?id='), 1);
  assert.equal(count(out, 'ns.html?id='), 1);
});

test('extends a frame-src policy', () => {
  const out = injectGtm(
    '<head><meta http-equiv="Content-Security-Policy" content="frame-src \'self\' https://a.test"></head><body></body>',
    'h'
  );
  assert.ok(
    out.includes(
      'https://a.test https://www.googletagmanager.com"'
    )
  );
});
