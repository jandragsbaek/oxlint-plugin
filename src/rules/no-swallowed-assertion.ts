import { defineRule, type ESTree } from "@oxlint/plugins";

import {
  descendants,
  descendantsOutsideFunctions,
  isAssertionMachinery,
  isTestFile,
} from "../test-assertions.ts";

const MESSAGE =
  "The `catch` here catches the assertion error too, so this assertion cannot fail the test. Rethrow in the `catch`, or use `expect(…).rejects` / `toThrow`.";

const firstAssertionIn = (node: ESTree.Node): ESTree.Node | undefined => {
  for (const child of descendantsOutsideFunctions(node)) {
    if (child.type === "CallExpression" && isAssertionMachinery(child)) return child;
  }
  return undefined;
};

const failsTheTest = (handler: ESTree.CatchClause) => {
  for (const child of descendants(handler.body)) {
    if (child.type === "ThrowStatement") return true;
    if (child.type === "CallExpression" && isAssertionMachinery(child)) return true;
  }
  return false;
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow assertions in a `try` block whose `catch` neither rethrows nor asserts, since the `catch` swallows the assertion error.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      TryStatement(node) {
        if (node.handler === null || failsTheTest(node.handler)) return;
        const assertion = firstAssertionIn(node.block);
        if (assertion !== undefined) context.report({ node: assertion, message: MESSAGE });
      },
    };
  },
});
