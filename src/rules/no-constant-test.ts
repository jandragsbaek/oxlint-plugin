import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  descendants,
  isAssertionMachinery,
  isTestFile,
  parseAssertion,
  testCallback,
  type TestCallback,
} from "../test-assertions.ts";

const NODES_THAT_RUN_CODE = new Set([
  "AwaitExpression",
  "ImportExpression",
  "JSXElement",
  "JSXFragment",
  "TaggedTemplateExpression",
  "YieldExpression",
]);

const MESSAGE =
  "This test calls no code: it checks constants or data the test made itself. Call the code under test, or move the invariant next to the constants as an `assert` or a `satisfies` type.";

const runsCode = (node: ESTree.Node) => {
  if (NODES_THAT_RUN_CODE.has(node.type)) return true;
  if (node.type === "CallExpression" || node.type === "NewExpression") {
    return !isAssertionMachinery(node);
  }
  return false;
};

const classify = (callback: TestCallback) => {
  let asserts = false;
  for (const node of descendants(callback)) {
    if (runsCode(node)) return { asserts, runsCode: true };
    if (node.type === "CallExpression" && Option.isSome(parseAssertion(node))) asserts = true;
  }
  return { asserts, runsCode: false };
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow tests that call no code and only assert on constants or on data the test made.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      CallExpression(node) {
        const callback = testCallback(node);
        if (Option.isNone(callback)) return;
        const shape = classify(callback.value);
        if (shape.asserts && !shape.runsCode) context.report({ node, message: MESSAGE });
      },
    };
  },
});
