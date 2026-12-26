# Changelog

## 0.8.0

Seven rules from an audit of a server whose code was mostly written by agents. Each one found a
confirmed bug, a test that could not fail, or the largest copied block there.

### Breaking

- `recommended` turns on `no-cleanup-after-await`, `no-date-parse-validation` and
  `no-split-character-excerpt`.
- `tests` turns on `no-absence-only-assertion`, `no-index-order-oracle` and
  `prefer-returned-cleanup`.
- `productCopy` turns on `no-uncounted-plural`. Its option `nouns` replaces the units of time that it
  checks.

## 0.7.1

- `no-explanatory-comments` allows `nosemgrep` and `nosem`, the comments that make Semgrep and
  Opengrep skip a finding. Give the reason after `--`, as in
  `// nosemgrep: detect-redos -- linear: each repeat starts with a "|"`.

## 0.7.0

### Breaking

- `tigerStyle` turns on Oxlint's `pedantic` category as errors. See
  [Pedantic rules](README.md#pedantic-rules). Glose proved the rule set first: 906 new errors,
  all fixed, with 3 suppressions.
- `tigerStyle` allows `== null` in `eqeqeq`, and an arrow function that returns a `void` call in
  `no-confusing-void-expression`. It also turns on `complexity` (max 20), `no-param-reassign`,
  `no-empty-function`, `no-duplicate-imports`, `typescript/no-explicit-any`, `no-dynamic-delete`,
  `no-empty-object-type`, `no-import-type-side-effects` and `no-unnecessary-condition`.
- `tigerStyle` keeps off the `pedantic` rules that repeat a rule of this plugin or fight a
  TigerStyle form: `max-lines`, `max-classes-per-file`, `no-redeclare`, `eslint/require-await`,
  `prefer-readonly-parameter-types`, `no-useless-switch-case`, `no-useless-undefined` and
  `prefer-query-selector`.
- `effect` turns off the `pedantic` rules that misread Effect code: `react/rules-of-hooks`,
  `unicorn/no-array-callback-reference` and `unicorn/prefer-top-level-await`.

### Upgrade

- Run `vp lint --fix` for the safe fixes, then fix the rest by hand. Most of the rest is the `u`
  flag that `require-unicode-regexp` asks for. Check each regex before you add it: see the README
  for the two cases where the flag changes what a regex matches.
- A project that turned on `pedantic` in its own config can remove an entry that has the same
  setting as its presets now have. Keep an entry that is stricter, such as a lower `complexity`,
  and keep `pedantic` itself if the project does not use `tigerStyle`.

## 0.6.2

### Documentation

- README, TigerStyle: how to use assertions in a web or RPC service, where the database holds the
  state and a failed assert fails the request, not the process.

### Release

- Each release tag also makes a GitHub release, with the CHANGELOG section of that version as its
  notes.

## 0.6.1

### Documentation

- `docs/rules.md`: each rule with the reason it exists, a bad example and a good example. A
  test runs Oxlint on every example, and fails when a rule has no bad and good example.
- README: the intro names the bogus-test rules, `no-vacuous-matcher` lists
  `toEqual(expect.anything())`, and `expect-expect` lists every assertion name it counts.

## 0.6.0

### Breaking

- `tests` rejects [bogus tests](README.md#bogus-tests), tests that cannot fail. New rules:
  - `jandragsbaek/no-tautological-assertion`: a name compared with itself, or a
    literal with a literal.
  - `jandragsbaek/no-vacuous-matcher`: `toMatchObject({})`, a RegExp in `toMatchObject` (it
    matches any value), a `.length` `>= 0`, `typeof` checked for truthiness,
    `toEqual(expect.anything())`.
  - `jandragsbaek/no-constant-test`: a test that calls no code and checks data it made, or a
    relation between constants.
  - `jandragsbaek/no-mock-echo`: an assertion on what the test told a mock to return.
  - `jandragsbaek/no-mocked-subject`: a test file that mocks the module it tests.
  - `jandragsbaek/no-float-noise-oracle`: an expected value copied from floating-point output.
  - `jandragsbaek/no-swallowed-assertion`: an assertion that a `catch` swallows.
- `tests` turns on Oxlint's `vitest` plugin. In test files: `expect-expect` (`expect`,
  `expectTypeOf`, `assert`, `assert.*` and `NodeAssert.*` count), `no-conditional-expect`,
  `no-identical-title`, `no-restricted-matchers` for `toBeDefined`, `toBeTruthy`, `toBeFalsy`,
  `not.toBeNull` and `not.toBeUndefined`, `prefer-called-with`, `require-to-throw-message`,
  `valid-expect`, `valid-expect-in-promise` and `valid-title`. The categories a project turns
  on also apply to the plugin's other rules. `no-disabled-tests`, `no-focused-tests`,
  `warn-todo` and `require-mock-type-parameters` are off.

## 0.5.0

### Breaking

- `tigerStyle` rejects `while (true)`: `no-constant-condition` now checks it too
  (`checkLoops: "all"`), for TigerStyle's fixed upper bound on each loop. `for (;;)` has no
  condition and still passes. A `while (true)` that must not end, such as an event loop, needs a
  disable directive; with `recommended`, the directive gives its reason.

### Documentation

- README, TigerStyle: each item names the TigerStyle rule it checks. Says which limits are
  TigerStyle's and which are the preset's, which TigerStyle rules no Oxlint rule checks, and that
  `recommended` rejects the "why" comments that TigerStyle asks for. `tigerStyle` goes after
  `recommended`: in the other order, `no-await-in-loop` and `no-this-alias` are off.
- README, Exhaustive `switch`: starts with the error that `consistent-return` reports, and gives
  each form that fails.
- CHANGELOG: adds the missing 0.3.0 entry. The package description now names TigerStyle,
  theming and UI text.

## 0.4.1

### Documentation

- README, TigerStyle: how to write an exhaustive `switch` that returns a value
  (`default: return absurd(x)`), since `consistent-return` needs a `default` and
  `allowUnreachableCode: false` rejects a `return` after the `switch`. Also notes that
  `no-use-before-define` is off, and shows Glose's setup with `tigerStyle` and `theming`.

## 0.4.0

### Added

- `tigerStyle` preset: TigerBeetle's TIGER_STYLE.md, as far as built-in Oxlint rules reach.
  Categories at `error`, warnings fail the run, type-aware rules on, and limits on function
  length (70 lines), block depth, parameters and nested callbacks. See README, TigerStyle.
  Opt in with `extends: [recommended, tigerStyle]`.

## 0.3.0

### Added

- `jandragsbaek/no-raw-color`: color literals in code (hex, `rgb()`, `oklch()` and the like, named
  colors where a color goes, and `%23` hex in data URIs). Colors come from theme tokens.
- `theming({ files, message })` preset: turns on `no-raw-color` in the files it names, except test
  files. `message` names the tokens.

## 0.2.0

### Breaking

- `jandragsbaek/no-low-value-comments` is now `jandragsbaek/no-explanatory-comments`, and it
  rejects every comment except a license header at the top of the file and tool directives
  (see README, Comments). Rename the rule in any config that names it.
- `jandragsbaek/require-suppression-reason` takes the reason only from the directive itself
  (`-- <reason>`, or the text after `@ts-expect-error`). A comment on the line above no longer
  counts.

### Added

- `jandragsbaek/max-file-lines`: a file over 500 lines (option `max`) is an error. A reasoned
  `oxlint-disable` keeps a file that must stay long.
- `jandragsbaek/max-file-lines-hard`: a file over 750 lines (option `max`) is an error that no
  disable directive silences.
- All three rules are in `recommended`.

## 0.1.0

- First release: the rules and presets from Glose.
