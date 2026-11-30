import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  assertionSides,
  descendants,
  isAssertionMachinery,
  isTestFile,
  parseAssertion,
  testCallback,
  type Assertion,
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
  "This test calls no code: it checks data the test made, or a relation between constants. Call the code under test, or move the invariant next to the constants as an `assert` or a `satisfies` type.";

const runsCode = (node: ESTree.Node) => {
  if (NODES_THAT_RUN_CODE.has(node.type)) return true;
  if (node.type === "CallExpression" || node.type === "NewExpression") {
    return !isAssertionMachinery(node);
  }
  return false;
};

const isPropertyName = (node: ESTree.Node) => {
  const parent = node.parent;
  if (parent === null) return false;
  if (parent.type === "MemberExpression") return parent.property === node && !parent.computed;
  if (parent.type === "Property") return parent.key === node && !parent.computed;
  return false;
};

const declaredNames = (callback: TestCallback) => {
  const names = new Set<string>();
  const patterns: Array<ESTree.Node> = [...callback.params];
  for (const node of descendants(callback)) {
    if (node.type === "VariableDeclarator") patterns.push(node.id);
  }
  for (const pattern of patterns) {
    for (const node of [pattern, ...descendants(pattern)]) {
      if (node.type === "Identifier") names.add(node.name);
    }
  }
  return names;
};

const readsOutsideValue = (node: ESTree.Node, local: ReadonlySet<string>) =>
  [node, ...descendants(node)].some(
    (child) =>
      child.type === "Identifier" &&
      child.name !== "undefined" &&
      !local.has(child.name) &&
      !isPropertyName(child),
  );

const pinsOutsideValue = (assertion: Assertion, local: ReadonlySet<string>) => {
  const sides = assertionSides(assertion);
  return (
    Option.exists(sides.actual, (actual) => readsOutsideValue(actual, local)) &&
    !sides.expected.some((expected) => readsOutsideValue(expected, local))
  );
};

const isConstantTest = (callback: TestCallback) => {
  const assertions: Array<Assertion> = [];
  for (const node of descendants(callback)) {
    if (runsCode(node)) return false;
    if (node.type === "CallExpression") {
      Option.map(parseAssertion(node), (assertion) => assertions.push(assertion));
    }
  }
  const local = declaredNames(callback);
  return (
    assertions.length > 0 && !assertions.some((assertion) => pinsOutsideValue(assertion, local))
  );
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow tests that call no code and assert only on data the test made or on a relation between constants.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      CallExpression(node) {
        const callback = testCallback(node);
        if (Option.isSome(callback) && isConstantTest(callback.value)) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
