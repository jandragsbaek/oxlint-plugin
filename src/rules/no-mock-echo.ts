import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  calleeRoot,
  descendants,
  isTestFile,
  parseAssertion,
  type Assertion,
} from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const MOCK_ROOTS = new Set(["jest", "vi"]);
const MOCK_FACTORIES = new Set(["fn"]);
const MOCKED = new Set(["mocked"]);
const SPY_ON = new Set(["spyOn"]);
const MOCK_CONFIGURERS = new Set([
  "mockImplementation",
  "mockImplementationOnce",
  "mockResolvedValue",
  "mockResolvedValueOnce",
  "mockReturnValue",
  "mockReturnValueOnce",
]);

const MESSAGE =
  "This assertion checks what the test told the mock to return, so it tests the mock. Call the code under test and assert its result.";

type SourceText = (node: ESTree.Node) => string;

const normalized = (text: string) => text.replaceAll(/\s+/gu, "");

const memberName = (node: unknown): Option.Option<string> =>
  Option.flatMap(unwrapExpression(node), (value) =>
    value.type === "MemberExpression" ? getPropertyName(value.property) : Option.none(),
  );

const mockRootCall = (node: unknown, methods: ReadonlySet<string>) =>
  Option.exists(unwrapExpression(node), (value) => {
    if (value.type !== "CallExpression") return false;
    return (
      Option.exists(calleeRoot(value.callee), (root) => MOCK_ROOTS.has(root)) &&
      Option.exists(memberName(value.callee), (name) => methods.has(name))
    );
  });

const mockFactoryIn = (node: unknown): boolean =>
  Option.exists(unwrapExpression(node), (value) => {
    if (value.type !== "CallExpression") return false;
    if (mockRootCall(value, MOCK_FACTORIES)) return true;
    if (Option.exists(memberName(value.callee), (name) => MOCK_CONFIGURERS.has(name))) return true;
    const callee = unwrapExpression(value.callee);
    return Option.exists(
      callee,
      (inner) => inner.type === "MemberExpression" && mockFactoryIn(inner.object),
    );
  });

const mockTargetText = (node: ESTree.Node, text: SourceText): string => {
  const value = unwrapExpression(node);
  if (Option.isNone(value) || value.value.type !== "CallExpression") return normalized(text(node));
  const call = value.value;
  if (mockRootCall(call, SPY_ON)) {
    return Option.getOrElse(spiedMemberText(call, text), () => normalized(text(node)));
  }
  const [target] = call.arguments;
  if (mockRootCall(call, MOCKED) && target !== undefined) return normalized(text(target));
  return normalized(text(node));
};

const spiedMemberText = (call: ESTree.CallExpression, text: SourceText): Option.Option<string> => {
  const [object, property] = call.arguments;
  if (object === undefined || property === undefined) return Option.none();
  const name = Option.flatMap(unwrapExpression(property), (value) =>
    value.type === "Literal" && typeof value.value === "string"
      ? Option.some(value.value)
      : Option.none(),
  );
  return Option.map(name, (member) => `${normalized(text(object))}.${member}`);
};

const valueUnderTest = (assertion: Assertion): Option.Option<ESTree.Node> => {
  const raw =
    assertion.kind === "expect" ? assertion.actual : Option.fromNullishOr(assertion.args[0]);
  return Option.flatMap(Option.flatMap(raw, unwrapExpression), (value) =>
    value.type === "AwaitExpression" ? unwrapExpression(value.argument) : Option.some(value),
  );
};

const staticMemberName = (node: unknown): Option.Option<string> =>
  Option.flatMap(unwrapExpression(node), (value) =>
    value.type === "MemberExpression" && !value.computed
      ? getPropertyName(value.property)
      : Option.none(),
  );

const mockResultsReceiver = (node: ESTree.Node): Option.Option<ESTree.Node> =>
  Option.fromNullishOr(
    [node, ...descendants(node)].find(
      (child) =>
        Option.exists(staticMemberName(child), (name) => name === "results") &&
        child.type === "MemberExpression" &&
        Option.exists(staticMemberName(child.object), (name) => name === "mock"),
    ),
  ).pipe(
    Option.flatMap((results) =>
      results.type === "MemberExpression" ? Option.some(results.object) : Option.none(),
    ),
    Option.flatMap(unwrapExpression),
    Option.flatMap((mock) =>
      mock.type === "MemberExpression" ? Option.some(mock.object) : Option.none(),
    ),
  );

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow assertions on the value a mock was told to return: a call of the mock itself, or its `mock.results`.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};
    const text: SourceText = (node) => context.sourceCode.getText(node);
    const mocks = new Set<string>();
    const candidates: Array<{ readonly node: ESTree.Node; readonly callee: string }> = [];

    return {
      VariableDeclarator(node) {
        if (node.id.type === "Identifier" && mockFactoryIn(node.init)) mocks.add(node.id.name);
      },
      CallExpression(node) {
        const callee = unwrapExpression(node.callee);
        if (
          Option.isSome(callee) &&
          callee.value.type === "MemberExpression" &&
          Option.exists(memberName(callee.value), (name) => MOCK_CONFIGURERS.has(name))
        ) {
          mocks.add(mockTargetText(callee.value.object, text));
        }

        const value = Option.flatMap(parseAssertion(node), valueUnderTest);
        if (Option.isNone(value)) return;
        const receiver = mockResultsReceiver(value.value);
        if (Option.isSome(receiver)) {
          candidates.push({ node, callee: mockTargetText(receiver.value, text) });
        } else if (value.value.type === "CallExpression") {
          candidates.push({ node, callee: mockTargetText(value.value.callee, text) });
        }
      },
      "Program:exit"() {
        for (const candidate of candidates) {
          if (mocks.has(candidate.callee)) {
            context.report({ node: candidate.node, message: MESSAGE });
          }
        }
      },
    };
  },
});
