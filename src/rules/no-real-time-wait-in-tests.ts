import { defineRule, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { getPropertyName, isIdentifier, unwrapExpression } from "../utils.ts";

const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const TEST_CLOCK_DRIVERS = new Set(["adjust", "setTime"]);
const TIMER_PROMISES_MODULES = new Set(["node:timers/promises", "timers/promises"]);
const TIMER_FUNCTIONS = new Set(["setTimeout", "setInterval", "setImmediate"]);
const SCHEDULE_WAITS = new Set(["spaced", "fixed", "exponential"]);
const TESTER_ROOTS = new Set(["it", "test"]);
const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);

const REAL_CLOCK_MESSAGE =
  "Real-clock wait in a test. Await the `Deferred`/`Queue`/event that marks the milestone, or run under `it.effect` and `TestClock.adjust`. `it.live` is for subprocess/network fixtures, not for sleeping.";
const UNDRIVEN_TEST_CLOCK_MESSAGE =
  "Sleeps on the TestClock never fire without `TestClock.adjust`; this test can only time out.";
const MIXED_CLOCK_MESSAGE =
  "`setTimeout` is wall-clock while `Effect.sleep` here is TestClock; they never meet.";

type Tester = "effect" | "live" | "plain";

interface CalleeChain {
  readonly root: string;
  readonly members: ReadonlyArray<string>;
  readonly calls: ReadonlyArray<ESTree.CallExpression>;
}

const flattenCalleeChain = (callee: unknown): Option.Option<CalleeChain> => {
  const members: Array<string> = [];
  const calls: Array<ESTree.CallExpression> = [];
  let current = unwrapExpression(callee);
  while (Option.isSome(current)) {
    const node = current.value;
    if (node.type === "Identifier") {
      return Option.some({ root: node.name, members: members.toReversed(), calls });
    }
    if (node.type === "CallExpression") {
      calls.push(node);
      current = unwrapExpression(node.callee);
      continue;
    }
    if (node.type === "MemberExpression") {
      const name = getPropertyName(node.property);
      if (Option.isNone(name)) return Option.none();
      members.push(name.value);
      current = unwrapExpression(node.object);
      continue;
    }
    return Option.none();
  }
  return Option.none();
};

const isLayerBlock = (chain: CalleeChain) =>
  chain.root === "layer" || (TESTER_ROOTS.has(chain.root) && chain.members.includes("layer"));

const testerKind = (chain: CalleeChain): Option.Option<Tester> => {
  if (!TESTER_ROOTS.has(chain.root) || chain.members.includes("layer")) return Option.none();
  if (chain.members.includes("live") || chain.members.includes("scopedLive")) {
    return Option.some("live");
  }
  if (chain.members.includes("effect") || chain.members.includes("scoped")) {
    return Option.some("effect");
  }
  return Option.some("plain");
};

const excludesTestServices = (chain: CalleeChain) =>
  chain.calls.some((call) =>
    call.arguments.some((argument) => {
      const expression = unwrapExpression(argument);
      if (Option.isNone(expression) || expression.value.type !== "ObjectExpression") return false;
      return expression.value.properties.some((property) => {
        if (property.type !== "Property") return false;
        const key = getPropertyName(property.key);
        const value = unwrapExpression(property.value);
        return (
          Option.isSome(key) &&
          key.value === "excludeTestServices" &&
          Option.isSome(value) &&
          value.value.type === "Literal" &&
          value.value.value === true
        );
      });
    }),
  );

const calleeChainOfCallTaking = (
  current: ESTree.Node,
  argument: ESTree.Node,
): Option.Option<CalleeChain> => {
  if (current.type !== "CallExpression") return Option.none();
  if (!current.arguments.some((candidate) => candidate === argument)) return Option.none();
  return flattenCalleeChain(current.callee);
};

const isLiveLayerBlock = (chain: CalleeChain) => isLayerBlock(chain) && excludesTestServices(chain);

const clockOfNearestEnclosingTest = (node: ESTree.Node): Option.Option<Tester> => {
  let child: ESTree.Node = node;
  let current = node.parent;
  let tester: Option.Option<Tester> = Option.none();
  while (current !== null) {
    const chain = calleeChainOfCallTaking(current, child);
    if (Option.isSome(chain) && Option.isNone(tester)) {
      tester = testerKind(chain.value);
      if (Option.isSome(tester) && tester.value !== "effect") return tester;
    } else if (Option.isSome(chain) && isLiveLayerBlock(chain.value)) {
      return Option.some("live");
    }
    child = current;
    current = current.parent;
  }
  return tester;
};

const memberCallName = (callee: unknown): Option.Option<readonly [string, string]> => {
  const expression = unwrapExpression(callee);
  if (Option.isNone(expression) || expression.value.type !== "MemberExpression") {
    return Option.none();
  }
  const object = unwrapExpression(expression.value.object);
  const property = getPropertyName(expression.value.property);
  if (Option.isNone(property) || Option.isNone(object) || object.value.type !== "Identifier") {
    return Option.none();
  }
  return Option.some([object.value.name, property.value] as const);
};

const LOOPS = new Set([
  "DoWhileStatement",
  "ForInStatement",
  "ForOfStatement",
  "ForStatement",
  "WhileStatement",
]);

