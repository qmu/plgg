import {
  all,
  check,
  test,
  toBe,
  okThen,
} from "plgg-test";
import {
  checkPaneAddresses,
  paneAddressOf,
} from "plggpress/Pane/usecase/emitPaneJson";
import { conflictingPaneHeader } from "plggpress/Pane/usecase/paneHeaders";

test("pane asset keys are unbased physical paths while the public path encodes each segment", () =>
  all([
    check(
      paneAddressOf("/", "/"),
      okThen((value) =>
        all([
          check(
            value.key,
            toBe("index.pane.json"),
          ),
          check(value.route, toBe("/")),
        ]),
      ),
    ),
    check(
      paneAddressOf("/en/", "/chapter/日本 語/"),
      okThen((value) =>
        all([
          check(
            value.key,
            toBe(
              "chapter/日本 語/index.pane.json",
            ),
          ),
          check(
            value.route,
            toBe(
              "/en/chapter/%E6%97%A5%E6%9C%AC%20%E8%AA%9E/",
            ),
          ),
        ]),
      ),
    ),
    ...[
      "//outside/",
      "/../",
      "/a//b/",
      "/a%2Fb/",
      "/a#b",
      "/a\\b/",
      "/bad\uD800/",
    ].map((path) =>
      check(
        paneAddressOf("/en/", path).__tag,
        toBe("Err"),
      ),
    ),
    check(
      checkPaneAddresses("/en/")(["/a/", "/a"])
        .__tag,
      toBe("Err"),
    ),
    check(
      checkPaneAddresses("/en/")(["/A/", "/a/"])
        .__tag,
      toBe("Err"),
    ),
  ]));

test("pane header policy detects conflicting inherited additions and removals", () =>
  all([
    check(
      conflictingPaneHeader(
        "/*\n  Access-Control-Allow-Origin: *\n",
      ),
      toBe("Access-Control-Allow-Origin: *"),
    ),
    check(
      conflictingPaneHeader(
        "/en/*\n  ! Cache-Control",
      ),
      toBe("! Cache-Control"),
    ),
    check(
      conflictingPaneHeader(
        "/assets/*.js\n  Cache-Control: public, max-age=60",
      ),
      toBe(""),
    ),
    check(
      conflictingPaneHeader(
        "/en/\n  Content-Security-Policy: frame-ancestors 'none'",
      ),
      toBe(
        "Content-Security-Policy: frame-ancestors 'none'",
      ),
    ),
  ]));
