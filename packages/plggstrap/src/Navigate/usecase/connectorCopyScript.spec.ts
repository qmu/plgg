import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { connectorCopyInitScript } from "plggstrap/Navigate/usecase/connectorCopyScript";
import {
  toasterClass,
  toastToneClass,
  connectorCopyClass,
} from "plggstrap/Meta/model/classHooks";

test("connectorCopyInitScript copies into the framework's toast", () =>
  all([
    check(
      connectorCopyInitScript.includes(
        connectorCopyClass,
      ),
      toBe(true),
    ),
    check(
      connectorCopyInitScript.includes(
        toasterClass,
      ),
      toBe(true),
    ),
    check(
      connectorCopyInitScript.includes(
        toastToneClass("success"),
      ),
      toBe(true),
    ),
    check(
      connectorCopyInitScript.includes(
        "</script",
      ),
      toBe(false),
    ),
  ]));
