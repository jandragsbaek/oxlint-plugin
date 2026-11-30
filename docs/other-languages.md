# Notes: the same rules for Swift and Kotlin

Status: notes only, nothing built. Written 2026-11-30, when a monorepo with iOS (Swift) and
Android (Kotlin) apps came up. Read this before starting Swift or Kotlin linting here.

## Decision

Oxlint parses only JavaScript and TypeScript, so this plugin cannot check Swift or Kotlin. The
shared unit is the rule, the lesson a project learned. Each language checks it with its own
linter: [detekt](https://detekt.dev) for Kotlin, [SwiftLint](https://realm.github.io/SwiftLint/)
for Swift. All three stay in this repo, so a lesson and its three checks sit side by side.

Options not taken:

- Rules in the mobile monorepo: breaks "a rule learned in a project goes here" (AGENTS.md).
- One repo per language: the lessons drift apart, and the side-by-side view is the point.

## Plan, when it starts

1. Sort the rules below into: any language, TypeScript tools only, and new mobile-only rules.
2. Write config-only presets first (`detekt.yml`, `.swiftlint.yml`) that match `recommended`,
   `tigerStyle` and `tests`, from built-in rules. That is the job `src/presets.ts` does here.
3. Write a custom rule only where no built-in rule exists. Test it on real code, as here: detekt
   has rule test helpers, and SwiftLint rules carry triggering and non-triggering examples.
4. Give each rule in `rules.md` a bad and a good example per language, checked by a test that runs
   the real linter, like `src/docs-examples.test.ts`.

Possible layout, with no change to what exists:

```
docs/rules.md   lesson, why, bad and good examples per language
src/            Oxlint plugin, published to npm (as now)
kotlin/         detekt rule set (Gradle) and detekt.yml presets, published to Maven
swift/          .swiftlint.yml presets, Swift rules later
```

The repo name `oxlint-plugin` stops fitting then. A rename can wait; GitHub redirects old URLs.

## Tool facts to check again before starting

- **detekt 2.0 is alpha.** 2.0.0-alpha.7 came out around 2026-11-30; 1.23.8 is the last stable
  release. 2.0 changes the rule API and package (`dev.detekt`), renames rules, and with a custom
  config and no `buildUponDefaultConfig` runs a rule only if `detekt.yml` lists it. Plain `./gradlew detekt` runs without type resolution and skips
  rules that need it. Config-only presets work on either version; custom rules must pick one.
  appKODE/detekt-rules ships one artifact per major version, a pattern to copy if needed.
- **SwiftLint custom rules come in two kinds.** Regex rules run on the stock binary (Homebrew,
  SwiftPM plugin) and are easy but weak. Swift rules on SwiftSyntax see the code structure, but
  run only in a SwiftLint built with them; stock binaries cannot load them. Start with built-in
  and regex rules. When a rule needs structure, choose between an own SwiftLint build and a small
  standalone swift-syntax tool. Projects can pull a shared config with `parent_config`.
- **Android Lint** sees resources, manifests and Compose. Use it only for what detekt cannot see.

## Rule map

The detekt and SwiftLint names are from memory of detekt 1.23 and SwiftLint 0.5x. Check each one
against the current docs before use.

| Rule here                                                                                                       | Kotlin (detekt)                                                                                                                                | Swift (SwiftLint)                                                                                                          |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `max-file-lines`, `-hard`                                                                                       | No file length rule known; custom                                                                                                              | `file_length`, close but one rule id: one disable silences both levels, so the hard cap is a gap                           |
| `no-explanatory-comments`                                                                                       | Custom                                                                                                                                         | Custom (regex can only guess)                                                                                              |
| `require-suppression-reason`                                                                                    | Custom: `@Suppress` without a reason                                                                                                           | Regex on `swiftlint:disable` without a reason; `blanket_disable_command`, `superfluous_disable_command`                    |
| `namespace-node-imports`                                                                                        | TypeScript only                                                                                                                                | TypeScript only                                                                                                            |
| `no-unscoped-has`                                                                                               | Web only                                                                                                                                       | Web only                                                                                                                   |
| Deterministic tests (wall clock, sleep, polling, test in loop, skip)                                            | Custom on JUnit: `Thread.sleep`, `System.currentTimeMillis`, `@Disabled` without a reason and issue, focused tests, per-test timeouts, retries | Custom on XCTest / Swift Testing: `sleep`, `Date()`, `.disabled` without a reason and issue, per-test time limits, retries |
| Tests that cannot fail (tautology, vacuous matcher, constant test, mock echo, swallowed assertion, float noise) | Custom; same lessons, new matcher names (`assertTrue(true)`, `assertNotNull`)                                                                  | Custom (`XCTAssertTrue(true)`, `XCTAssertNotNil`, `#expect(true)`)                                                         |
| `no-dom-test-environment`, Vitest rules                                                                         | Vitest only                                                                                                                                    | Vitest only                                                                                                                |
| `effect` preset                                                                                                 | Effect only                                                                                                                                    | Effect only                                                                                                                |
| `react` preset                                                                                                  | React only; Compose has its own rules (compose-rules for detekt)                                                                               | React only; SwiftUI rules are new work                                                                                     |
| `no-em-dash-copy`                                                                                               | Custom, plus Android `strings.xml` (Android Lint)                                                                                              | Regex on Swift string literals; a separate check for `.xcstrings` catalogs                                                 |
| `no-untranslated-ui-text`                                                                                       | Android Lint `HardcodedText`, `SetTextI18n`; Compose custom                                                                                    | Custom: `Text(verbatim: "...")` (a literal in `Text("...")` is already a localization key)                                 |
| `no-raw-color`                                                                                                  | Custom: `Color(0xFF...)` outside the theme                                                                                                     | Custom: `Color(red:green:blue:)`, `UIColor(...)` outside assets/theme                                                      |

TigerStyle limits in `tigerStyle`, with built-in rules that come close:

| TigerStyle                          | detekt                                                               | SwiftLint                                                                      |
| ----------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 70 lines per function               | `LongMethod`                                                         | `function_body_length`                                                         |
| Block depth 3                       | `NestedBlockDepth`                                                   | `nesting` (types and functions only), custom for blocks                        |
| 3 parameters                        | `LongParameterList`                                                  | `function_parameter_count`                                                     |
| Complexity 20                       | `CyclomaticComplexMethod`                                            | `cyclomatic_complexity`                                                        |
| No non-null assertions              | `UnsafeCallOnNullableType` (`!!`)                                    | `force_unwrapping`, `force_cast`, `force_try`, `implicitly_unwrapped_optional` |
| No empty blocks, all errors handled | `EmptyCatchBlock`, `SwallowedException`, `TooGenericExceptionCaught` | `no_empty_block` (opt-in); custom for errors dropped with `try?`               |
| Exhaustive `switch`                 | Compiler: `when` over a sealed type                                  | Compiler: `switch` must be exhaustive; ban `default` on enums by custom rule   |
| Warnings fail                       | 1.23: `build.maxIssues: 0`; 2.0: `failOnSeverity = Warning`          | `--strict`                                                                     |
| Lines of at most 100 columns        | `MaxLineLength`                                                      | `line_length`                                                                  |
| Bounded loops                       | Custom: `while (true)`                                               | Custom: `while true`, `repeat {} while true`                                   |
