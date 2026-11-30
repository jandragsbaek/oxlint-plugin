# Changelog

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
