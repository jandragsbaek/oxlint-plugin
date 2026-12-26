# @jandragsbaek/oxlint-plugin

Oxlint rules and presets, learned in real projects and shared between them. The rules keep
tests deterministic, reject tests that cannot fail, and keep Effect code idiomatic, React code
honest about its effects, files short, and code free of comments that explain it. `tigerStyle`
brings TigerBeetle's strict style to TypeScript.

The rules started in [Glose](https://github.com/jandragsbaek/glose) and are adapted from
[T3 Code](https://github.com/pingdotgg/t3code) under its MIT license.

## Install

```bash
pnpm add -D @jandragsbaek/oxlint-plugin
```

## Use

Each preset is an Oxlint config object. Put the ones a project needs in `extends`. They load
the plugin themselves, so `jsPlugins` stays empty.

With [Vite+](https://viteplus.dev), in `vite.config.ts`:

```ts
import { effect, react, recommended, tests } from "@jandragsbaek/oxlint-plugin/presets";
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    extends: [recommended, tests, effect, react],
  },
});
```

With plain Oxlint, in `oxlint.config.ts`:

```ts
import { recommended, tests } from "@jandragsbaek/oxlint-plugin/presets";
import { defineConfig } from "oxlint";

export default defineConfig({ extends: [recommended, tests] });
```

Later entries override earlier ones, and the project's own `rules` and `overrides` override
them all.

### Presets

| Preset                        | For                                                                                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recommended`                 | Any TypeScript project. Built-in rule choices, plus `max-file-lines`, `max-file-lines-hard`, `namespace-node-imports`, `no-explanatory-comments`, `no-unscoped-has`, `require-suppression-reason`. |
| `tigerStyle`                  | Projects that want [TigerStyle](#tigerstyle): strict limits, type-aware rules, warnings fail. Put it after `recommended`.                                                                          |
| `tests`                       | Projects with Vitest tests. Rules that keep tests deterministic and reject [bogus tests](#bogus-tests). The rules read the filename and check only test files.                                     |
| `effect`                      | Projects on [Effect](https://effect.website). `prefer-effect-fn` is off in test files, and three `pedantic` rules that misread Effect code are off.                                                |
| `react`                       | React projects. Strict hook and render rules, and `no-unreasoned-state-sync`.                                                                                                                      |
| `reactCompiler({ files })`    | Files the React Compiler compiles. The compiler owns memoization. Use with `react`.                                                                                                                |
| `productCopy({ files })`      | Code that holds text users or agents read: no em dashes, and no "1 years".                                                                                                                         |
| `uiText({ files, message })`  | Interface code with i18n catalogs: no inline JSX text. `message` tells the reader where the catalogs are.                                                                                          |
| `theming({ files, message })` | Interface code with themes: no color literals (hex, `rgb()`, `oklch()` and the like); colors come from theme tokens. `message` names the tokens.                                                   |

The presets that take `files` skip test files. `excludeFiles` skips more. Globs in `files` and
`excludeFiles` are relative to the config file. Glose's setup:

```ts
extends: [
  recommended,
  tigerStyle,
  tests,
  effect,
  react,
  reactCompiler({ files: ["apps/web/src/**/*.{ts,tsx}"] }),
  productCopy({ files: ["apps/*/src/**", "packages/*/src/**"] }),
  theming({
    files: ["apps/*/src/**"],
    message: "Read a token from apps/web/src/styles/themes instead of a color literal.",
  }),
  uiText({
    files: ["apps/web/src/**"],
    message: "Move this text to apps/web/src/i18n and read it with useT().",
  }),
],
```

### Bogus tests

A test that cannot fail gives coverage but finds no bugs. AI agents write these often, and
people write them too. `tests` rejects the forms that a single file shows:

- A test with no assertion (`vitest/expect-expect`; `expect`, `expectTypeOf`, `assert`,
  `assert.*` and `NodeAssert.*` count).
- A value compared with itself, or a literal with a literal: `expect(user).toEqual(user)`,
  `expect(true).toBe(true)`, `toHaveLength(list.length)` (`no-tautological-assertion`). A
  call or a property read such as `expect(f(1)).toBe(f(1))` passes: two reads can give
  different values.
- A matcher that passes for any value: `toMatchObject({})`, a RegExp in `toMatchObject`, a
  `.length` `>= 0`, `typeof x` checked for truthiness, `toEqual(expect.anything())`
  (`no-vacuous-matcher`), and `toBeDefined`, `toBeTruthy`, `toBeFalsy`, `not.toBeNull`,
  `not.toBeUndefined` (`vitest/no-restricted-matchers`).
- A test that calls no code and checks only data it made, or a relation between constants
  (`no-constant-test`). That invariant goes next to the constants as an `assert` or a
  `satisfies` type. A test that pins an imported value to a literal, such as
  `expect(DEFAULT_TIMEOUT_MS).toBe(30_000)`, is a contract and passes.
- An assertion on what the test told a mock to return (`no-mock-echo`), and a test file that
  mocks the module it tests, by relative path (`no-mocked-subject`).
- An expected value with floating-point rounding noise, such as `toBe(0.30000000000000004)`:
  the test copied the output (`no-float-noise-oracle`).
- A text that is checked only for what it lacks (`no-absence-only-assertion`), and an order check on
  two `indexOf` results (`no-index-order-oracle`): both pass when the text is missing.
- An assertion that a `catch` swallows (`no-swallowed-assertion`) or that runs only in a `catch`
  or an `if` (`vitest/no-conditional-expect`).
- `toThrow()` with no message (`vitest/require-to-throw-message`), `toHaveBeenCalled()` with no
  arguments (`vitest/prefer-called-with`), and an async assertion that is not awaited
  (`vitest/valid-expect`, `vitest/valid-expect-in-promise`).

`tests` turns on Oxlint's `vitest` plugin, so the categories that a project turns on also
apply to its rules. `no-test-timeout-or-unreasoned-skip` owns skipped, focused and `todo`
tests, so `vitest/no-disabled-tests`, `vitest/no-focused-tests` and `vitest/warn-todo` are off.

No lint sees a test that an agent weakened to pass, or a test that runs the code but checks
too little. Review the test diff, and use mutation testing to show that a test can fail.

### TigerStyle

`tigerStyle` applies TigerBeetle's
[TIGER_STYLE.md](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md) to
TypeScript, as far as built-in Oxlint rules reach. Put it after `recommended`: in the other
order, `recommended` turns `no-await-in-loop` and `no-this-alias` off again.

Each item names the TigerStyle rule, then what the preset checks for it:

- **Compiler warnings at the strictest setting:** the `correctness`, `suspicious`, `perf` and
  `pedantic` categories are errors, any warning fails the run (`denyWarnings`), and an unused
  disable directive is an error. See [Pedantic rules](#pedantic-rules).
- **A limit on everything:** 70 lines per function, counting blank lines and comments. The 70 is
  TigerStyle's number. Block depth 3, 3 parameters, 3 nested callbacks and a complexity of 20 are
  this preset's numbers. Test files skip the function length and callback limits. A loop
  condition cannot be a constant: `checkLoops: "all"` adds `while (true)` to what
  `no-constant-condition` rejects. A `while (true)` that must not end, such as an event loop,
  needs a disable directive, and `recommended` makes the directive give its reason.
- **Simple, explicit control flow:** braces on an `if` unless its body is one line that starts
  on the line where the condition ends (`curly`), and no nested ternaries.
- **Negations are not easy:** no `!`, `!=` or `!==` condition in a ternary or in an `if` with a
  plain `else` (an `else if` is allowed), and no `!a === b`.
- **All errors are handled:** no floating promise expressions: await, return or handle the
  promise, or mark it with `void`. A promise is not a condition, and an async function is not a
  callback that must return `void`. `Promise.reject` takes an error. `throw` takes an error, or
  a value of type `unknown` or `any`. No empty block statements such as `catch {}` (`no-empty`).
  A `switch` over a union of literals has a `case` for each member. See
  [Exhaustive `switch`](#exhaustive-switch).
- **The positive and the negative space:** a condition is a boolean. Strings, numbers, nullable
  values and `any` are not conditions, so the code says which case it checks. No non-null
  assertions.
- **Options at the call site, not defaults:** the `parseInt` radix, the `sort` comparator
  (string arrays excepted; Oxlint 1.91 does not check `a?.sort()`), the `join` separator, the
  `toFixed` digits, and `Buffer.alloc` or `Buffer.from` over the deprecated `new Buffer()`. No
  implicit coercion (`+x`, `!!x`).
- **Batching:** no `await` directly in a loop body.
- **The smallest scope, no aliases:** `const` when a variable is never reassigned, no `var`, and
  no aliases of `this`.

`no-bitwise` is the preset's own: TypeScript's bitwise operators make 32-bit integers of numbers,
and `&` is often a typo for `&&`.

TigerStyle keeps some forms that Oxlint rules reject. The preset turns those rules off, so the
forms stay allowed, also when a project turns on the `restriction` category:

- `else { if }` trees in place of `else if` chains (`eslint/no-lonely-if`).
- Nested `if`s in place of compound conditions (`unicorn/no-lonely-if`).
- An `else` after a `return`, so an `if` can handle both spaces (`no-else-return`).
- The main function before its helpers (`no-use-before-define`).

No Oxlint rule checks these TigerStyle rules, so code review checks them:

- Assertions: an average of at least two per function. Pair them: check one property on two
  code paths. Check the positive and the negative space. See [Assertions in a web or RPC
  service](#assertions-in-a-web-or-rpc-service).
- No recursion, and a fixed upper bound on each loop and queue. `for (;;)` passes.
- Lines of at most 100 columns. Vite+'s formatter wraps code at 100 columns by default, but a long
  string or URL stays on its line.
- Names: units and qualifiers last (`latencyMsMax`), no abbreviated variable names (except
  integers given to a sort or a matrix calculation), callbacks last in the parameter list.

One rule is different on purpose. TigerStyle puts the reason for the code in comments, but
`recommended` rejects explanatory comments (see [Comments](#comments)). Names, types, commit
messages and suppression reasons carry the reason.

The type-aware rules need `oxlint-tsgolint`. [Vite+](https://viteplus.dev) ships it; with plain
Oxlint, add it to the project. The preset turns on `typeAware` for you.

Turn on these compiler options too; a lint preset cannot set them:

```json
"strict": true,
"noUncheckedIndexedAccess": true,
"exactOptionalPropertyTypes": true,
"noImplicitOverride": true,
"noImplicitReturns": true,
"noFallthroughCasesInSwitch": true,
"noPropertyAccessFromIndexSignature": true,
"allowUnreachableCode": false,
"allowUnusedLabels": false
```

#### Pedantic rules

Oxlint's `pedantic` category holds strict rules that find real bugs but can also report correct
code. `tigerStyle` turns on the whole category, so new `pedantic` rules from an Oxlint update
come in with it. The category applies to every Oxlint plugin that a config turns on: with
`tests`, it rejects conditionals in tests (`vitest/no-conditional-in-test`); with `react`, it
rejects `target="_blank"` on an external or dynamic link without `rel="noreferrer"`, and
unescaped entities in JSX text.

The preset changes the options of two `pedantic` rules:

- `eqeqeq` allows `== null`, because it checks for `null` and `undefined` together.
- `typescript/no-confusing-void-expression` allows an arrow function that returns a `void` call,
  such as `() => console.log(item)`.

It also turns on these single rules from other categories:

- `complexity` at 20, `no-param-reassign`, `no-empty-function` and `no-duplicate-imports`.
- `typescript/no-explicit-any`, `no-dynamic-delete`, `no-empty-object-type`,
  `no-import-type-side-effects`, and `no-unnecessary-condition` (from `nursery`).

These `pedantic` rules are off, because they repeat a rule of this plugin or fight a TigerStyle
form:

- `max-lines` and `max-classes-per-file`: `max-file-lines` limits the file.
- `no-redeclare`: TypeScript code gives a value and its type the same name, such as a Schema.
- `eslint/require-await`: `typescript/require-await` uses the types and stays on.
- `typescript/prefer-readonly-parameter-types`: it rejects almost every parameter of a library
  type.
- `unicorn/no-useless-switch-case`: it rejects the `case` lines that
  `switch-exhaustiveness-check` needs.
- `unicorn/no-useless-undefined`: it fights `consistent-return`.
- `unicorn/prefer-query-selector`: `getElementById` needs no `CSS.escape` for an id from
  `useId()`.

`effect` turns off three more, because they misread Effect code: `react/rules-of-hooks` reads
`Service.use` as a React Hook, `unicorn/no-array-callback-reference` rejects point-free calls such
as `Effect.flatMap(decode)`, and `unicorn/prefer-top-level-await` reads `Effect.catch` as a
Promise `catch`.

`require-unicode-regexp` asks for the `u` or the `v` flag on each regex, and Oxlint does not add
it for you. Check each regex before you add one, because both flags change what some regexes
match:

- With `i`, `[a-z]` and `\w` also match `ſ` (U+017F) and the Kelvin sign `K` (U+212A). A regex
  that accepts input, such as a URL scheme check, then accepts `httpſ://`. Write `[A-Za-z]` and
  drop the `i`.
- `.` and `[^…]` match one code point, not one UTF-16 code unit. Many emoji are two code units,
  so code that keeps the length of a text, such as a replace with spaces, then makes the text
  shorter.

#### Assertions in a web or RPC service

TigerStyle's asserts fit a process that owns its state: a failed assert stops the process before
it writes bad state, and a restart is cheap. A web or RPC handler is different. The database
holds the state, a crash also ends the other requests in flight, and most bad data comes in at the
boundary. So in such a service:

- Use one `assert(condition: boolean, message: string): asserts condition` helper. Its
  `boolean` parameter makes the condition explicit, as `strict-boolean-expressions` does for an
  `if`, and its `asserts` return type narrows the type. Use it in place of `!` and `as`.
- Put the two asserts per function where bugs cost the most: domain logic such as money, state
  machines, sync and permissions. Handlers and glue code that a schema and the types already
  check do not need them.
- Check input at the boundary with a schema, not with asserts. Keep invariants on stored data in
  database constraints.
- A failed assert fails the request and alerts. The request error handler catches the assertion
  error, reports it and answers with a server error, so the process keeps serving other requests.
  An assert at startup, on config or constants, stops the process.
- An invariant between constants goes next to the constants, not in a test
  (`no-constant-test`).

#### Exhaustive `switch`

Take the `label` function below without its `default`: each `case` returns, and the `switch`
handles each member of `Kind`. `consistent-return` still reports "Function 'label' expected a
return value", because the rule does not check whether a `switch` is exhaustive. End the `switch`
with a `default` that gives the value to a function that takes `never`, such as Effect's
`absurd`:

```ts
const label = (kind: Kind): string => {
  switch (kind) {
    case "note":
      return "Note";
    case "source":
      return "Source";
    default:
      return absurd(kind);
  }
};
```

Two other forms fail:

- No `default`: `consistent-return` (in `suspicious`) reports the function.
- `return absurd(kind)` after the `switch`: the compiler knows that the `switch` is exhaustive, so
  with `allowUnreachableCode: false` the line is unreachable code (TS7027).

A new member of `Kind` fails twice: in `switch-exhaustiveness-check`, which does not count the
`default` as a case, and as a type error at `absurd(kind)`.

### Rules

All rules have the `jandragsbaek/` prefix.
[docs/rules.md](https://github.com/jandragsbaek/oxlint-plugin/blob/main/docs/rules.md) shows
why each rule exists, with bad and good code. A test runs Oxlint on every example.

| Rule                                 | Rejects                                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `max-file-lines`                     | Files longer than 500 lines (option `max`). A file that must stay long says why: `/* oxlint-disable jandragsbaek/max-file-lines -- <why> */`. |
| `max-file-lines-hard`                | Files longer than 750 lines (option `max`). No disable directive silences it: split the file.                                                 |
| `namespace-node-imports`             | Node built-ins imported other than as a namespace with the canonical name (`import * as NodeFS from "node:fs"`).                              |
| `no-absence-only-assertion`          | A text that a test checks only for what it does not contain; an error page passes.                                                            |
| `no-cleanup-after-await`             | An `await` that can skip the rest of a `finally`, or hide the error that a `catch` rethrows.                                                  |
| `no-constant-test`                   | Tests that call no code and check only data the test made or a relation between constants.                                                    |
| `no-date-parse-validation`           | `isNaN(Date.parse(text))` as a date check; it accepts 30 February.                                                                            |
| `no-dom-test-environment`            | Per-file Vitest environment pragmas and DOM emulator imports (jsdom, happy-dom).                                                              |
| `no-em-dash-copy`                    | Em dashes in strings and JSX text.                                                                                                            |
| `no-explanatory-comments`            | Every comment except a license header at the top of the file and tool directives. See [Comments](#comments).                                  |
| `no-float-noise-oracle`              | Expected values with floating-point rounding noise, such as `toBe(0.30000000000000004)`.                                                      |
| `no-hookless-use-function`           | `use*` functions that call no hook; the React Compiler skips them.                                                                            |
| `no-index-order-oracle`              | Order checks that compare two `indexOf` results; a missing text gives -1 and passes.                                                          |
| `no-inline-schema-compile`           | Effect Schema decoders and encoders compiled inside function bodies.                                                                          |
| `no-manual-effect-runtime-in-tests`  | Effect runtimes made or run by hand in tests; use `@effect/vitest`.                                                                           |
| `no-manual-memo`                     | `useMemo`, `useCallback` and memo directives where the React Compiler memoizes.                                                               |
| `no-mock-echo`                       | Assertions on the value a test told a mock to return.                                                                                         |
| `no-mocked-subject`                  | A test file that mocks the module it tests.                                                                                                   |
| `no-polling-loop-in-tests`           | Test loops that spin on ticks until a condition holds.                                                                                        |
| `no-raw-color`                       | Color literals (hex, `rgb()`, `oklch()` and the like) in code; colors come from theme tokens.                                                 |
| `no-real-time-wait-in-tests`         | Real-clock waits in tests.                                                                                                                    |
| `no-split-character-excerpt`         | Excerpts cut with `slice` before an ellipsis; they can cut an emoji in half.                                                                  |
| `no-swallowed-assertion`             | Assertions in a `try` whose `catch` neither rethrows nor asserts.                                                                             |
| `no-tautological-assertion`          | Assertions that compare a value with itself, or a literal with a literal.                                                                     |
| `no-test-in-loop`                    | Tests declared in a `for` loop; use `.each`.                                                                                                  |
| `no-test-timeout-or-unreasoned-skip` | Per-test timeouts and retries, and skipped or focused tests with no tracking issue.                                                           |
| `no-uncounted-plural`                | A count before a plural unit of time with no case for one, such as "1 years" (option `nouns`).                                                |
| `no-unreasoned-state-sync`           | Every React effect hook, until a suppression above it says what it keeps in step.                                                             |
| `no-unscoped-has`                    | Tailwind `has-[...]` variants not anchored to a class, attribute, id or tag.                                                                  |
| `no-untranslated-ui-text`            | JSX text and user-facing attributes that are not read from a catalog.                                                                         |
| `no-vacuous-matcher`                 | Matchers that pass for any value, such as `toMatchObject({})` or a RegExp in `toMatchObject`.                                                 |
| `no-wall-clock-in-tests`             | `Date.now()`, `new Date()`, `performance.now()` and `process.hrtime` in tests.                                                                |
| `prefer-catch-tags`                  | `Effect.catchTag`; use `Effect.catchTags`.                                                                                                    |
| `prefer-effect-fn`                   | Functions that return `Effect.gen`; use `Effect.fn`.                                                                                          |
| `prefer-returned-cleanup`            | A variable that only carries a cleanup from a setup hook to its teardown hook.                                                                |
| `require-suppression-reason`         | Lint and type-checker suppressions with no reason in the directive itself.                                                                    |

### Comments

The code explains itself: names, types, small functions and tests carry what a comment would.
`no-explanatory-comments` allows only:

- A license header: a comment block before any code that carries a license or copyright notice
  (`SPDX-License-Identifier`, `Copyright`, `@license`, `/*!`, an MIT or "Licensed under" notice).
- Tool directives, which a tool reads:
  - lint: `oxlint-disable*`, `oxlint-enable`, `eslint-disable*`, `eslint-enable`, `biome-ignore`
  - type checker: `@ts-expect-error`, `@ts-ignore`, `@ts-nocheck`, `@ts-check`,
    `/// <reference …>`, `/// <amd-module …>`, `/// <amd-dependency …>`, `@effect-diagnostics`
  - bundler and JSX: `@__PURE__`, `@__NO_SIDE_EFFECTS__` (and their `#__` forms), `@jsx`,
    `@jsxFrag`, `@jsxImportSource`, `@jsxRuntime`, `@vite-ignore`, `webpack*:` and
    `turbopack*:` magic comments, `# sourceMappingURL=`, `# sourceURL=`
  - formatter: `oxfmt-ignore`, `prettier-ignore`, `dprint-ignore`
  - coverage: `v8 ignore`, `c8 ignore`, `istanbul ignore`, `node:coverage`
  - tests and editors: `@vitest-environment`, `@jest-environment`, `@refresh reset`, `cspell:`,
    and `quarantine: #<issue>` above a skipped test (read by `no-test-timeout-or-unreasoned-skip`)
  - security scanners: `nosemgrep` and `nosem`, which Semgrep and Opengrep read

Everything else fails: JSDoc, TODOs, section headers and "why" comments. A suppression's reason
goes in the directive, after `--`.

## Add a rule

A rule learned in a project goes here, so every project gets it.

1. Add `src/rules/<name>.ts` and `src/rules/<name>.test.ts`. The tests run real Oxlint on
   fixture files.
2. Register the rule in `src/index.ts`, and turn it on in a preset in `src/presets.ts`.
3. Add it to the table above.
4. `pnpm check` runs what CI runs: format, lint, typecheck, tests and the package build.

## Release

Add a `## <version>` section to `CHANGELOG.md`, bump `version` in `package.json`, then push a
`v<version>` tag. The Release workflow publishes to npm with provenance, through npm trusted
publishing (no token), and then makes a GitHub release with that CHANGELOG section as its notes.
