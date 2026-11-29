import { defineRule, type ESTree } from "@oxlint/plugins";

const DOM_ENVIRONMENT_PACKAGE = /^(?:jsdom|happy-dom)(?:\/|$)/u;
const PRAGMA_SPLIT_TO_HIDE_IT_FROM_THIS_RULE = ["@vitest", "environment"].join("-");
const MESSAGE =
  "Select test environments in Vitest project configuration instead of a per-file pragma " +
  "or a DOM emulator import. Web DOM tests belong in *.browser.test.{ts,tsx}.";

const staticImportSource = (source: ESTree.Node): unknown => {
  if (source.type === "Literal") return source.value;
  if (source.type !== "TemplateLiteral" || source.expressions.length > 0) return undefined;
  return source.quasis[0]?.value.cooked;
};

export default defineRule({
  meta: {
    type: "problem",
    docs: { description: "Reject per-file Vitest environments and DOM emulator imports." },
  },
  create(context) {
    const checkImport = (source: ESTree.Node | null) => {
      if (source === null) return;
      const value = staticImportSource(source);
      if (typeof value === "string" && DOM_ENVIRONMENT_PACKAGE.test(value)) {
        context.report({ node: source, message: MESSAGE });
      }
    };

    return {
      Program() {
        const index = context.sourceCode.text.indexOf(PRAGMA_SPLIT_TO_HIDE_IT_FROM_THIS_RULE);
        if (index !== -1) {
          context.report({ loc: context.sourceCode.getLocFromIndex(index), message: MESSAGE });
        }
      },
      ImportDeclaration: (node) => checkImport(node.source),
      ImportExpression: (node) => checkImport(node.source),
      ExportNamedDeclaration: (node) => checkImport(node.source),
      ExportAllDeclaration: (node) => checkImport(node.source),
      TSExternalModuleReference: (node) => checkImport(node.expression),
      CallExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "require") {
          checkImport(node.arguments[0] ?? null);
        }
      },
    };
  },
});
