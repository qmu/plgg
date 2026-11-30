import {
  watch,
  statSync,
  type FSWatcher,
} from "node:fs";
import { type Server } from "node:http";
import {
  guardDevRequests,
  loopbackHosts,
} from "plggpress/framework/DevServer/usecase/guardDevRequests";
import { unbase } from "plggpress/Href/usecase/href";
import { type AddressInfo } from "node:net";
import {
  type SoftStr,
  type Option,
  type Defect,
  type Result,
  type PromisedResult,
  ok,
  none,
  proc,
  pipe,
  isSome,
  fromNullable,
  matchOption,
} from "plgg";
import { type KeyMinter } from "plgg-kit";
import {
  type Fetch,
  type ConfigLoadError,
  toFetch,
  get,
  post,
} from "plggpress/framework";
import {
  type SsgError,
  discoverPaths,
} from "plggpress/framework/ssg";
import {
  type ServeOptions,
  serve,
} from "plgg-server/node";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import { loadConfig } from "plggpress/Config/usecase/loadConfig";
import {
  type ReloadHub,
  makeReloadHub,
} from "plggpress/framework/DevServer/usecase/reloadHub";
import { devWeb } from "plggpress/framework/DevServer/usecase/devWeb";
import { PATCH_PATH } from "plggpress/framework/DevServer/model/PatchProtocol";
import { patchWeb } from "plggpress/framework/DevServer/node/patchWeb";
import {
  VOICE_HEALTH_PATH,
  VOICE_SESSION_PATH,
  VOICE_MODULE_PATH,
} from "plggpress/framework/DevServer/model/VoiceProtocol";
import { openDocReader } from "plggpress/framework/DevServer/node/openDoc";
import { voiceModuleWeb } from "plggpress/framework/DevServer/node/voiceModuleWeb";
import {
  voiceHealthHandler,
  voiceSessionHandler,
} from "plggpress/framework/DevServer/usecase/voiceWeb";

// The DEV-ONLY node edge: the persistent, plggpress-owned
// server surface for `plggpress dev`. It is the effectful
// counterpart to the pure `devWeb`/`reloadHub` — it opens a
// socket, watches source paths, and pushes reloads over the
// hub. There is no logic here to unit-test in isolation; the
// surface is proven by the start → connect → edit → reload
// integration spec beside this file. Kept OFF the production
// `build` path entirely, so the reload client never ships.

/** What `plggpress dev`'s persistent surface needs to run. */
import { type Part } from "plggpress/SiteConfig/usecase/diagramFence";
export type DevServerOptions = Readonly<{
  parts?: readonly Part[];
  allowedHosts?: readonly SoftStr[];
  /** The content root the router reads pages from. */
  contentDir: SoftStr;
  /** The `site.config` path, loaded once at startup. */
  configPath: SoftStr;
  /** The deploy base the render path is base-aware against. */
  base: SoftStr;
  /** Source paths whose changes push a reload frame. */
  watch: ReadonlyArray<SoftStr>;
  /** The port to bind (`0` for an ephemeral test port). */
  port: number;
  /**
   * The voice assistant's ephemeral-key minter, or `None`
   * when the operator holds no `OPENAI_API_KEY`. INJECTED —
   * the surface itself never reads the environment — and
   * `None` keeps the whole assistant dark: the mint route
   * answers an honest 404 and no client is offered.
   */
  voice: Option<KeyMinter>;
}>;

/** A running dev surface: its address, plus deterministic teardown. */
export type DevServerHandle = Readonly<{
  /** The origin the server is listening on. */
  url: SoftStr;
  /** The bound port (resolved even when `0` was requested). */
  port: number;
  /** Push a reload to every connected client (edit bridge seam). */
  reload: () => void;
  /** Close watchers, end every channel, and stop the server. */
  close: () => Promise<void>;
}>;

// The bound TCP port of a listening server. `address()` is a
// union only because a Unix-socket server returns a string;
// an IP-bound dev server always yields the numeric port.
const portOf = (server: Server): number =>
  pipe(
    fromNullable(server.address()),
    matchOption<string | AddressInfo, number>(
      () => 0,
      (addr: string | AddressInfo): number =>
        typeof addr === "object" ? addr.port : 0,
    ),
  );

// Watch one source path, notifying the hub on any change.
// Recursive for a directory (the content tree); a plain watch
// for a file (the config). A path that does not exist is
// simply not watched — never a throw.
const watchPath = (
  path: SoftStr,
  hub: ReloadHub,
): ReadonlyArray<FSWatcher> => {
  try {
    const recursive =
      statSync(path).isDirectory();
    return [
      watch(path, { recursive }, () =>
        hub.notify(),
      ),
    ];
  } catch {
    return [];
  }
};

