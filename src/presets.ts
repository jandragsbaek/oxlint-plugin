import type { OxlintConfig, OxlintOverride } from "oxlint";
import * as NodePath from "node:path";

const siblingIndexTsInSourceOrIndexMjsOnceBuilt = `index${NodePath.extname(import.meta.filename)}`;
const PLUGIN_PATH = NodePath.join(import.meta.dirname, siblingIndexTsInSourceOrIndexMjsOnceBuilt);
const jsPlugins: OxlintConfig["jsPlugins"] = [PLUGIN_PATH];

export const TEST_FILES = [
  "**/*.{test,spec,testkit}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
  "**/{test,tests,__tests__,testkit,testing,fixtures,integration}/**",
];

interface FileScope {
  readonly files: ReadonlyArray<string>;
  readonly excludeFiles?: ReadonlyArray<string>;
}

const scoped = (
  scope: FileScope,
  rules: NonNullable<OxlintOverride["rules"]>,
  testFiles: "skip" | "check" = "skip",
): OxlintOverride => {
  const excludeFiles = [...(testFiles === "skip" ? TEST_FILES : []), ...(scope.excludeFiles ?? [])];
  return {
    files: [...scope.files],
    ...(excludeFiles.length > 0 ? { excludeFiles } : {}),
    rules,
  };
};

export const recommended: OxlintConfig = {
  plugins: ["eslint", "oxc", "unicorn", "typescript"],
  jsPlugins,
  categories: {
    correctness: "warn",
    suspicious: "warn",
    perf: "warn",
  },
  rules: {
    "eslint/no-await-in-loop": "off",
    "eslint/no-control-regex": "off",
    "eslint/no-empty-pattern": "error",
    "eslint/no-new": "error",
    "eslint/no-shadow": "off",
    "eslint/no-underscore-dangle": "off",
    "eslint/no-unneeded-ternary": "error",
    "eslint/no-unsafe-optional-chaining": "error",
    "eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
    ],
    "oxc/no-accumulating-spread": "error",
    "oxc/no-map-spread": "off",
    "typescript/no-extraneous-class": "error",
    "typescript/no-this-alias": "off",
    "unicorn/consistent-function-scoping": "off",
    "unicorn/no-array-reverse": "off",
    "unicorn/no-array-sort": "off",
    "unicorn/no-new-array": "off",
    "unicorn/no-useless-fallback-in-spread": "error",
    "unicorn/no-useless-spread": "error",
    "unicorn/prefer-add-event-listener": "off",
    "unicorn/prefer-array-find": "off",
    "unicorn/prefer-set-has": "off",
    "unicorn/prefer-string-starts-ends-with": "off",
    "unicorn/require-module-specifiers": "error",
    "jandragsbaek/max-file-lines": "error",
    "jandragsbaek/max-file-lines-hard": "error",
    "jandragsbaek/namespace-node-imports": "error",
    "jandragsbaek/no-cleanup-after-await": "error",
    "jandragsbaek/no-date-parse-validation": "error",
    "jandragsbaek/no-explanatory-comments": "error",
    "jandragsbaek/no-split-character-excerpt": "error",
    "jandragsbaek/no-unscoped-has": "error",
    "jandragsbaek/require-suppression-reason": "error",
  },
  options: {
    reportUnusedDisableDirectives: "error",
  },
};

const FUNCTION_LINES_MAX_SO_A_FUNCTION_FITS_ON_ONE_SCREEN = 70;

const tigerStyleKeepsNestedBranchesAndMainFirst = {
  "eslint/no-else-return": "off",
  "eslint/no-lonely-if": "off",
  "eslint/no-use-before-define": "off",
  "unicorn/no-lonely-if": "off",
} as const;

const COMPLEXITY_MAX_SO_A_FUNCTION_HAS_FEW_PATHS_TO_TEST = 20;

const pedanticRulesThatRepeatOrFightTigerStyle = {
  "eslint/max-classes-per-file": "off",
  "eslint/max-lines": "off",
  "eslint/no-redeclare": "off",
  "eslint/require-await": "off",
  "typescript/prefer-readonly-parameter-types": "off",
  "unicorn/no-useless-switch-case": "off",
  "unicorn/no-useless-undefined": "off",
  "unicorn/prefer-query-selector": "off",
} as const;

