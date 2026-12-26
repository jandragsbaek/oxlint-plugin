import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins";
import * as Option from "effect/Option";

import {
  descendants,
  isTestFile,
  parseAssertion,
  testCallback,
  type Assertion,
} from "../test-assertions.ts";
import { unwrapExpression } from "../utils.ts";

const TEXT_MATCHERS = new Set(["toContain", "toMatch"]);
const ASSERT_METHODS_FOR_ABSENCE = new Set(["doesNotMatch", "notInclude", "notMatch"]);

const MESSAGE =
  "This test only checks what the text does not contain, so an empty page or an error page passes. Also assert something that the right text does contain.";

const subjectOf = (assertion: Assertion): Option.Option<ESTree.Node> =>
  assertion.kind === "expect" ? assertion.actual : Option.fromNullishOr(assertion.args[0]);

const PARTS_THAT_NAME_A_TEXT = new Set(["AwaitExpression", "Identifier", "YieldExpression"]);

const textsNamedIn = (node: ESTree.Node, sourceCode: SourceCode): ReadonlyArray<string> =>
  [node, ...descendants(node)].flatMap((child) =>
    PARTS_THAT_NAME_A_TEXT.has(child.type) ? [sourceCode.getText(child)] : [],
  );

const GLOBAL_HELPERS = new Set(["Array", "JSON", "Object", "String"]);

const isGlobalHelper = (node: ESTree.Node) =>
  node.type === "Identifier" && GLOBAL_HELPERS.has(node.name);

const textName = (node: ESTree.Node, sourceCode: SourceCode): Option.Option<string> =>
  Option.flatMap(unwrapExpression(node), (value) => {
    if (PARTS_THAT_NAME_A_TEXT.has(value.type)) return Option.some(sourceCode.getText(value));
    if (value.type === "MemberExpression") return textName(value.object, sourceCode);
    if (value.type !== "CallExpression") return Option.none();
    const callee = Option.getOrUndefined(unwrapExpression(value.callee));
    const isMethodOfText = callee?.type === "MemberExpression" && !isGlobalHelper(callee.object);
    const source = isMethodOfText ? callee.object : value.arguments[0];
    return source === undefined ? Option.none() : textName(source, sourceCode);
  });

const isAbsence = (assertion: Assertion) =>
  assertion.kind === "expect"
    ? assertion.negated && TEXT_MATCHERS.has(assertion.matcher)
    : ASSERT_METHODS_FOR_ABSENCE.has(assertion.method);

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow a text that a test checks only for what it lacks, since an empty or failed answer passes.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      CallExpression(node) {
        const callback = testCallback(node);
        if (Option.isNone(callback)) return;
        const assertions = [...descendants(callback.value)].flatMap((child) =>
          child.type === "CallExpression" ? Option.toArray(parseAssertion(child)) : [],
        );
        const provenTexts = new Set(
          assertions
            .filter((assertion) => !isAbsence(assertion))
            .flatMap((assertion) =>
              Option.toArray(subjectOf(assertion)).flatMap((node) =>
                textsNamedIn(node, context.sourceCode),
              ),
            ),
        );
        const reported = new Set<string>();
        for (const assertion of assertions.filter(isAbsence)) {
          const name = Option.flatMap(subjectOf(assertion), (subject) =>
            textName(subject, context.sourceCode),
          );
          if (Option.isNone(name)) continue;
          if (provenTexts.has(name.value) || reported.has(name.value)) continue;
          reported.add(name.value);
          context.report({ node: assertion.call, message: MESSAGE });
        }
      },
    };
  },
});
