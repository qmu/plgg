import { type SoftStr } from "plgg";
import {
  panePageFile,
  paneSiteFile,
} from "plggstrap";

export const isPaneFilename = (
  name: SoftStr,
): boolean =>
  name.toLowerCase() === paneSiteFile ||
  name.toLowerCase() === panePageFile;

export const paneHeaders = (
  embedders: ReadonlyArray<SoftStr>,
): SoftStr =>
  "/*\n  Content-Security-Policy: frame-ancestors 'self' " +
  embedders.join(" ") +
  "\n\n" +
  "/*.pane.json\n  Cache-Control: private, no-cache\n" +
  "  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n  Vary: Origin\n";

const couldMatchPane = (
  pattern: SoftStr,
): boolean => {
  const last = pattern.slice(
    pattern.lastIndexOf("/") + 1,
  );
  if (!last) return false;
  const suffix = last.slice(
    last.lastIndexOf("*") + 1,
  );
  return (
    last.includes(":") ||
    (last.includes("*")
      ? [paneSiteFile, panePageFile].some(
          (file) => file.endsWith(suffix),
        )
      : isPaneFilename(last))
  );
};

export const conflictingPaneHeader = (
  content: SoftStr,
): SoftStr => {
  // Header operations are order-sensitive, including unsets.
  let pattern = "";
  for (const line of content.split(/\r?\n/)) {
    const entry = line.trim();
    if (!entry || entry.startsWith("#")) continue;
    if (
      entry.startsWith("/") ||
      /^https?:\/\//i.test(entry)
    ) {
      pattern = entry;
      continue;
    }
    const name = entry
      .replace(/^!\s*/, "")
      .split(":")[0]
      ?.toLowerCase();
    if (
      name === "content-security-policy" &&
      /frame-ancestors/i.test(entry)
    )
      return entry;
    if (
      couldMatchPane(pattern) &&
      (name?.startsWith("access-control-") ||
        [
          "cache-control",
          "vary",
          "x-content-type-options",
          "x-robots-tag",
          "content-security-policy",
        ].some((key) => key === name))
    )
      return entry;
  }
  return "";
};
