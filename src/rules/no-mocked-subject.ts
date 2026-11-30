import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { calleeRoot, descendants, isTestFile } from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const MOCK_ROOTS = new Set(["jest", "vi"]);
const MOCK_METHODS = new Set(["doMock", "mock"]);
const LOCAL_MODULE_PREFIXES = ["./", "../", "/", "@/", "~/", "#"];
const PARTIAL_MOCK_HELPERS = new Set(["importActual", "importOriginal", "requireActual"]);
const TEST_SUFFIX = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const MODULE_EXTENSION = /\.[cm]?[jt]sx?$/u;

const MESSAGE =
  "This test file mocks the module it tests, so it tests the mock. Mock only the dependencies of the subject.";

const moduleName = (segments: ReadonlyArray<string>): Option.Option<string> => {
  const last = segments.at(-1);
  if (last === undefined) return Option.none();
  if (last !== "index") return Option.some(last);
  return Option.fromNullishOr(segments.at(-2));
};

const subjectOfTestFile = (filename: string) =>
  moduleName(filename.replace(TEST_SUFFIX, "").split(/[/\\]/u));

const subjectOfMockPath = (path: string): Option.Option<string> => {
  if (!LOCAL_MODULE_PREFIXES.some((prefix) => path.startsWith(prefix))) return Option.none();
  const [withoutQuery = ""] = path.split("?");
  return moduleName(withoutQuery.replace(MODULE_EXTENSION, "").split("/"));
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
    if (Option.isNone(subject)) return {};

    return {
      CallExpression(node) {
        if (!isModuleMock(node)) return;
        const [path, factory] = node.arguments;
        if (factory !== undefined && keepsTheRealModule(factory)) return;
        const mocked = Option.flatMap(mockedPath(path), subjectOfMockPath);
        if (Option.exists(mocked, (name) => name === subject.value)) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
