import {
  test,
  check,
  toBe,
  all,
} from "plgg-test";
import * as columns from "plggmatic/columnsEntry";
import {
  shareClass,
  spanTwoClass,
  shareInsetVar,
} from "plggmatic/Meta/model/classHooks";

test("the columns entry names the shared strip's hooks, so a product never types them", () =>
  all([
    check(
      String(columns.shareClass),
      toBe(String(shareClass)),
    ),
    check(
      String(columns.spanTwoClass),
      toBe(String(spanTwoClass)),
    ),
    check(
      String(columns.shareInsetVar),
      toBe(String(shareInsetVar)),
    ),
  ]));