const startWatchers = (
  paths: ReadonlyArray<SoftStr>,
  hub: ReloadHub,
): ReadonlyArray<FSWatcher> =>
  paths.flatMap(
    (p: SoftStr): ReadonlyArray<FSWatcher> =>
      watchPath(p, hub),
  );

// The dev server disables the request/socket timeouts the
// production adapter enforces: an SSE reload channel is
// intentionally long-lived, so a 30s request cap would drop
// it. Dev-only; the served `build`/`serve` surfaces keep
// their hardening.
const DEV_SERVE_OPTIONS = (
  port: number,
  localOnly: boolean,
): ServeOptions => ({
  port,
  ...(localOnly ? { hostname: "127.0.0.1" } : {}),
  requestTimeoutMs: 0,
  socketTimeoutMs: 0,
});

// Bind the server, start the watchers, and resolve a handle.
const listen = (
  opts: DevServerOptions,
  handler: Fetch,
  localOnly: boolean,
  hub: ReloadHub,
): Promise<Result<DevServerHandle, Defect>> =>
  new Promise((resolve) => {
    const server: Server = serve(
      DEV_SERVE_OPTIONS(opts.port, localOnly),
      () => {
        const watchers = startWatchers(
          opts.watch,
          hub,
        );
        const port = portOf(server);
        resolve(
          ok({
            url: `http://${localOnly ? "127.0.0.1" : "localhost"}:${port}`,
            port,
            reload: (): void => hub.notify(),
            close: (): Promise<void> =>
              new Promise((done) => {
                for (const w of watchers) {
                  w.close();
                }
                hub.close();
                server.closeAllConnections();
                server.close(() => done());
              }),
          }),
        );
      },
    )(handler);
  });

/**
 * Start `plggpress dev`'s persistent surface: load the config
 * once, discover the routes, and serve the render path
 * wrapped with the plggpress-owned live-reload channel. On
 * success the returned handle carries the bound origin and a
 * `close` that tears everything down deterministically.
 *
 * The channel SURVIVES a rebuild because this process holds
 * the {@link ReloadHub} for its whole lifetime: a content
 * edit fires a watcher, which pushes a reload frame down every
 * open stream without dropping it — the browser re-fetches and
 * the shared render path reads the edited file fresh.
 * Config/discovery failures stay on the typed `Result`
 * channel (never a throw), so a bad config fails startup
 * loudly rather than crashing the socket.
 */
export const startDevServer = (
  opts: DevServerOptions,
): PromisedResult<
  DevServerHandle,
  ConfigLoadError | SsgError | Defect
> =>
  proc(
    loadConfig(opts.configPath),
    (config: SiteConfig) =>
      proc(
        discoverPaths(opts.contentDir),
        (
          paths: ReadonlyArray<SoftStr>,
        ): Promise<
          Result<DevServerHandle, Defect>
        > => {
          const hub = makeReloadHub();
          const known = new Set(
            paths.flatMap((path) => [
              path,
              path.replace(/\/$/, ""),
            ]),
          );
          const readDoc = openDocReader(
            opts.contentDir,
          );

          const hosts =
            opts.allowedHosts ??
            config.dev.allowedHosts;
          const localOnly = hosts.every((host) =>
            loopbackHosts.includes(
              host.toLowerCase(),
            ),
          );
          // The reload surface (devWeb), the live-edit bridge
          // (a POST to PATCH_PATH writes the source and pushes
          // a reload down the same hub), and the voice seam
          // (health + the one key-bearing mint route, dark
          // without an operator key).
          const handler = toFetch(
            pipe(
              devWeb(
                opts.contentDir,
                config,
                opts.base,
                paths,
                hub,
                isSome(opts.voice),
                opts.parts,
              ),
              post(
                PATCH_PATH,
                patchWeb(opts.contentDir, hub),
              ),
              get(
                VOICE_HEALTH_PATH,
                voiceHealthHandler(opts.voice),
              ),
              post(
                VOICE_SESSION_PATH,
                voiceSessionHandler(
                  opts.voice,
                  (path) => {
                    const route = unbase(
                      opts.base,
                    )(path);
                    return route.startsWith(
                      "/",
                    ) && known.has(route)
                      ? readDoc(route)
                      : Promise.resolve(none());
                  },
                  // the site's OWN routes: the assistant
                  // selects among these, so it cannot name
                  // a page that does not exist
                  paths,
                ),
              ),
              get(
                VOICE_MODULE_PATH,
                voiceModuleWeb(),
              ),
            ),
          );
          return listen(
            opts,
            guardDevRequests(hosts, handler),
            localOnly,
            hub,
          );
        },
      ),
  );
