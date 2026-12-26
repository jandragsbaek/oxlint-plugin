import {
  defineRule,
  type ESTree,
  type Scope,
  type SourceCode,
  type Variable,
} from "@oxlint/plugins";
import * as Option from "effect/Option";

import { isTestFile, parseAssertion, type Assertion } from "../test-assertions.ts";
import { findVariable, getPropertyName, unwrapExpression } from "../utils.ts";

const SEARCHES_THAT_GIVE_MINUS_ONE = new Set(["findIndex", "indexOf", "lastIndexOf", "search"]);
const LESS_THAN = new Set(["isAtMost", "isBelow", "toBeLessThan", "toBeLessThanOrEqual"]);
const GREATER_THAN = new Set(["isAbove", "isAtLeast", "toBeGreaterThan", "toBeGreaterThanOrEqual"]);

const MESSAGE =
  'A text that is missing has index -1, and -1 comes before everything, so this order check passes when the first text is gone. Assert the texts in their order, such as `expect(page.match(/first|second/gu)).toEqual(["first", "second"])`.';

interface Order {
  readonly smaller: ESTree.Node;
  readonly greater: ESTree.Node;
}

const comparisonOrder = (node: ESTree.Node | undefined): Option.Option<Order> =>
  Option.flatMap(unwrapExpression(node), (value) => {
    if (value.type !== "BinaryExpression") return Option.none();
    if (value.operator === "<" || value.operator === "<=") {
      return Option.some({ smaller: value.left, greater: value.right });
    }
    return value.operator === ">" || value.operator === ">="
      ? Option.some({ smaller: value.right, greater: value.left })
      : Option.none();
  });

const orderIn = (assertion: Assertion): Option.Option<Order> => {
  const isExpect = assertion.kind === "expect";
  if (isExpect && assertion.negated) return Option.none();
  const method = isExpect ? assertion.matcher : assertion.method;
  const actual = isExpect ? Option.getOrUndefined(assertion.actual) : assertion.args[0];
  const expected = isExpect ? assertion.expected[0] : assertion.args[1];
  if (actual !== undefined && expected !== undefined) {
    if (LESS_THAN.has(method)) return Option.some({ smaller: actual, greater: expected });
    if (GREATER_THAN.has(method)) return Option.some({ smaller: expected, greater: actual });
  }
  return comparisonOrder(actual);
};

const isSearch = (node: unknown) =>
  Option.exists(
    unwrapExpression(node),
    (call) =>
      call.type === "CallExpression" &&
      Option.exists(
        unwrapExpression(call.callee),
        (callee) =>
          callee.type === "MemberExpression" &&
          Option.exists(getPropertyName(callee.property), (name) =>
            SEARCHES_THAT_GIVE_MINUS_ONE.has(name),
          ),
      ),
  );

const variableOf = (node: ESTree.Node, sourceCode: SourceCode): Option.Option<Variable> =>
  Option.flatMap(unwrapExpression(node), (value) => {
    if (value.type !== "Identifier") return Option.none();
    const scope: Scope = sourceCode.getScope(value);
    return findVariable(scope, value.name);
  });

const holdsSearch = (variable: Variable) =>
  variable.defs.some(
    ({ node }) => node.type === "VariableDeclarator" && node.init !== null && isSearch(node.init),
  );

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow order checks that compare two `indexOf` results, since a missing text gives -1 and passes.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};
    const variablesOnTheSmallerSide: Array<{ node: ESTree.Node; variable: Variable }> = [];
    const variablesProvenPresent = new Set<Variable>();

    return {
      CallExpression(node) {
        const assertion = parseAssertion(node);
        if (Option.isNone(assertion)) return;
        if (assertion.value.kind === "expect" && assertion.value.negated) {
          const actual = Option.flatMap(assertion.value.actual, (value) =>
            variableOf(value, context.sourceCode),
          );
          if (Option.isSome(actual)) variablesProvenPresent.add(actual.value);
        }
        const order = orderIn(assertion.value);
        if (Option.isNone(order)) return;
        const { smaller, greater } = order.value;
        const present = variableOf(greater, context.sourceCode);
        if (Option.isSome(present)) variablesProvenPresent.add(present.value);
        if (isSearch(smaller)) {
          context.report({ node, message: MESSAGE });
          return;
        }
        const variable = variableOf(smaller, context.sourceCode);
        if (Option.isSome(variable) && holdsSearch(variable.value)) {
          variablesOnTheSmallerSide.push({ node, variable: variable.value });
        }
      },
      "Program:exit"() {
        for (const { node, variable } of variablesOnTheSmallerSide) {
          if (!variablesProvenPresent.has(variable)) context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
