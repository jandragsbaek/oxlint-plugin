import { defineRule, type ESTree, type Reference, type Variable } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { isTestFile } from "../test-assertions.ts";
import { unwrapExpression } from "../utils.ts";

const TEARDOWN_OF = new Map([
  ["beforeAll", "afterAll"],
  ["beforeEach", "afterEach"],
]);

const hookAround = (node: ESTree.Node): Option.Option<string> => {
  for (let current: ESTree.Node | null = node; current !== null; current = current.parent) {
    if (current.type !== "CallExpression") continue;
    const callee = unwrapExpression(current.callee);
    if (Option.isNone(callee) || callee.value.type !== "Identifier") continue;
    if (/^(?:before|after)(?:All|Each)$/u.test(callee.value.name)) {
      return Option.some(callee.value.name);
    }
  }
  return Option.none();
};

const isOnlyCalled = ({ identifier }: Reference) => {
  const { parent } = identifier;
  return (
    parent.type === "CallExpression" &&
    parent.callee === identifier &&
    parent.arguments.length === 0
  );
};

const setupHook = (variable: Variable): Option.Option<string> => {
  const writes = variable.references.filter((reference) => reference.isWrite() && !reference.init);
  const reads = variable.references.filter((reference) => !reference.isWrite());
  const [write] = writes;
  const [read] = reads;
  if (writes.length !== 1 || reads.length !== 1) return Option.none();
  if (write === undefined || read === undefined || !isOnlyCalled(read)) return Option.none();
  return Option.filter(hookAround(write.identifier), (hook) => {
    const teardown = hookAround(read.identifier);
    return Option.isSome(teardown) && teardown.value === TEARDOWN_OF.get(hook);
  });
};

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer the function that a setup hook returns as cleanup over a variable and a teardown hook.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      VariableDeclaration(node) {
        if (node.kind !== "let") return;
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          const hook = setupHook(variable);
          if (Option.isNone(hook)) continue;
          context.report({
            node,
            message: `Vitest runs the function that \`${hook.value}\` returns as cleanup. Return the cleanup, and drop this variable and the \`${TEARDOWN_OF.get(hook.value) ?? "teardown"}\` hook.`,
          });
        }
      },
    };
  },
});
