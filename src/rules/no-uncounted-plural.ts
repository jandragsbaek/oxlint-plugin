import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { unwrapExpression } from "../utils.ts";

const DEFAULT_NOUNS = ["years", "months", "weeks", "days", "hours", "minutes", "seconds"];
const NAMED_CONSTANT = /^[A-Z][A-Z0-9_]*$/u;

const readNouns = (options: ReadonlyArray<unknown>): ReadonlyArray<string> => {
  const [first] = options;
  return typeof first === "object" &&
    first !== null &&
    "nouns" in first &&
    Array.isArray(first.nouns)
    ? first.nouns.filter((noun) => typeof noun === "string")
    : DEFAULT_NOUNS;
};

const isFixed = (node: ESTree.Node) =>
  Option.exists(
    unwrapExpression(node),
    (value) =>
      value.type === "Literal" || (value.type === "Identifier" && NAMED_CONSTANT.test(value.name)),
  );

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

const enclosingFunction = (node: ESTree.Node): ESTree.Node => {
  let current = node;
  while (current.parent !== null && !FUNCTION_TYPES.has(current.type)) current = current.parent;
  return current;
};

const hasCaseForOne = (code: string, count: string) =>
  ["=== 1", "!== 1", "== 1", "!= 1", "> 1", "< 2", ">= 2"].some((test) =>
    code.includes(`${count} ${test}`),
  );

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        'Disallow a count followed by a plural noun with no case for one, such as "1 years".',
    },
    schema: [
      {
        type: "object",
        properties: { nouns: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const nouns = readNouns(context.options);
    const startsWithNoun = new RegExp(`^ (?:${nouns.join("|")})\\b`, "u");

    const asksForOne = (count: ESTree.Node) =>
      hasCaseForOne(
        context.sourceCode.getText(enclosingFunction(count)),
        context.sourceCode.getText(count),
      );

    return {
      TemplateLiteral(node) {
        for (const [index, expression] of node.expressions.entries()) {
          const after = node.quasis[index + 1]?.value.cooked ?? "";
          const noun = startsWithNoun.exec(after)?.[0].trim();
          if (noun === undefined || isFixed(expression) || asksForOne(expression)) continue;
          context.report({
            node: expression,
            message: `When this count is 1, the text says "1 ${noun}". Give one its own word.`,
          });
        }
      },
    };
  },
});