export const tigerStyle: OxlintConfig = {
  plugins: ["eslint", "oxc", "unicorn", "typescript"],
  categories: {
    correctness: "error",
    suspicious: "error",
    perf: "error",
    pedantic: "error",
  },
  rules: {
    "eslint/complexity": ["error", { max: COMPLEXITY_MAX_SO_A_FUNCTION_HAS_FEW_PATHS_TO_TEST }],
    "eslint/curly": ["error", "multi-line"],
    "eslint/eqeqeq": ["error", "always", { null: "ignore" }],
    "eslint/max-depth": ["error", { max: 3 }],
    "eslint/max-lines-per-function": [
      "error",
      {
        max: FUNCTION_LINES_MAX_SO_A_FUNCTION_FITS_ON_ONE_SCREEN,
        skipBlankLines: false,
        skipComments: false,
        IIFEs: true,
      },
    ],
    "eslint/max-nested-callbacks": ["error", { max: 3 }],
    "eslint/max-params": ["error", { max: 3 }],
    "eslint/no-await-in-loop": "error",
    "eslint/no-bitwise": "error",
    "eslint/no-constant-condition": ["error", { checkLoops: "all" }],
    "eslint/no-duplicate-imports": "error",
    "eslint/no-empty": "error",
    "eslint/no-empty-function": "error",
    "eslint/no-implicit-coercion": "error",
    "eslint/no-negated-condition": "error",
    "eslint/no-nested-ternary": "error",
    "eslint/no-param-reassign": "error",
    "eslint/no-var": "error",
    "eslint/prefer-const": "error",
    "eslint/radix": "error",
    "typescript/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
    "typescript/no-dynamic-delete": "error",
    "typescript/no-empty-object-type": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-floating-promises": "error",
    "typescript/no-import-type-side-effects": "error",
    "typescript/no-misused-promises": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/no-this-alias": "error",
    "typescript/no-unnecessary-condition": "error",
    "typescript/only-throw-error": "error",
    "typescript/prefer-promise-reject-errors": "error",
    "typescript/require-array-sort-compare": "error",
    "typescript/strict-boolean-expressions": [
      "error",
      { allowString: false, allowNumber: false, allowNullableObject: false },
    ],
    "typescript/switch-exhaustiveness-check": "error",
    "unicorn/no-negation-in-equality-check": "error",
    "unicorn/no-new-buffer": "error",
    "unicorn/require-array-join-separator": "error",
    "unicorn/require-number-to-fixed-digits-argument": "error",
    ...tigerStyleKeepsNestedBranchesAndMainFirst,
    ...pedanticRulesThatRepeatOrFightTigerStyle,
  },
  overrides: [
    {
      files: TEST_FILES,
      rules: { "eslint/max-lines-per-function": "off", "eslint/max-nested-callbacks": "off" },
    },
  ],
  options: {
    typeAware: true,
    denyWarnings: true,
    reportUnusedDisableDirectives: "error",
  },
};

const ASSERTION_FUNCTIONS = ["expect", "expectTypeOf", "assert", "assert.*", "NodeAssert.*"];
const PASSES_FOR_ALMOST_ANY_VALUE =
  "Passes for almost any value. Assert the exact value the code must give.";

const skipFocusAndTodoBelongToNoTestTimeoutOrUnreasonedSkip = {
  "vitest/no-disabled-tests": "off",
  "vitest/no-focused-tests": "off",
  "vitest/warn-todo": "off",
} as const;

