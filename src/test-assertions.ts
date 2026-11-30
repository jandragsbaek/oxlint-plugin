import type { ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { getPropertyName, isAstNode, unwrapExpression } from "./utils.ts";

const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const EXPECT_ROOT = "expect";
const EXPECT_ROOT_MODIFIERS = new Set(["soft"]);
const EXPECT_CHAIN_MODIFIERS = new Set(["not", "resolves", "rejects"]);
const ASSERT_ROOTS = new Set(["assert", "NodeAssert"]);
const CALLABLE_ASSERT = "assert";
const TEST_ROOTS = new Set(["it", "test"]);
const TEST_CHAIN_MEMBERS_THAT_DO_NOT_DECLARE_A_TEST = new Set(["layer", "todo"]);

export const isTestFile = (filename: string) => TEST_FILE_PATTERN.test(filename);

export interface ExpectAssertion {
  readonly kind: "expect";
  readonly call: ESTree.CallExpression;
  readonly actual: Option.Option<ESTree.Node>;
  readonly matcher: string;
  readonly negated: boolean;
  readonly expected: ReadonlyArray<ESTree.Node>;
}

export interface AssertAssertion {
  readonly kind: "assert";
  readonly call: ESTree.CallExpression;
  readonly method: string;
  readonly args: ReadonlyArray<ESTree.Node>;
}

export type Assertion = ExpectAssertion | AssertAssertion;

const isExpectCall = (node: ESTree.Node): node is ESTree.CallExpression => {
  if (node.type !== "CallExpression") return false;
  const callee = unwrapExpression(node.callee);
  if (Option.isNone(callee)) return false;
  if (callee.value.type === "Identifier") return callee.value.name === EXPECT_ROOT;
  if (callee.value.type !== "MemberExpression") return false;
  const object = unwrapExpression(callee.value.object);
  return (
    Option.exists(object, (value) => value.type === "Identifier" && value.name === EXPECT_ROOT) &&
    Option.exists(getPropertyName(callee.value.property), (name) => EXPECT_ROOT_MODIFIERS.has(name))
  );
};

const parseExpect = (call: ESTree.CallExpression): Option.Option<ExpectAssertion> => {
  const callee = unwrapExpression(call.callee);
  if (Option.isNone(callee) || callee.value.type !== "MemberExpression") return Option.none();
  const matcher = getPropertyName(callee.value.property);
  if (Option.isNone(matcher)) return Option.none();

  let negated = false;
  let current = unwrapExpression(callee.value.object);
  while (Option.isSome(current) && current.value.type === "MemberExpression") {
    const modifier = getPropertyName(current.value.property);
    if (Option.isNone(modifier) || !EXPECT_CHAIN_MODIFIERS.has(modifier.value)) {
      return Option.none();
    }
    if (modifier.value === "not") negated = true;
    current = unwrapExpression(current.value.object);
  }
  if (Option.isNone(current) || !isExpectCall(current.value)) return Option.none();

  return Option.some({
    kind: "expect",
    call,
    actual: Option.fromNullishOr(current.value.arguments[0]).pipe(Option.filter(isAstNode)),
    matcher: matcher.value,
    negated,
    expected: call.arguments,
  });
};

const parseAssert = (call: ESTree.CallExpression): Option.Option<AssertAssertion> => {
  const callee = unwrapExpression(call.callee);
  if (Option.isNone(callee)) return Option.none();
  if (callee.value.type === "Identifier" && callee.value.name === CALLABLE_ASSERT) {
    return Option.some({ kind: "assert", call, method: "", args: call.arguments });
  }
  if (callee.value.type !== "MemberExpression") return Option.none();
  const object = unwrapExpression(callee.value.object);
  if (
    !Option.exists(object, (value) => value.type === "Identifier" && ASSERT_ROOTS.has(value.name))
  ) {
    return Option.none();
  }
  return Option.map(getPropertyName(callee.value.property), (method) => ({
    kind: "assert",
    call,
    method,
    args: call.arguments,
  }));
};

export const parseAssertion = (call: ESTree.CallExpression): Option.Option<Assertion> =>
  Option.orElse(parseExpect(call), () => parseAssert(call));

export const calleeRoot = (node: unknown): Option.Option<string> => {
  let current = unwrapExpression(node);
  while (Option.isSome(current)) {
    const value = current.value;
    if (value.type === "Identifier") return Option.some(value.name);
    if (value.type === "MemberExpression") current = unwrapExpression(value.object);
    else if (value.type === "CallExpression") current = unwrapExpression(value.callee);
    else return Option.none();
  }
  return Option.none();
};

export const isAssertionMachinery = (call: ESTree.CallExpression | ESTree.NewExpression) =>
  Option.exists(calleeRoot(call.callee), (root) => root === EXPECT_ROOT || ASSERT_ROOTS.has(root));

const calleeMembers = (node: unknown): ReadonlyArray<string> => {
  const members: Array<string> = [];
  let current = unwrapExpression(node);
  while (Option.isSome(current)) {
    const value = current.value;
    if (value.type === "MemberExpression") {
      Option.map(getPropertyName(value.property), (name) => members.push(name));
      current = unwrapExpression(value.object);
    } else if (value.type === "CallExpression") {
      current = unwrapExpression(value.callee);
    } else {
      return members;
    }
  }
  return members;
};

export type TestCallback = ESTree.Function | ESTree.ArrowFunctionExpression;

export const testCallback = (call: ESTree.CallExpression): Option.Option<TestCallback> => {
  if (!Option.exists(calleeRoot(call.callee), (root) => TEST_ROOTS.has(root))) {
    return Option.none();
  }
  const members = calleeMembers(call.callee);
  if (members.some((member) => TEST_CHAIN_MEMBERS_THAT_DO_NOT_DECLARE_A_TEST.has(member))) {
    return Option.none();
  }
  const last = unwrapExpression(call.arguments.at(-1));
  if (Option.isNone(last)) return Option.none();
  const callback = last.value;
  return callback.type === "ArrowFunctionExpression" || callback.type === "FunctionExpression"
    ? Option.some(callback)
    : Option.none();
};

function* children(node: ESTree.Node): Generator<ESTree.Node> {
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue;
    const values: ReadonlyArray<unknown> = Array.isArray(value) ? value : [value];
    for (const child of values) {
      if (isAstNode(child)) yield child;
    }
  }
}

