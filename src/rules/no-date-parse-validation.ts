import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { getPropertyName, isIdentifier, unwrapExpression } from "../utils.ts";

const TIME_READS = new Set(["getTime", "valueOf"]);

const MESSAGE =
  "`Date` accepts days that do not exist: 2023-02-30 becomes 2 March, so this check passes. Check the day with a schema (`z.iso.date()`) or `Temporal.PlainDate.from`, which refuse it.";

const isMember = (node: unknown, object: string, property: string) =>
  Option.exists(
    unwrapExpression(node),
    (callee) =>
      callee.type === "MemberExpression" &&
      isIdentifier(unwrapExpression(callee.object), object) &&
      Option.contains(getPropertyName(callee.property), property),
  );

const isIsNaN = (node: ESTree.CallExpression) =>
  isIdentifier(unwrapExpression(node.callee), "isNaN") || isMember(node.callee, "Number", "isNaN");

const isDateOfOneText = (node: unknown) =>
  Option.exists(
    unwrapExpression(node),
    (value) =>
      value.type === "NewExpression" &&
      isIdentifier(unwrapExpression(value.callee), "Date") &&
      value.arguments.length === 1,
  );

const isTimeOfParsedDate = (node: unknown) =>
  Option.exists(unwrapExpression(node), (value) => {
    if (value.type !== "CallExpression") return isDateOfOneText(value);
    if (isMember(value.callee, "Date", "parse")) return true;
    return Option.exists(
      unwrapExpression(value.callee),
      (callee) =>
        callee.type === "MemberExpression" &&
        isDateOfOneText(callee.object) &&
        Option.exists(getPropertyName(callee.property), (name) => TIME_READS.has(name)),
    );
  });

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow `isNaN(Date.parse(text))` as a check that a date is real, since `Date` rolls 30 February over to March.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (isIsNaN(node) && isTimeOfParsedDate(node.arguments[0])) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
});
