import { test, check, toEqual } from "plgg-test";
import { controlKinds } from "plggstrap/Form/model/control";

test("the control kinds are enumerated", () =>
  check(
    controlKinds,
    toEqual([
      "text",
      "textarea",
      "select",
      "checkbox",
    ]),
  ));
