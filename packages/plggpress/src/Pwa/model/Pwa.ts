import {
  type SoftStr,
  type Option,
  type Result,
  type InvalidError,
  asSoftStr,
  asObj,
  asReadonlyArray,
  forProp,
  forOptionProp,
  cast,
} from "plgg";

/** One icon the installed app may wear. */
export type PwaIcon = Readonly<{
  src: SoftStr;
  sizes: SoftStr;
  type: SoftStr;
  purpose: Option<SoftStr>;
}>;

/**
 * The site as an installable app that still reads
 * offline. Name and description come from the site
 * itself; this adds what only an app needs. With no
 * icons the build draws one from the title's first
 * letter.
 */
export type Pwa = Readonly<{
  shortName: Option<SoftStr>;
  themeColor: Option<SoftStr>;
  backgroundColor: Option<SoftStr>;
  icons: Option<ReadonlyArray<PwaIcon>>;
}>;

export type PwaIconInput = Readonly<{
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}>;

export type PwaInput = Readonly<{
  shortName?: string;
  themeColor?: string;
  backgroundColor?: string;
  icons?: ReadonlyArray<PwaIconInput>;
}>;

export const asPwaIcon = (
  value: unknown,
): Result<PwaIcon, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("src", asSoftStr),
    forProp("sizes", asSoftStr),
    forProp("type", asSoftStr),
    forOptionProp("purpose", asSoftStr),
  );

export const asPwa = (
  value: unknown,
): Result<Pwa, InvalidError> =>
  cast(
    value,
    asObj,
    forOptionProp("shortName", asSoftStr),
    forOptionProp("themeColor", asSoftStr),
    forOptionProp("backgroundColor", asSoftStr),
    forOptionProp(
      "icons",
      asReadonlyArray(asPwaIcon),
    ),
  );
