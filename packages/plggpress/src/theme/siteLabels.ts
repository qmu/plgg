import {
  getOr,
  fromNullable,
  none,
  type Option,
  type SoftStr,
} from "plgg";
import {
  type Language,
  type SiteConfig,
} from "plggpress/SiteConfig/model/SiteConfig";
import { samePath } from "plggpress/Href/usecase/href";

export const siteLanguages = (
  config: SiteConfig,
): ReadonlyArray<Language> =>
  getOr<ReadonlyArray<Language>>([])(
    config.languages ?? none(),
  );

export const siteLanguage = (
  config: SiteConfig,
): Option<Language> =>
  fromNullable(
    siteLanguages(config).find((language) =>
      samePath("/")(language.base, config.base),
    ),
  );

export const homeLabelFor = (
  config: SiteConfig,
): Option<SoftStr> => {
  const language = siteLanguage(config);
  return language.__tag === "Some"
    ? (language.content.homeLabel ?? none())
    : none();
};
