import { definePlugin } from "@oxlint/plugins";

import noVacuousMatcher from "./rules/no-vacuous-matcher.ts";
import noSwallowedAssertion from "./rules/no-swallowed-assertion.ts";
import noMockedSubject from "./rules/no-mocked-subject.ts";
import noMockEcho from "./rules/no-mock-echo.ts";
import noFloatNoiseOracle from "./rules/no-float-noise-oracle.ts";
import noConstantTest from "./rules/no-constant-test.ts";
import maxFileLines from "./rules/max-file-lines.ts";
import maxFileLinesHard from "./rules/max-file-lines-hard.ts";
import namespaceNodeImports from "./rules/namespace-node-imports.ts";
import noDomTestEnvironment from "./rules/no-dom-test-environment.ts";
import noEmDashCopy from "./rules/no-em-dash-copy.ts";
import noExplanatoryComments from "./rules/no-explanatory-comments.ts";
import noHooklessUseFunction from "./rules/no-hookless-use-function.ts";
import noInlineSchemaCompile from "./rules/no-inline-schema-compile.ts";
import noManualEffectRuntimeInTests from "./rules/no-manual-effect-runtime-in-tests.ts";
import noManualMemo from "./rules/no-manual-memo.ts";
import noRawColor from "./rules/no-raw-color.ts";
import noTautologicalAssertion from "./rules/no-tautological-assertion.ts";
import noPollingLoopInTests from "./rules/no-polling-loop-in-tests.ts";
import noRealTimeWaitInTests from "./rules/no-real-time-wait-in-tests.ts";
import noTestInLoop from "./rules/no-test-in-loop.ts";
import noTestTimeoutOrUnreasonedSkip from "./rules/no-test-timeout-or-unreasoned-skip.ts";
import noUnreasonedStateSync from "./rules/no-unreasoned-state-sync.ts";
import noUnscopedHas from "./rules/no-unscoped-has.ts";
import noUntranslatedUiText from "./rules/no-untranslated-ui-text.ts";
import noWallClockInTests from "./rules/no-wall-clock-in-tests.ts";
import noIndexOrderOracle from "./rules/no-index-order-oracle.ts";
import noAbsenceOnlyAssertion from "./rules/no-absence-only-assertion.ts";
import preferReturnedCleanup from "./rules/prefer-returned-cleanup.ts";
import noDateParseValidation from "./rules/no-date-parse-validation.ts";
import noSplitCharacterExcerpt from "./rules/no-split-character-excerpt.ts";
import noCleanupAfterAwait from "./rules/no-cleanup-after-await.ts";
import noUncountedPlural from "./rules/no-uncounted-plural.ts";
import preferCatchTags from "./rules/prefer-catch-tags.ts";
import preferEffectFn from "./rules/prefer-effect-fn.ts";
import requireSuppressionReason from "./rules/require-suppression-reason.ts";

export default definePlugin({
  meta: {
    name: "jandragsbaek",
  },
  rules: {
    "no-vacuous-matcher": noVacuousMatcher,
    "no-swallowed-assertion": noSwallowedAssertion,
    "no-mocked-subject": noMockedSubject,
    "no-mock-echo": noMockEcho,
    "no-float-noise-oracle": noFloatNoiseOracle,
    "no-constant-test": noConstantTest,
    "max-file-lines": maxFileLines,
    "max-file-lines-hard": maxFileLinesHard,
    "namespace-node-imports": namespaceNodeImports,
    "no-dom-test-environment": noDomTestEnvironment,
    "no-em-dash-copy": noEmDashCopy,
    "no-explanatory-comments": noExplanatoryComments,
    "no-hookless-use-function": noHooklessUseFunction,
    "no-inline-schema-compile": noInlineSchemaCompile,
    "no-manual-effect-runtime-in-tests": noManualEffectRuntimeInTests,
    "no-manual-memo": noManualMemo,
    "no-polling-loop-in-tests": noPollingLoopInTests,
    "no-raw-color": noRawColor,
    "no-tautological-assertion": noTautologicalAssertion,
    "no-real-time-wait-in-tests": noRealTimeWaitInTests,
    "no-test-in-loop": noTestInLoop,
    "no-test-timeout-or-unreasoned-skip": noTestTimeoutOrUnreasonedSkip,
    "no-unreasoned-state-sync": noUnreasonedStateSync,
    "no-unscoped-has": noUnscopedHas,
    "no-untranslated-ui-text": noUntranslatedUiText,
    "no-wall-clock-in-tests": noWallClockInTests,
    "no-index-order-oracle": noIndexOrderOracle,
    "no-absence-only-assertion": noAbsenceOnlyAssertion,
    "prefer-returned-cleanup": preferReturnedCleanup,
    "no-date-parse-validation": noDateParseValidation,
    "no-split-character-excerpt": noSplitCharacterExcerpt,
    "no-cleanup-after-await": noCleanupAfterAwait,
    "no-uncounted-plural": noUncountedPlural,
    "prefer-catch-tags": preferCatchTags,
    "prefer-effect-fn": preferEffectFn,
    "require-suppression-reason": requireSuppressionReason,
  },
});
