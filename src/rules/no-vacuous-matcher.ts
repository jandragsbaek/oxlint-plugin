import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  isTestFile,
  isTypeofExpression,
  parseAssertion,
  type AssertAssertion,
  type ExpectAssertion,
} from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const MATCHERS_THAT_PASS_FOR_ANY_STRING = new Set(["toBeDefined", "toBeTruthy"]);
const NEGATED_MATCHERS_THAT_PASS_FOR_ANY_STRING = new Set([
  "toBeFalsy",
  "toBeNull",
  "toBeUndefined",
]);
const ASSERT_METHODS_THAT_PASS_FOR_ANY_STRING = new Set(["", "exists", "isDefined", "isOk", "ok"]);
const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);
const LENGTH = "length";

const EMPTY_OBJECT_MESSAGE =
  "`toMatchObject({})` matches any object. Name the properties the result must have.";
const REGEX_MESSAGE =
  "A RegExp inside `toMatchObject` matches any value. Use `expect.stringMatching(/…/)`.";
const SIZE_MESSAGE =
  "A length is never negative, so this assertion cannot fail. Assert the exact count.";
const TYPEOF_MESSAGE =
  "`typeof` always gives a non-empty string, so this assertion cannot fail. Assert the value.";
const ANYTHING_MESSAGE =
  "`expect.anything()` as the whole expected value checks only that the result is not null. Assert the value.";

const nodeIs = (node: unknown, predicate: (value: ESTree.Node) => boolean) =>
  Option.exists(unwrapExpression(node), predicate);

const isIdentifierNamed = (node: unknown, name: string) =>
  nodeIs(node, (value) => value.type === "Identifier" && value.name === name);

const isNumber = (node: unknown, number: number): boolean =>
  nodeIs(
    node,
    (value) =>
      (value.type === "Literal" && value.value === number) ||
      (value.type === "UnaryExpression" &&
        value.operator === "-" &&
        isNumber(value.argument, -number)),
  );

const isLengthRead = (node: unknown) =>
  nodeIs(
    node,
    (value) =>
      value.type === "MemberExpression" &&
      Option.exists(getPropertyName(value.property), (name) => name === LENGTH),
  );

const holdsRegexLiteral = (node: unknown): boolean =>
  nodeIs(node, (value) => {
    if (value.type === "Literal") return value.value instanceof RegExp || "regex" in value;
    if (value.type === "ArrayExpression") return value.elements.some(holdsRegexLiteral);
    if (value.type !== "ObjectExpression") return false;
    return value.properties.some(
      (property) => property.type === "Property" && holdsRegexLiteral(property.value),
    );
  });

const isExpectAnything = (node: unknown) =>
  nodeIs(
    node,
    (value) =>
      value.type === "CallExpression" &&
      nodeIs(
        value.callee,
        (callee) =>
          callee.type === "MemberExpression" &&
          isIdentifierNamed(callee.object, "expect") &&
          Option.exists(getPropertyName(callee.property), (name) => name === "anything"),
      ),
  );

const checkMatchObject = (expected: unknown): Option.Option<string> => {
  if (
    nodeIs(expected, (value) => value.type === "ObjectExpression" && value.properties.length === 0)
  ) {
    return Option.some(EMPTY_OBJECT_MESSAGE);
  }
  return holdsRegexLiteral(expected) ? Option.some(REGEX_MESSAGE) : Option.none();
};

const checkExpect = (assertion: ExpectAssertion): Option.Option<string> => {
  const [first] = assertion.expected;
  const matcher = assertion.matcher;
  const typeofActual = isTypeofExpression(assertion.actual);
  if (assertion.negated) {
    return typeofActual && NEGATED_MATCHERS_THAT_PASS_FOR_ANY_STRING.has(matcher)
      ? Option.some(TYPEOF_MESSAGE)
      : Option.none();
  }
  if (typeofActual && MATCHERS_THAT_PASS_FOR_ANY_STRING.has(matcher)) {
    return Option.some(TYPEOF_MESSAGE);
  }
  if (matcher === "toMatchObject") return checkMatchObject(first);
  if (EQUALITY_MATCHERS.has(matcher) && isExpectAnything(first)) {
    return Option.some(ANYTHING_MESSAGE);
  }
  const sizeRead = Option.exists(assertion.actual, isLengthRead);
  if (
    sizeRead &&
    ((matcher === "toBeGreaterThanOrEqual" && isNumber(first, 0)) ||
      (matcher === "toBeGreaterThan" && isNumber(first, -1)))
  ) {
    return Option.some(SIZE_MESSAGE);
  }
  return Option.none();
};

const checkAssert = (assertion: AssertAssertion): Option.Option<string> => {
  const [first, second] = assertion.args;
  const method = assertion.method;
  if (
    ASSERT_METHODS_THAT_PASS_FOR_ANY_STRING.has(method) &&
    isTypeofExpression(Option.fromNullishOr(first))
  ) {
    return Option.some(TYPEOF_MESSAGE);
  }
  if (
    isLengthRead(first) &&
    ((method === "isAtLeast" && isNumber(second, 0)) ||
      (method === "isAbove" && isNumber(second, -1)))
  ) {
    return Option.some(SIZE_MESSAGE);
  }
  return Option.none();
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow matchers that pass for any value: `toMatchObject({})`, a RegExp in `toMatchObject`, a `.length >= 0`, `typeof` checked for truthiness, and `toEqual(expect.anything())`.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      CallExpression(node) {
        const message = Option.flatMap(parseAssertion(node), (assertion) =>
          assertion.kind === "expect" ? checkExpect(assertion) : checkAssert(assertion),
        );
        if (Option.isSome(message)) context.report({ node, message: message.value });
      },
    };
  },
});
