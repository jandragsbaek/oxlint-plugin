# Changelog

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
