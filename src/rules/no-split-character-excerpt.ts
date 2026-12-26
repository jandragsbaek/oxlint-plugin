import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { getPropertyName, unwrapExpression } from "../utils.ts";

const CUTS = new Set(["slice", "substr", "substring"]);
const TRIMS = new Set(["trim", "trimEnd"]);
const STARTS_WITH_ELLIPSIS = /^(?:\u2026|\.\.\.)/u;

const MESSAGE =
  "`slice` counts UTF-16 units, so this excerpt can cut an emoji in half and show \uFFFD. Cut between characters, with `Intl.Segmenter` or `Array.from(text)`.";

const isTextCut = (node: unknown): boolean =>
  Option.exists(unwrapExpression(node), (call) => {
    if (call.type !== "CallExpression") return false;
    return Option.exists(unwrapExpression(call.callee), (callee) => {
      if (callee.type !== "MemberExpression") return false;
      const name = Option.getOrElse(getPropertyName(callee.property), () => "");
      if (TRIMS.has(name)) return isTextCut(callee.object);
      return CUTS.has(name) && call.arguments.length === 2;
    });
  });

const isEllipsisText = (node: ESTree.Node) =>
  Option.exists(
    unwrapExpression(node),
    (value) =>
      value.type === "Literal" &&
      typeof value.value === "string" &&
      STARTS_WITH_ELLIPSIS.test(value.value),
  );

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow excerpts cut with `slice` before an ellipsis, since that can cut an emoji in half.",
    },
  },
  create(context) {
    return {
      TemplateLiteral(node) {
        for (const [index, expression] of node.expressions.entries()) {
          const after = node.quasis[index + 1]?.value.cooked ?? "";
          if (STARTS_WITH_ELLIPSIS.test(after) && isTextCut(expression)) {
            context.report({ node: expression, message: MESSAGE });
          }
        }
      },
      BinaryExpression(node) {
        if (node.operator === "+" && isEllipsisText(node.right) && isTextCut(node.left)) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