export function* descendants(node: ESTree.Node): Generator<ESTree.Node> {
  for (const child of children(node)) {
    yield child;
    yield* descendants(child);
  }
}

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

const isAsync = (fn: ESTree.Node) => "async" in fn && fn.async;

const isCalledRightAway = (fn: ESTree.Node) => {
  const call = fn.parent;
  if (call === null || call.type !== "CallExpression") return false;
  if (!Option.exists(unwrapExpression(call.callee), (callee) => callee === fn)) return false;
  return !isAsync(fn) || call.parent?.type === "AwaitExpression";
};

export function* descendantsOutsideFunctions(node: ESTree.Node): Generator<ESTree.Node> {
  for (const child of children(node)) {
    if (FUNCTION_TYPES.has(child.type) && !isCalledRightAway(child)) continue;
    yield child;
    yield* descendantsOutsideFunctions(child);
  }
}

const NODES_THAT_RUN_CODE = new Set([
  "AwaitExpression",
  "CallExpression",
  "ImportExpression",
  "JSXElement",
  "JSXFragment",
  "NewExpression",
  "TaggedTemplateExpression",
  "YieldExpression",
]);

export const runsCode = (node: ESTree.Node) =>
  NODES_THAT_RUN_CODE.has(node.type) ||
  [...descendants(node)].some((child) => NODES_THAT_RUN_CODE.has(child.type));

const COMPARISON_OPERATORS = new Set(["<", "<=", ">", ">=", "==", "===", "!=", "!=="]);

export interface AssertionSides {
  readonly actual: Option.Option<ESTree.Node>;
  readonly expected: ReadonlyArray<ESTree.Node>;
}

export const ASSERT_METHODS_THAT_CHECK_ONE_VALUE: ReadonlySet<string> = new Set([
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

const comparisonSides = (node: unknown): Option.Option<AssertionSides> =>
  Option.flatMap(unwrapExpression(node), (value) =>
    value.type === "BinaryExpression" && COMPARISON_OPERATORS.has(value.operator)
      ? Option.some({ actual: Option.some<ESTree.Node>(value.left), expected: [value.right] })
      : Option.none(),
  );

const ASSERT_METHODS_WITH_AN_EXPECTED_VALUE = new Set([
  "approximately",
  "closeTo",
  "deepEqual",
  "deepInclude",
  "deepStrictEqual",
  "equal",
  "include",
  "isAbove",
  "isAtLeast",
  "isAtMost",
  "isBelow",
  "lengthOf",
  "notDeepEqual",
  "notDeepStrictEqual",
  "notEqual",
  "notInclude",
  "notStrictEqual",
  "sameDeepMembers",
  "sameMembers",
  "strictEqual",
]);

export const assertionSides = (assertion: Assertion): AssertionSides => {
  if (assertion.kind === "expect") {
    return { actual: assertion.actual, expected: assertion.expected };
  }
  const [first, second] = assertion.args;
  if (ASSERT_METHODS_WITH_AN_EXPECTED_VALUE.has(assertion.method)) {
    return { actual: Option.fromNullishOr(first), expected: second === undefined ? [] : [second] };
  }
  return Option.getOrElse(comparisonSides(first), () => ({
    actual: Option.fromNullishOr(first),
    expected: [],
  }));
};

export const isLiteralValue = (node: unknown): boolean => {
  const expression = unwrapExpression(node);
  if (Option.isNone(expression)) return false;
  const value = expression.value;
  if (value.type === "Literal") return true;
  if (value.type === "TemplateLiteral") return value.expressions.length === 0;
  if (value.type === "Identifier") return value.name === "undefined";
  if (value.type === "UnaryExpression") {
    return value.operator !== "typeof" && isLiteralValue(value.argument);
  }
  return false;
};

export const isTypeofExpression = (node: Option.Option<ESTree.Node>) =>
  Option.exists(
    Option.flatMap(node, unwrapExpression),
    (value) => value.type === "UnaryExpression" && value.operator === "typeof",
  );
