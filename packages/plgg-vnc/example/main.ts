import {
  fromNullable,
  mapOption,
  pipe,
} from "plgg";
import { kitCss } from "plggstrap";
import { defaultTheme } from "plggstrap/style";
import {
  englishLabels,
  japaneseLabels,
  mountVncViewer,
} from "plgg-vnc/viewer";

// The whole of what an app writes in the browser: the
// stylesheet, and the viewer pointed at its bridge.
const style = document.createElement("style");
style.textContent = kitCss(defaultTheme);
document.head.append(style);

const query = new URLSearchParams(
  location.search,
);

pipe(
  fromNullable(document.getElementById("viewer")),
  mapOption((root: HTMLElement) =>
    mountVncViewer({
      url: (target) =>
        `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/vnc?target=${encodeURIComponent(target)}`,
      target: query.get("target") ?? "",
      labels:
        query.get("lang") === "ja"
          ? japaneseLabels
          : englishLabels,
    })(root),
  ),
);