export const tests: OxlintConfig = {
  plugins: ["vitest"],
  jsPlugins,
  rules: {
    "jandragsbaek/no-absence-only-assertion": "error",
    "jandragsbaek/no-constant-test": "error",
    "jandragsbaek/no-dom-test-environment": "error",
    "jandragsbaek/no-float-noise-oracle": "error",
    "jandragsbaek/no-index-order-oracle": "error",
    "jandragsbaek/no-mock-echo": "error",
    "jandragsbaek/no-mocked-subject": "error",
    "jandragsbaek/no-polling-loop-in-tests": "error",
    "jandragsbaek/no-real-time-wait-in-tests": "error",
    "jandragsbaek/no-swallowed-assertion": "error",
    "jandragsbaek/no-tautological-assertion": "error",
    "jandragsbaek/no-test-in-loop": "error",
    "jandragsbaek/no-test-timeout-or-unreasoned-skip": "error",
    "jandragsbaek/no-vacuous-matcher": "error",
    "jandragsbaek/no-wall-clock-in-tests": "error",
    "jandragsbaek/prefer-returned-cleanup": "error",
  },
  overrides: [
    {
      files: TEST_FILES,
      rules: {
        ...skipFocusAndTodoBelongToNoTestTimeoutOrUnreasonedSkip,
        "vitest/require-mock-type-parameters": "off",
        "vitest/expect-expect": ["error", { assertFunctionNames: ASSERTION_FUNCTIONS }],
        "vitest/no-conditional-expect": "error",
        "vitest/no-identical-title": "error",
        "vitest/no-restricted-matchers": [
          "error",
          {
            toBeDefined: PASSES_FOR_ALMOST_ANY_VALUE,
            toBeTruthy: PASSES_FOR_ALMOST_ANY_VALUE,
            toBeFalsy: PASSES_FOR_ALMOST_ANY_VALUE,
            "not.toBeNull": PASSES_FOR_ALMOST_ANY_VALUE,
            "not.toBeUndefined": PASSES_FOR_ALMOST_ANY_VALUE,
          },
        ],
        "vitest/prefer-called-with": "error",
        "vitest/require-to-throw-message": "error",
        "vitest/valid-expect": "error",
        "vitest/valid-expect-in-promise": "error",
        "vitest/valid-title": ["error", { ignoreTypeOfDescribeName: true }],
      },
    },
  ],
};

const pedanticRulesThatMisreadEffect = {
  "react/rules-of-hooks": "off",
  "unicorn/no-array-callback-reference": "off",
  "unicorn/prefer-top-level-await": "off",
} as const;

export const effect: OxlintConfig = {
  jsPlugins,
  rules: {
    ...pedanticRulesThatMisreadEffect,
    "jandragsbaek/no-inline-schema-compile": "error",
    "jandragsbaek/no-manual-effect-runtime-in-tests": "error",
    "jandragsbaek/prefer-catch-tags": "error",
    "jandragsbaek/prefer-effect-fn": "error",
  },
  overrides: [{ files: TEST_FILES, rules: { "jandragsbaek/prefer-effect-fn": "off" } }],
};

export const react: OxlintConfig = {
  plugins: ["react"],
  jsPlugins,
  rules: {
    "react-hooks/exhaustive-deps": "off",
    "react-in-jsx-scope": "off",
    "react/capitalized-calls": "error",
    "react/exhaustive-effect-dependencies": "error",
    "react/immutability": "error",
    "react/memo-dependencies": "error",
    "react/no-array-index-key": "error",
    "react/no-object-type-as-default-prop": "off",
    "react/no-unstable-nested-components": "error",
    "react/purity": "error",
    "react/refs": "error",
    "react/set-state-in-effect": "error",
    "react/static-components": "error",
    "jandragsbaek/no-unreasoned-state-sync": "error",
  },
};

const compilerMemoizesContextValues = { "react/jsx-no-constructed-context-values": "off" } as const;

export const reactCompiler = (scope: FileScope): OxlintConfig => ({
  jsPlugins,
  overrides: [
    scoped(
      scope,
      {
        "react/globals": "error",
        "react/hooks": "error",
        ...compilerMemoizesContextValues,
        "react/preserve-manual-memoization": "error",
        "react/set-state-in-render": "error",
        "react/unsupported-syntax": "error",
        "jandragsbaek/no-manual-memo": "error",
      },
      "check",
    ),
    scoped(scope, { "jandragsbaek/no-hookless-use-function": "error" }),
  ],
});

export const productCopy = (scope: FileScope): OxlintConfig => ({
  jsPlugins,
  overrides: [
    scoped(scope, {
      "jandragsbaek/no-em-dash-copy": "error",
      "jandragsbaek/no-uncounted-plural": "error",
    }),
  ],
});

export const uiText = (scope: FileScope & { readonly message?: string }): OxlintConfig => ({
  jsPlugins,
  overrides: [
    scoped(scope, {
      "jandragsbaek/no-untranslated-ui-text":
        scope.message === undefined ? "error" : ["error", { message: scope.message }],
    }),
  ],
});

export const theming = (scope: FileScope & { readonly message?: string }): OxlintConfig => ({
  jsPlugins,
  overrides: [
    scoped(scope, {
      "jandragsbaek/no-raw-color":
        scope.message === undefined ? "error" : ["error", { message: scope.message }],
    }),
  ],
});
