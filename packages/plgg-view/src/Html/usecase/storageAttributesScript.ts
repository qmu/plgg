import { isSafeAttrName, safeAttrValue } from "plgg-view/Html/usecase/escape";

/** Inline script source to apply a stored preference before the first paint.
 * Use the returned source in a script element; arbitrary preference strings
 * are serialized as data and cannot terminate the element.
 */
export const storageAttributesScript = (
  key: string,
  values: Readonly<Record<string, Readonly<Record<string, string | null>>>>,
): string => {
  const styles = Object.entries(values).map(([value, attrs]) => [
    value,
    Object.entries(attrs)
      .filter(([name]) => isSafeAttrName(name))
      .map(([name, content]) => [name, content === null ? null : safeAttrValue(name, content)]),
  ]);
  const json = (data: unknown): string =>
    JSON.stringify(data).replace(/</g, "\\u003c");
  return `(()=>{let value;try{value=localStorage.getItem(${json(key)})}catch{return}const match=${json(styles)}.find(([stored])=>stored===value);if(!match)return;for(const [name,content] of match[1]){if(content===null)document.documentElement.removeAttribute(name);else document.documentElement.setAttribute(name,content)}})();`;
};
