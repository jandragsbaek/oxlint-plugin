import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  isLiteralValue,
  isTestFile,
  runsCode,
  parseAssertion,
  type AssertAssertion,
  type ExpectAssertion,
} from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const EXPECT_MATCHERS_THAT_COMPARE_TWO_VALUES = new Set([
  "toBe",
  "toEqual",
  "toStrictEqual",
  "toMatchObject",
  "toBeGreaterThanOrEqual",
  "toBeLessThanOrEqual",
]);
const ASSERT_METHODS_THAT_COMPARE_TWO_VALUES = new Set([
  "deepEqual",
  "deepStrictEqual",
  "equal",
  "equals",
  "isAtLeast",
  "isAtMost",
  "sameDeepMembers",
  "sameMembers",
  "strictEqual",
]);
const ASSERT_METHODS_THAT_CHECK_ONE_VALUE = new Set([
  "",
  "exists",
  "isDefined",
  "isFalse",
  "isNotNull",
  "isNotOk",
  "isNull",
  "isOk",
  "isTrue",
  "isUndefined",
  "notOk",
  "ok",
]);

const SAME_VALUE_MESSAGE =
  "This assertion compares a value with itself, so it cannot fail. Compare the result with a value the spec gives.";
const LITERAL_MESSAGE =
  "This assertion checks a literal against a literal, so it cannot fail. Assert on what the code under test returns.";

type SourceText = (node: ESTree.Node) => string;

const normalized = (text: string) => text.replaceAll(/\s+/gu, "");

const isSameStableValue = (left: ESTree.Node, right: ESTree.Node, text: SourceText) =>
  !runsCode(left) && normalized(text(left)) === normalized(text(right));

const isLengthOf = (expected: ESTree.Node, actual: ESTree.Node, text: SourceText) => {
  const member = unwrapExpression(expected);
  if (Option.isNone(member) || member.value.type !== "MemberExpression") return false;
  if (!Option.exists(getPropertyName(member.value.property), (name) => name === "length")) {
    return false;
  }
  return isSameStableValue(member.value.object, actual, text);
};

const checkExpect = (assertion: ExpectAssertion, text: SourceText): Option.Option<string> => {
  if (assertion.negated || Option.isNone(assertion.actual)) return Option.none();
  const actual = assertion.actual.value;
  const [first] = assertion.expected;

  if (isLiteralValue(actual) && assertion.expected.every(isLiteralValue)) {
    return Option.some(LITERAL_MESSAGE);
  }
  if (first === undefined) return Option.none();
  if (assertion.matcher === "toHaveLength" && isLengthOf(first, actual, text)) {
    return Option.some(SAME_VALUE_MESSAGE);
  }
  if (
    EXPECT_MATCHERS_THAT_COMPARE_TWO_VALUES.has(assertion.matcher) &&
    isSameStableValue(actual, first, text)
  ) {
    return Option.some(SAME_VALUE_MESSAGE);
  }
  return Option.none();
};

const checkAssert = (assertion: AssertAssertion, text: SourceText): Option.Option<string> => {
  const [first, second] = assertion.args;
  if (first === undefined) return Option.none();
  if (ASSERT_METHODS_THAT_CHECK_ONE_VALUE.has(assertion.method) && isLiteralValue(first)) {
    return Option.some(LITERAL_MESSAGE);
  }
  if (second === undefined || !ASSERT_METHODS_THAT_COMPARE_TWO_VALUES.has(assertion.method)) {
    return Option.none();
  }
  if (isLiteralValue(first) && isLiteralValue(second)) return Option.some(LITERAL_MESSAGE);
  return isSameStableValue(first, second, text) ? Option.some(SAME_VALUE_MESSAGE) : Option.none();
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow assertions that cannot fail: a value compared with itself, or a literal checked against a literal.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};
    const text: SourceText = (node) => context.sourceCode.getText(node);

    return {
      CallExpression(node) {
        const message = Option.flatMap(parseAssertion(node), (assertion) =>
          assertion.kind === "expect" ? checkExpect(assertion, text) : checkAssert(assertion, text),
        );
        if (Option.isSome(message)) context.report({ node, message: message.value });
      },
    };
  },
});
