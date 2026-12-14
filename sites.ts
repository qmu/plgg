// Public documentation sites joined by columns. A hosted reader may
// open pages from its partners, and a publisher allows JSON reads from
// its embedders. Keep both directions explicit in each site's policy.
export const qmuSites: readonly string[] = [
  'https://qmu.co.jp',
  'https://handbook.qmu.co.jp',
  'https://plgg.qmu.co.jp',
  'https://plggpress.qmu.co.jp',
  'https://plggstrap.qmu.co.jp',
  'https://plgg-flow.qmu.co.jp',
  'https://hrns.qmu.co.jp',
  'https://research.qmu.co.jp',
];

/** The sites a site is joined to: all of them but itself. */
export const joinedTo = (
  self: string
): Readonly<{
  partners: readonly string[];
  embedders: readonly string[];
  footerLink: Readonly<{
    text: string;
    link: string;
  }>;
}> => ({
  partners: qmuSites.filter((s) => s !== self),
  embedders: qmuSites.filter((s) => s !== self),
  // every joined site leads home to qmu.co.jp from the
  // foot of its sidebar, above the copyright
  footerLink: qmuHome,
});

/** The link back to qmu.co.jp at the foot of each sidebar. */
export const qmuHome: Readonly<{
  text: string;
  link: string;
}> = {
  text: 'qmu.co.jp',
  link: 'https://qmu.co.jp/',
};
