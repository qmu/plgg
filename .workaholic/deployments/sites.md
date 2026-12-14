---
title: plggpress, plggstrap and plgg-flow sites (manual wrangler deploy)
environment: production
confirmation_method: api-probe
url: https://plggpress.qmu.co.jp/
---

# Deployment: plggpress, plggstrap and plgg-flow sites

Three documentation sites besides the guide, each a Cloudflare Worker that
serves a plggpress build as static assets and answers `/mcp` itself. They are
**deployed by hand** from this host; no workflow publishes them, so they fall
behind `main` until someone deploys (the guide alone deploys on merge, see
`guide.md`).

| Site | Worker | Package | Build | Output |
| --- | --- | --- | --- | --- |
| https://plggpress.qmu.co.jp | `plggpress-site` | `packages/plggpress` | `npm run build:site` | `dist-site/` |
| https://plggstrap.qmu.co.jp | `plggstrap-site` | `packages/plggstrap-example` | `npm run build && npm run build:site` | `dist-site/` |
| https://plgg-flow.qmu.co.jp | `plgg-flow-site` | `packages/plgg-flow-example` | `npm run build` | `dist/` |

Each `wrangler.jsonc` pins the qmu account by `account_id`, so a `wrangler
login` session that sees several accounts still deploys non-interactively.
Wrangler authenticates from that session or `CLOUDFLARE_API_TOKEN`; no
credential is stored in the repo. Each hostname is a custom domain of its
Worker, so wrangler holds the DNS record.

## Procedure

Deploy from a clean checkout of `origin/main` (a deploy is whole-site and
last-writer-wins: an older tree drops what was already shipped):

```sh
git worktree add --detach .worktrees/deploy-sites origin/main
cd .worktrees/deploy-sites
./scripts/npm-install.sh && ./scripts/build.sh   # every package's dist/
(cd packages/plggpress && npm run build:site && npx wrangler deploy)
(cd packages/plggstrap-example && npm run build && npm run build:site && npx wrangler deploy)
(cd packages/plgg-flow-example && npm run build && npx wrangler deploy)
```

Deploy any one site alone by running only its line. A change to the root
`sites.ts` (the joined qmu sites) needs all three, plus the guide (which
redeploys on merge).

## Confirmation

```sh
for h in plggpress plggstrap plgg-flow; do
  B=https://$h.qmu.co.jp
  curl -s -o /dev/null -w "$h home %{http_code}\n" $B/
  curl -sL -o /dev/null -w "$h en %{http_code}\n" $B/en/
  # MCP lists its tools (expect 1)
  curl -s -X POST $B/mcp -H 'Content-Type: application/json' \
    -H 'MCP-Protocol-Version: 2025-11-25' \
    -H 'Accept: application/json, text/event-stream' \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | grep -c search_content
done
```

For a `sites.ts` change, also check the joined list in the CSP:
`curl -sI $B/ | grep -i content-security`.

## Rollback

`npx wrangler rollback` in the site's package directory returns its Worker to
the previous version.

## Confirmations

- **2026-12-14 — `main` at `ed37e1f2`.** All three deployed by hand; first
  deploy since each site fell behind `main`, carrying `handbook.qmu.co.jp` in
  the joined list and dropping `plggmatic.qmu.co.jp`. home and `/en/` 200,
  `/mcp` lists `search_content`, CSP names handbook on all three.
