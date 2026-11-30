import { type SoftStr } from "plgg";
import { chromeLinkMarkClass } from "plggmatic/Meta/model/classHooks";
import {
  type Html,
  svg,
  path,
  attr,
  class_,
} from "plgg-view";

/** The outside services a chrome link can wear the mark
 * of. */
export type BrandName = "github";

// GitHub's mark (the Octocat silhouette), one
// `currentColor` fill so it takes the link's ink and
// flips with the theme like text.
const GITHUB_D: SoftStr =
  "M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3";

const marks: Readonly<
  Record<BrandName, SoftStr>
> = {
  github: GITHUB_D,
};

/**
 * The mark of an outside service, for a chrome link
 * (`chromeLinkClass`) that leaves the screen. Decorative:
 * the link carries the service's name as its aria-label.
 */
export const brandMark = (
  name: BrandName,
): Html<never, "svg"> =>
  svg(
    [
      class_(chromeLinkMarkClass),
      attr("viewBox", "0 0 24 24"),
      attr("fill", "currentColor"),
      attr("aria-hidden", "true"),
    ],
    [path([attr("d", marks[name])], [])],
  );
