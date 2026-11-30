import { statSync } from "node:fs";
import {
  open,
  rename,
  unlink,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  markdownFile,
  readMarkdownFile,
} from "plggpress/vendors/node/markdownFile";
import {
  type SoftStr,
  type Result,
  type InvalidError,
  type PromisedResult,
  ok,
  isErr,
  pipe,
  tryCatch,
  matchResult,
  invalidError,
} from "plgg";
import {
  type Handler,
  type Context,
  type HttpResponse,
  type HttpError,
  jsonResponse,
  statusOf,
} from "plggpress/framework";
import { type ReloadHub } from "plggpress/framework/DevServer/usecase/reloadHub";
import {
  type EditOp,
  type EditError,
  applyEdits,
} from "plggpress/framework/DevServer/usecase/editDoc";
import {
  type EditPathError,
  resolveEditPath,
} from "plggpress/framework/DevServer/usecase/editPath";
import {
  type PatchRequest,
  asPatchRequest,
} from "plggpress/framework/DevServer/model/PatchProtocol";

// The DEV-ONLY live-edit bridge, PROMOTED from PoC 4b's
// proven confined write seam (that PoC package has since
// been deleted; its verdict is in the archive): a POST of
// `{path, edits}` patches the open markdown source on disk
// and pushes a reload down the plggpress-owned channel, so
// the rendered page hot-reloads in place while the SSE
// session stays connected. Defense-in-depth on the path: the
// pure `resolveEditPath` guard (lexical authorization) runs
// first, then this fs boundary adds a realpath-containment
// layer (symlink escape). The apply is the pure `applyEdits`
// (only the located spans change, never a whole-file
// rewrite), and the write is temp+rename so a reader never
// sees a torn file. Kept OFF the production `build` path — a
// static site has no writable seam.

// A rejection or an acceptance is always a normal HTTP
// response (a typed report body), never an `HttpError`: the
// handler answers every outcome on the `ok` channel.
const done = (
  res: HttpResponse,
): PromisedResult<HttpResponse, HttpError> =>
  Promise.resolve(ok(res));

const reject = (
  status: number,
  message: SoftStr,
): HttpResponse =>
  jsonResponse(
    { error: message },
    statusOf(status),
  );

const accepted = (path: SoftStr): HttpResponse =>
  jsonResponse(
    { path, applied: true },
    statusOf(200),
  );

const parseJson = (
  raw: SoftStr,
): Result<unknown, InvalidError> =>
  tryCatch(
    (t: SoftStr): unknown => JSON.parse(t),
    (cause): InvalidError =>
      invalidError({
        message: "body is not JSON",
        cause,
      }),
  )(raw);

// Write the new text atomically (temp + rename), push a
// reload, and answer. The watcher on the content dir also
// fires on this write; the reload is idempotent, so a double
// frame is harmless.
const commit = async (
  hub: ReloadHub,
  rel: SoftStr,
  target: SoftStr,
  newText: SoftStr,
): PromisedResult<HttpResponse, HttpError> => {
  try {
    // Reserve a fresh sibling exclusively. Cleanup owns only the
    // file descriptor and name created by this invocation.
    const tmp = join(
      dirname(target),
      ".plggpress-" + crypto.randomUUID(),
    );
    const file = await open(
      tmp,
      "wx",
      statSync(target).mode & 0o777,
    );
    try {
      try {
        await file.writeFile(newText, "utf8");
      } finally {
        await file.close();
      }
      await rename(tmp, target);
    } catch (cause) {
      await unlink(tmp);
      throw cause;
    }
    hub.notify();
    return ok(accepted(rel));
  } catch {
    return ok(
      reject(500, `couldn't write ${rel}`),
    );
  }
};

const writePatch = (
  contentDir: SoftStr,
  hub: ReloadHub,
  rel: SoftStr,
  editing: Set<SoftStr>,
  edits: ReadonlyArray<EditOp>,
): PromisedResult<HttpResponse, HttpError> => {
  const candidate = join(contentDir, rel);
  const file = markdownFile(
    contentDir,
    candidate,
  );
  if (isErr(file))
    return done(
      file.content === "outside"
        ? reject(
            400,
            "the edit target is outside the Markdown content boundary",
          )
        : reject(
            404,
            `${rel} not found in the content root`,
          ),
    );
  const target = file.content;
  if (editing.has(target))
    return done(
      reject(
        409,
        "another edit is in progress; retry the patch",
      ),
    );
  editing.add(target);
  return readMarkdownFile(contentDir, target)
    .then(
      (text) =>
        pipe(
          applyEdits(text, edits),
          matchResult(
            (e: EditError) =>
              done(
                reject(
                  422,
                  `couldn't apply the edit to ${rel} — ${e.message}`,
                ),
              ),
            (newText: SoftStr) =>
              commit(hub, rel, target, newText),
          ),
        ),
      () =>
        done(
          reject(
            404,
            `${rel} not found in the content root`,
          ),
        ),
    )
    .finally(() => editing.delete(target));
};

/**
 * The dev-server live-edit endpoint's handler: decode the
 * `{path, edits}` body, authorize the path (lexical + fs
 * containment), apply the granular edits to the source `*.md`,
 * write atomically, and push a reload. Every refusal is a
 * typed JSON report with a named reason and the right status
 * (400 shape/authz, 404 missing, 409 busy, 422 unapplicable edit, 500
 * write) — the boundary is checked, never a throw.
 */
export const patchWeb = (
  contentDir: SoftStr,
  hub: ReloadHub,
): Handler => {
  const editing = new Set<SoftStr>();
  return (
    c: Context,
  ): PromisedResult<HttpResponse, HttpError> =>
    pipe(
      parseJson(c.req.body),
      matchResult(
        (): PromisedResult<
          HttpResponse,
          HttpError
        > =>
          done(
            reject(
              400,
              "the patch body is not JSON — send {path, edits}",
            ),
          ),
        (
          json: unknown,
        ): PromisedResult<
          HttpResponse,
          HttpError
        > =>
          pipe(
            asPatchRequest(json),
            matchResult(
              (
                e: InvalidError,
              ): PromisedResult<
                HttpResponse,
                HttpError
              > =>
                done(
                  reject(
                    400,
                    `the patch body has an unexpected shape: ${e.content.message}`,
                  ),
                ),
              (
                request: PatchRequest,
              ): PromisedResult<
                HttpResponse,
                HttpError
              > =>
                pipe(
                  resolveEditPath(request.path),
                  matchResult(
                    (
                      refusal: EditPathError,
                    ): PromisedResult<
                      HttpResponse,
                      HttpError
                    > =>
                      done(
                        reject(
                          400,
                          `couldn't patch ${request.path} — ${refusal.message}`,
                        ),
                      ),
                    (
                      rel: SoftStr,
                    ): PromisedResult<
                      HttpResponse,
                      HttpError
                    > =>
                      writePatch(
                        contentDir,
                        hub,
                        rel,
                        editing,
                        request.edits,
                      ),
                  ),
                ),
            ),
          ),
      ),
    );
};