const isUnconditionalStatementOfLoopBody = (node: ESTree.Node): boolean => {
  let statement: ESTree.Node | null = node.parent;
  while (statement !== null && statement.type !== "ExpressionStatement") {
    if (FUNCTIONS.has(statement.type)) return false;
    statement = statement.parent;
  }
  const block = statement?.parent ?? null;
  if (block === null) return false;
  if (LOOPS.has(block.type)) return true;
  return block.type === "BlockStatement" && block.parent !== null && LOOPS.has(block.parent.type);
};

const isPromiseExecutor = (fn: ESTree.Node) => {
  const parent = fn.parent;
  return (
    parent?.type === "NewExpression" &&
    parent.arguments[0] === fn &&
    isIdentifier(unwrapExpression(parent.callee), "Promise")
  );
};

const isInsidePromiseExecutor = (node: ESTree.Node): boolean => {
  let current = node.parent;
  while (current !== null) {
    if (FUNCTIONS.has(current.type)) return isPromiseExecutor(current);
    current = current.parent;
  }
  return false;
};

interface TimerPromiseImports {
  readonly locals: Set<string>;
  readonly namespaces: Set<string>;
}

const recordTimerPromiseImports = (
  node: ESTree.ImportDeclaration,
  imports: TimerPromiseImports,
) => {
  if (!TIMER_PROMISES_MODULES.has(node.source.value)) return;
  for (const specifier of node.specifiers) {
    if (specifier.type === "ImportNamespaceSpecifier") {
      imports.namespaces.add(specifier.local.name);
    } else if (specifier.type === "ImportSpecifier") {
      const imported = getPropertyName(specifier.imported);
      if (Option.isSome(imported) && TIMER_FUNCTIONS.has(imported.value)) {
        imports.locals.add(specifier.local.name);
      }
    }
  }
};

const isTimerPromiseCall = (callee: unknown, imports: TimerPromiseImports) => {
  const expression = unwrapExpression(callee);
  if (Option.isNone(expression)) return false;
  if (expression.value.type === "Identifier") {
    return imports.locals.has(expression.value.name);
  }
  return Option.match(memberCallName(callee), {
    onNone: () => false,
    onSome: ([object, property]) => imports.namespaces.has(object) && TIMER_FUNCTIONS.has(property),
  });
};

const isCallbackTimer = (callee: unknown, imports: TimerPromiseImports) => {
  const expression = unwrapExpression(callee);
  return (
    Option.isSome(expression) &&
    expression.value.type === "Identifier" &&
    TIMER_FUNCTIONS.has(expression.value.name) &&
    !imports.locals.has(expression.value.name)
  );
};

const isRealClockWait = (object: string, property: string) =>
  (object === "Effect" && (property === "sleep" || property === "delay")) ||
  (object === "Schedule" && SCHEDULE_WAITS.has(property));

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow real-clock waits in tests; await the milestone or drive the TestClock instead.",
    },
  },
  create(context) {
    if (!TEST_FILE_PATTERN.test(context.filename)) return {};
    let drivesTestClock = false;
    const reportsUnlessFileDrivesTestClock: Array<{ node: ESTree.Node; message: string }> = [];
    const imports: TimerPromiseImports = { locals: new Set(), namespaces: new Set() };

    return {
      ImportDeclaration: (node) => recordTimerPromiseImports(node, imports),
      CallExpression(node) {
        const reportFor = (message: string) => context.report({ node: node.callee, message });

        if (
          isTimerPromiseCall(node.callee, imports) ||
          (isCallbackTimer(node.callee, imports) && isInsidePromiseExecutor(node))
        ) {
          const tester = clockOfNearestEnclosingTest(node);
          reportFor(
            Option.isSome(tester) && tester.value === "effect"
              ? `${REAL_CLOCK_MESSAGE} ${MIXED_CLOCK_MESSAGE}`
              : REAL_CLOCK_MESSAGE,
          );
          return;
        }

        const name = memberCallName(node.callee);
        if (Option.isNone(name)) return;
        const [object, property] = name.value;
        if (object === "TestClock" && TEST_CLOCK_DRIVERS.has(property)) {
          drivesTestClock = true;
          return;
        }
        if (!isRealClockWait(object, property)) return;
        const isSleep = object === "Effect" && property === "sleep";

        const tester = clockOfNearestEnclosingTest(node);
        const inSharedHelperThatMayServeTestClockTests = Option.isNone(tester);
        if (inSharedHelperThatMayServeTestClockTests) {
          if (isUnconditionalStatementOfLoopBody(node)) {
            reportFor(REAL_CLOCK_MESSAGE);
          } else {
            reportsUnlessFileDrivesTestClock.push({
              node: node.callee,
              message: REAL_CLOCK_MESSAGE,
            });
          }
          return;
        }
        if (tester.value !== "effect") {
          reportFor(REAL_CLOCK_MESSAGE);
        } else if (isSleep) {
          reportsUnlessFileDrivesTestClock.push({
            node: node.callee,
            message: UNDRIVEN_TEST_CLOCK_MESSAGE,
          });
        }
      },
      "Program:exit"() {
        if (drivesTestClock) return;
        for (const report of reportsUnlessFileDrivesTestClock) context.report(report);
      },
    };
  },
});
