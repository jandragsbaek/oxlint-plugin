import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { descendantsOutsideFunctions, isTestFile } from "../test-assertions.ts";
import { getPropertyName, unwrapExpression } from "../utils.ts";

const SKIPPED_MESSAGE =
  "When this `await` fails, the lines after it in the `finally` do not run, so what they release stays open. Release first, or put the `await` in its own `try`.";
const HIDDEN_MESSAGE =
  "When this `await` fails, its error replaces the one that the `catch` rethrows, so the cause is lost. Catch its failure on its own.";

const HANDLERS_BY_FEWEST_ARGUMENTS = new Map([
  ["allSettled", 1],
  ["catch", 1],
  ["then", 2],
]);

const isHandled = (node: ESTree.AwaitExpression) =>
  Option.exists(unwrapExpression(node.argument), (call) => {
    if (call.type !== "CallExpression") return false;
    const callee = Option.getOrUndefined(unwrapExpression(call.callee));
    if (callee?.type !== "MemberExpression") return false;
    const fewest = Option.map(getPropertyName(callee.property), (name) =>
      HANDLERS_BY_FEWEST_ARGUMENTS.get(name),
    );
    return Option.exists(fewest, (count) => count !== undefined && call.arguments.length >= count);
  });

const failingAwait = (statement: ESTree.Node): Option.Option<ESTree.AwaitExpression> => {
  if (statement.type === "TryStatement") return Option.none();
  for (const child of descendantsOutsideFunctions(statement)) {
    if (child.type === "AwaitExpression" && !isHandled(child)) return Option.some(child);
  }
  return Option.none();
};

const rethrows = (statement: ESTree.Node, name: string) =>
  statement.type === "ThrowStatement" &&
  Option.exists(
    unwrapExpression(statement.argument),
    (value) => value.type === "Identifier" && value.name === name,
  );

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow an `await` that can skip the rest of a `finally`, or hide the error that a `catch` rethrows.",
    },
  },
  create(context) {
    if (isTestFile(context.filename)) return {};

    return {
      TryStatement(node) {
        const last = node.finalizer?.body.at(-1);
        for (const statement of node.finalizer?.body ?? []) {
          const found = failingAwait(statement);
          if (statement !== last && Option.isSome(found)) {
            context.report({ node: found.value, message: SKIPPED_MESSAGE });
          }
        }
      },
      CatchClause(node) {
        const error = node.param;
        if (error?.type !== "Identifier") return;
        const rethrow = node.body.body.findIndex((statement) => rethrows(statement, error.name));
        if (rethrow === -1) return;
        for (const statement of node.body.body.slice(0, rethrow)) {
          const found = failingAwait(statement);
          if (Option.isSome(found)) {
            context.report({ node: found.value, message: HIDDEN_MESSAGE });
          }
        }
      },
    };
  },
});
