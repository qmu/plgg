// Public documentation sites joined by columns. A hosted reader may
// open pages from its partners, and a publisher allows JSON reads from
// its embedders. Keep both directions explicit in each site's policy.
export const qmuSites: readonly string[] = [
  "https://qmu.co.jp",
  "https://handbook.qmu.co.jp",
  "https://plgg.qmu.co.jp",
  "https://plggpress.qmu.co.jp",
  "https://plggstrap.qmu.co.jp",
  "https://plgg-flow.qmu.co.jp",
  "https://hrns.qmu.co.jp",
  "https://research.qmu.co.jp",
];

/** The sites a site is joined to: all of them but itself. */
export const joinedTo = (
  self: string,
): Readonly<{
  partners: readonly string[];
  embedders: readonly string[];
}> => ({
  partners: qmuSites.filter((s) => s !== self),
  embedders: qmuSites.filter((s) => s !== self),
});
