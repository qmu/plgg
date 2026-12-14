/**
 * The edge entry: what a static site's Worker imports to
 * answer `/mcp` itself. Fetch and Web Crypto only — no
 * Node built-in, no file, no database.
 */
export {
  edgeMcp,
  type EdgeMcpConfig,
  type PublicRow,
} from "plgg-cms/public/edgeServer";
export {
  docsWorker,
  publicRowsOf,
  isPublicRow,
  type DocsWorkerConfig,
} from "plgg-cms/public/docsWorker";
export {
  isPaneAssetPath,
  paneAssetFetch,
} from "plgg-cms/public/paneAssetFetch";

export {
  publicBundleOf,
  type PublicBundle,
  type DataRow,
  type DataCollection,
} from "plgg-cms/public/dataBundle";
export {
  type BundledSkill,
  type SkillFile,
  type SkillFrontmatter,
  type SkillResourceManifest,
  type SkillDescriptor,
  asSkillBundle,
} from "plgg-mcp";
