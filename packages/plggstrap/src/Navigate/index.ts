/**
 * The plggstrap Navigate module: the strip's SCREEN STATE
 * and how a URL carries it. A composition is an ordered
 * list of `(route, optional highlighted span)` — one
 * concept for a strip you walked into by following links
 * and a strip something assembled for you, because they
 * are the same object.
 *
 * The framework owns this because the framework emits the
 * strip: a product renders columns, it does not decide
 * what a column IS or how a strip is addressed.
 */
export {
  type Column,
  type Composition,
  columnOf,
  columnWithSpan,
  soloComposition,
  columnsOf,
} from "plggstrap/Navigate/model/Composition";
export {
  restParam,
  spanParam,
  entrySeparator,
  fieldSeparator,
  escapeChar,
  decodeComposition,
  compositionQuery,
  compositionHref,
} from "plggstrap/Navigate/usecase/compositionUrl";
export {
  stripAttr,
  columnAttr,
  spanAttr,
  navHookName,
  partnersMeta,
  embeddersMeta,
  embedParam,
  embeddedAttr,
  frameClass,
  strip,
  documentColumn,
} from "plggstrap/Navigate/model/marker";
export {
  navigationInitScript,
  injectNavigationScript,
} from "plggstrap/Navigate/usecase/navigationScript";
export {
  type Trail,
  type TrailResolver,
  type TrailColumn,
  resolveTrail,
  settledTrail,
  foldTrail,
  stepFrom,
  restep,
} from "plggstrap/Navigate/model/Trail";
export {
  type StepCodec,
  trailParam,
  stepSeparator,
  encodeTrail,
  decodeTrail,
  trailQuery,
  printSteps,
  parseSteps,
} from "plggstrap/Navigate/usecase/trailUrl";
export { carouselInitScript } from "plggstrap/Navigate/usecase/carouselScript";
export { codeCopyInitScript } from "plggstrap/Navigate/usecase/codeCopyScript";
export { connectorCopyInitScript } from "plggstrap/Navigate/usecase/connectorCopyScript";
export {
  type PaneConstants,
  type PaneGroup,
  type PaneGroupElement,
  type PaneIslandKind,
  type PaneItem,
  type PaneLanguage,
  type PaneLink,
  type PaneNode,
  type PanePage,
  type PanePager,
  type PaneSite,
  type PaneTheme,
  type PaneThemeScheme,
  type PaneTone,
  paneConstants,
  paneFormatVersion,
  paneGroupElements,
  panePageBytes,
  panePageFile,
  paneSiteBytes,
  paneSiteFile,
} from "plggstrap/Navigate/model/PaneJson";
export {
  asPanePage,
  asPaneSite,
  makePaneCodec,
} from "plggstrap/Navigate/usecase/asPaneJson";
export {
  type PanePageLocation,
  type PaneSiteBinding,
  makePaneUrls,
  panePageUrlOf,
  rebasePartnerUrl,
} from "plggstrap/Navigate/usecase/rebasePartnerUrl";

export {
  paneKeepClasses,
  paneRendererScript,
  partnerPaneRenderer,
} from "plggstrap/Navigate/usecase/renderPartnerPane";
export {
  type PartnerPage,
  paneFetcherScript,
  partnerPageFetcher,
} from "plggstrap/Navigate/usecase/fetchPartnerPage";
