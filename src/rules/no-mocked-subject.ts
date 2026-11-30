import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";
import * as NodePath from "node:path";

import { calleeRoot, descendants, isTestFile } from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const MOCK_ROOTS = new Set(["jest", "vi"]);
const MOCK_METHODS = new Set(["doMock", "mock"]);
const RELATIVE_MODULE = /^\.\.?(?:\/|$)/u;
const PARTIAL_MOCK_HELPERS = new Set(["importActual", "importOriginal", "requireActual"]);
const TEST_SUFFIX = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const MODULE_EXTENSION = /\.[cm]?[jt]sx?$/u;
const INDEX_MODULE = /[/\\]index$/u;

const MESSAGE =
  "This test file mocks the module it tests, so it tests the mock. Mock only the dependencies of the subject.";

const subjectOfTestFile = (filename: string) => filename.replace(TEST_SUFFIX, "");

const isSubject = (resolved: string, subject: string) =>
  resolved === subject || (INDEX_MODULE.test(subject) && resolved === NodePath.dirname(subject));

const resolvedMockPath = (filename: string, path: string): Option.Option<string> => {
  if (!RELATIVE_MODULE.test(path)) return Option.none();
  const [withoutQuery = ""] = path.split("?");
  const resolved = NodePath.resolve(NodePath.dirname(filename), withoutQuery);
  return Option.some(resolved.replace(MODULE_EXTENSION, ""));
};

const mockedPath = (argument: unknown): Option.Option<string> =>
  Option.flatMap(unwrapExpression(argument), (value) => {
    if (value.type === "Literal" && typeof value.value === "string") {
      return Option.some(value.value);
    }
    if (value.type !== "ImportExpression") return Option.none();
    return mockedPath(value.source);
  });

const isModuleMock = (node: ESTree.CallExpression) =>
  Option.exists(unwrapExpression(node.callee), (callee) => {
    if (callee.type !== "MemberExpression") return false;
    return (
      Option.exists(calleeRoot(callee.object), (root) => MOCK_ROOTS.has(root)) &&
      Option.exists(getPropertyName(callee.property), (name) => MOCK_METHODS.has(name))
    );
  });

const keepsTheRealModule = (factory: ESTree.Node) => {
  for (const node of descendants(factory)) {
    if (node.type === "Identifier" && PARTIAL_MOCK_HELPERS.has(node.name)) return true;
  }
  return false;
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow a test file that mocks the module it tests.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};
    const subject = subjectOfTestFile(context.filename);

    return {
      CallExpression(node) {
        if (!isModuleMock(node)) return;
        const [path, factory] = node.arguments;
        if (factory !== undefined && keepsTheRealModule(factory)) return;
        const mocked = Option.flatMap(mockedPath(path), (value) =>
          resolvedMockPath(context.filename, value),
        );
        if (Option.exists(mocked, (resolved) => isSubject(resolved, subject))) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
