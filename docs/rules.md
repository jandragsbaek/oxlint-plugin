# Lint rules, with examples

Each rule in this plugin exists because a real project hit the problem it rejects. This page
shows every rule: why it exists, code that the rule reports, and code that passes. All rules have
the `jandragsbaek/` prefix. The [README](../README.md) says which preset turns each rule on.

Every example on this page is checked. `src/docs-examples.test.ts` runs Oxlint on each
`bad` block and expects the rule to report it, and on each `good` block and expects no report.
The test also fails when a rule has no bad and good example here.

## Contents

- [Files, comments and imports](#files-comments-and-imports)
  - [`max-file-lines`](#max-file-lines)
  - [`max-file-lines-hard`](#max-file-lines-hard)
  - [`no-cleanup-after-await`](#no-cleanup-after-await)
  - [`no-date-parse-validation`](#no-date-parse-validation)
  - [`no-explanatory-comments`](#no-explanatory-comments)
  - [`no-split-character-excerpt`](#no-split-character-excerpt)
  - [`require-suppression-reason`](#require-suppression-reason)
  - [`namespace-node-imports`](#namespace-node-imports)
  - [`no-unscoped-has`](#no-unscoped-has)
- [Deterministic tests](#deterministic-tests)
  - [`no-dom-test-environment`](#no-dom-test-environment)
  - [`no-polling-loop-in-tests`](#no-polling-loop-in-tests)
  - [`no-real-time-wait-in-tests`](#no-real-time-wait-in-tests)
  - [`no-wall-clock-in-tests`](#no-wall-clock-in-tests)
  - [`no-test-in-loop`](#no-test-in-loop)
  - [`prefer-returned-cleanup`](#prefer-returned-cleanup)
  - [`no-test-timeout-or-unreasoned-skip`](#no-test-timeout-or-unreasoned-skip)
- [Tests that cannot fail](#tests-that-cannot-fail)
  - [`no-tautological-assertion`](#no-tautological-assertion)
  - [`no-vacuous-matcher`](#no-vacuous-matcher)
  - [`no-absence-only-assertion`](#no-absence-only-assertion)
  - [`no-constant-test`](#no-constant-test)
  - [`no-index-order-oracle`](#no-index-order-oracle)
  - [`no-mock-echo`](#no-mock-echo)
  - [`no-mocked-subject`](#no-mocked-subject)
  - [`no-float-noise-oracle`](#no-float-noise-oracle)
  - [`no-swallowed-assertion`](#no-swallowed-assertion)
- [Effect](#effect)
  - [`no-inline-schema-compile`](#no-inline-schema-compile)
  - [`no-manual-effect-runtime-in-tests`](#no-manual-effect-runtime-in-tests)
  - [`prefer-catch-tags`](#prefer-catch-tags)
  - [`prefer-effect-fn`](#prefer-effect-fn)
- [React](#react)
  - [`no-unreasoned-state-sync`](#no-unreasoned-state-sync)
  - [`no-hookless-use-function`](#no-hookless-use-function)
  - [`no-manual-memo`](#no-manual-memo)
- [Product copy, UI text and theming](#product-copy-ui-text-and-theming)
  - [`no-em-dash-copy`](#no-em-dash-copy)
  - [`no-uncounted-plural`](#no-uncounted-plural)
  - [`no-untranslated-ui-text`](#no-untranslated-ui-text)
  - [`no-raw-color`](#no-raw-color)

## Files, comments and imports

The rules in `recommended`.

### `max-file-lines`

Preset: `recommended`. It rejects a file longer than 500 lines.

**Why.** A long file holds more than one job, and every reader pays for all of them. A change to one
job lands in a diff next to the others, so reviews get slower and merge conflicts get more frequent.
Agents make this worse: they append to the file that is open, so a file grows until a person splits
it. A cap makes the split happen early, while it is still cheap.

The examples use a small cap, `max: 6`, so that they stay short.

Bad:

```ts bad options={"max":6}
export const subtotalCents = (prices: ReadonlyArray<number>) =>
  prices.reduce((sum, price) => sum + price, 0);
export const taxCents = (amountCents: number) => Math.round(amountCents * 0.25);

export const formatCents = (cents: number) => `${(cents / 100).toFixed(2)} kr`;
export const formatLine = (name: string, cents: number) => `${name}: ${formatCents(cents)}`;
export const formatTotal = (cents: number) => `Total: ${formatCents(cents)}`;
```

Good:

```ts good options={"max":6}
export const subtotalCents = (prices: ReadonlyArray<number>) =>
  prices.reduce((sum, price) => sum + price, 0);
export const taxCents = (amountCents: number) => Math.round(amountCents * 0.25);
```

The formatting functions move to their own file. A file that must stay long says why at its top: `/*
oxlint-disable jandragsbaek/max-file-lines -- <why this file is long> */`. The option `max` sets the
cap.

### `max-file-lines-hard`

Preset: `recommended`. It rejects a file longer than 750 lines, and no disable directive silences
it.

**Why.** `max-file-lines` lets a reasoned directive keep a long file. That is right for 600 lines,
but a directive that keeps 3000 lines is never right. Agents learn quickly that one directive line
makes a lint error go away. The hard cap is the limit that no directive can move, so the only fix is
to split the file.

The examples use a small cap, `max: 6`, so that they stay short.

Bad:

```ts bad options={"max":6}
/* oxlint-disable jandragsbaek/max-file-lines-hard -- generated price table */
export const PRICES_CENTS = {
  apple: 450,
  banana: 300,
  cherry: 1200,
  dates: 900,
  elderberry: 1500,
};
```

Good:

```ts good options={"max":6}
import PRICES_CENTS from "./prices.json" with { type: "json" };

export const priceCents = (item: keyof typeof PRICES_CENTS) => PRICES_CENTS[item];
```

The option `max` sets the cap. Keep it above the `max` of `max-file-lines`, so that a reasoned
directive has room to work.

### `no-cleanup-after-await`

Preset: `recommended`. It rejects an `await` in a `finally` that has more lines after it, and an unhandled `await` in a `catch` before the caught error is rethrown. Test files are free: the test
runner reports a failed teardown.

**Why.** A cleanup step can fail too, often for the same reason as the work: the connection is gone. An
`await` that fails in a `finally` skips every line after it, so the connection is never released and
the process hangs with no message. One that fails in a `catch` replaces the error that says what
went wrong. Release first, or give the step its own error handler.

```ts bad
const connection = await pool.connect();
try {
  await migrate(connection);
} catch (error) {
  await connection.query("ROLLBACK");
  throw error;
} finally {
  await connection.query("SELECT pg_advisory_unlock_all()");
  connection.release();
}
```

```ts good
const connection = await pool.connect();
try {
  await migrate(connection);
} finally {
  connection.release(true);
}
```

### `no-date-parse-validation`

Preset: `recommended`. It rejects `isNaN(Date.parse(text))` and `isNaN(new Date(text))` as a check that a date is real.

**Why.** `Date` rolls a day that does not exist over to the next month: `2023-02-30` becomes 2 March. The
check passes, the text `2023-02-30` moves on as a real date, and a database or a schema further
down throws. A schema or `Temporal` refuses the day at the boundary.

```ts bad
const isRealDay = (text: string) => !Number.isNaN(Date.parse(text));
```

```ts good
const isRealDay = (text: string) => z.iso.date().safeParse(text).success;
```

### `no-explanatory-comments`

Preset: `recommended`. It rejects every comment except a license header at the top of the file and
tool directives.

**Why.** No tool checks a comment, so a comment drifts from the code it explains and then tells the
reader something false. Names, types and tests are checked on every build, so they cannot drift.
Agents write many comments that only repeat the code in words, and those comments make a diff longer
without making it clearer. When a comment seems necessary, a better name, a type or a smaller
function usually says the same thing.

Bad:

```ts bad
// Retries are capped because the API rate-limits us.
export const MAX = 3;

/** Returns the total price in cents. */
export const total = (items: ReadonlyArray<{ priceCents: number }>) =>
  items.reduce((sum, item) => sum + item.priceCents, 0);
```

Good:

```ts good
// SPDX-License-Identifier: MIT
export const RETRIES_MAX_BEFORE_RATE_LIMIT = 3;

export const totalPriceCents = (items: ReadonlyArray<{ priceCents: number }>) =>
  items.reduce((sum, item) => sum + item.priceCents, 0);
```

Tool directives stay: lint and type-checker suppressions, formatter, coverage and bundler hints. The
README lists them all.

### `no-split-character-excerpt`

Preset: `recommended`. It rejects a `slice`, `substring` or `substr` of a text right before an ellipsis.

**Why.** `slice` counts UTF-16 units, and most emoji are two of them. An excerpt that ends in the middle of
one shows the replacement character. It happens only for some texts, so nobody sees it in review.
`Intl.Segmenter` cuts between the characters that a reader sees; `Array.from` cuts between code
points.

```ts bad
const excerpt = (text: string) => (text.length > 200 ? `${text.slice(0, 200)}…` : text);
```

```ts good
const excerpt = (text: string) => {
  const characters = Array.from(text);
  return characters.length > 200 ? `${characters.slice(0, 200).join("")}…` : text;
};
```

### `require-suppression-reason`

Preset: `recommended`. It rejects a lint or type-checker suppression that does not say why in the
directive itself.

**Why.** A suppression turns off a check that someone chose to turn on. Without a reason, a reviewer
cannot tell a deliberate exception from a shortcut, and nobody later knows when it is safe to remove
it. The reason goes in the directive, after `--`, because a comment above it drifts away when code
moves, and `no-explanatory-comments` rejects that comment anyway.

Bad:

```ts bad
// ANSI escape sequences start with ESC.
// oxlint-disable-next-line no-control-regex
export const ANSI_ESCAPE = /\x1b\[/;

// @ts-expect-error
export const count: number = "text";
```

Good:

```ts good
// oxlint-disable-next-line no-control-regex -- ANSI escape sequences start with ESC.
export const ANSI_ESCAPE = /\x1b\[/;

// @ts-expect-error the fixture passes a string on purpose
export const count: number = "text";
```

A TypeScript directive such as `@ts-expect-error` takes its reason after the directive, in the same
comment.

### `namespace-node-imports`

Preset: `recommended`. It rejects a Node built-in that is not imported as a namespace with its
canonical name, such as `import * as NodeFS from "node:fs"`.

**Why.** Named imports from Node hide where a function comes from. `readFile` from `node:fs` takes a
callback, and `readFile` from `node:fs/promises` returns a promise; at the call site they look the
same. A default import such as `path` takes a good variable name and clashes with local names. With
one fixed namespace per module, `NodeFSP.readFile` says at the call site that it is Node and that it
returns a promise, and a search for `NodeFS.` finds every use.

Bad:

```ts bad
import { readFile } from "node:fs/promises";
import path from "node:path";

export const loadConfig = (dir: string) => readFile(path.join(dir, "config.json"), "utf8");
```

Good:

```ts good
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

export const loadConfig = (dir: string) =>
  NodeFSP.readFile(NodePath.join(dir, "config.json"), "utf8");
```

The name is `Node` plus the module name in PascalCase. `fs`, `os`, `url` and `vm` stay in capitals,
`fs/promises` is `NodeFSP`, and `assert/strict` is `NodeAssert`.

### `no-unscoped-has`

Preset: `recommended`. It rejects a Tailwind arbitrary variant whose `:has()` is not anchored to a
class, attribute, id or tag.

**Why.** Chrome must check a `:has()` selector again when the DOM below it changes. If nothing
anchors the `:has()`, any element can match it, so Chrome checks it on every ancestor of each
change. One keystroke in an input can then restyle the whole page, and typing starts to lag. An
anchor such as `[data-slot=field]` tells Chrome which few elements to check.

Bad:

```tsx bad
export const Form = ({ children }: { children: React.ReactNode }) => (
  <form className="flex flex-col [&_:has(>input)]:gap-1">{children}</form>
);
```

Good:

```tsx good
export const Form = ({ children }: { children: React.ReactNode }) => (
  <form className="flex flex-col [&_[data-slot=field]:has(>input)]:gap-1">{children}</form>
);
```

A `:has()` on the element itself (`[&:has(...)]` or `has-[...]`) passes. An anchor on `html`, `body`
or `:root` does not count, because those contain the whole page.

## Deterministic tests

The rules in `tests`.

### `no-dom-test-environment`

Preset: `tests`. It rejects a per-file Vitest environment pragma and imports of DOM emulators such
as jsdom and happy-dom.

**Why.** jsdom and happy-dom imitate a browser, and they get layout, focus, CSS and events wrong in
ways a real browser does not. A test can pass in the emulator and the feature can still fail for
users. A per-file pragma also hides the choice of environment in one file, where the project config
cannot see it. Tests that need a DOM run in a real browser through Vitest browser mode, in
`*.browser.test.ts` files.

Bad:

```ts bad file=src/editor.test.ts
// @vitest-environment jsdom
import { expect, it } from "vitest";
import { mountEditor } from "./editor.ts";

it("focuses the input on mount", () => {
  const editor = mountEditor(document.body);
  expect(document.activeElement).toBe(editor.input);
});
```

Good:

```ts good file=src/editor.browser.test.ts
import { expect, it } from "vitest";
import { mountEditor } from "./editor.ts";

it("focuses the input on mount", () => {
  const editor = mountEditor(document.body);
  expect(document.activeElement).toBe(editor.input);
});
```

The Vitest project config selects the browser environment for `*.browser.test.{ts,tsx}`.

### `no-polling-loop-in-tests`

Preset: `tests`. It rejects a loop in a test that sleeps or yields until a condition holds.

**Why.** A polling loop depends on the scheduler and on how busy the machine is. On a fast laptop
the condition holds after two turns; on a loaded CI runner it takes two hundred, and a loop with a
fixed budget fails at random. When the loop gives up, the error says "timed out", not what went
wrong. The code under test knows when the work is done, so the test awaits that signal: a promise, a
`Deferred`, a `Queue.take` or an event.

Bad:

```ts bad file=src/worker.test.ts
import { expect, it } from "vitest";
import { startWorker } from "./worker.ts";

it("processes a job", async () => {
  const worker = startWorker();
  worker.enqueue("job-1");
  while (worker.processed.length === 0) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  expect(worker.processed).toEqual(["job-1"]);
});
```

Good:

```ts good file=src/worker.test.ts
import { expect, it } from "vitest";
import { startWorker } from "./worker.ts";

it("processes a job", async () => {
  const worker = startWorker();
  const processed = worker.nextProcessed();
  worker.enqueue("job-1");
  expect(await processed).toBe("job-1");
});
```

A loop with a fixed count, such as `for (let i = 0; i < 3; i++) yield* Effect.yieldNow`, passes: it
flushes, it does not wait for a condition.

### `no-real-time-wait-in-tests`

Preset: `tests`. It rejects a test that waits on the real clock, and an `it.effect` sleep that no
`TestClock.adjust` ever wakes.

**Why.** A real wait makes the suite slow, and it is still not safe: under load, 50 ms is not
enough, so the test flakes. A test of a timeout or a retry does not need to wait at all. Under
`it.effect`, the `TestClock` moves time forward at once with `TestClock.adjust`. The opposite
mistake also happens: an `Effect.sleep` under `it.effect` waits on the `TestClock`, and if nothing
moves it, the test can only time out.

Bad:

```ts bad file=src/session.test.ts
import { expect, it } from "vitest";
import { openSession } from "./session.ts";

it("expires an idle session", async () => {
  const session = openSession({ idleMs: 50 });
  await new Promise((resolve) => setTimeout(resolve, 60));
  expect(session.isExpired()).toBe(true);
});
```

```ts bad file=src/session.test.ts
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { Session } from "./session.ts";

it.effect("expires an idle session", () =>
  Effect.gen(function* () {
    const session = yield* Session.open({ idle: "30 seconds" });
    yield* Effect.sleep("31 seconds");
    assert.isTrue(yield* session.isExpired);
  }),
);
```

Good:

```ts good file=src/session.test.ts
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";
import { Session } from "./session.ts";

it.effect("expires an idle session", () =>
  Effect.gen(function* () {
    const session = yield* Session.open({ idle: "30 seconds" });
    yield* TestClock.adjust("31 seconds");
    assert.isTrue(yield* session.isExpired);
  }),
);
```

`it.live` is for fixtures that need real time, such as a subprocess or a network call. A sleep there
still fails.

### `no-wall-clock-in-tests`

Preset: `tests`. It rejects `Date.now()`, `new Date()`, `performance.now()` and `process.hrtime` in
tests.

**Why.** A test that reads the clock gets new input on every run. It passes today and fails on the
last day of a month, at a change to summer time, or on a slow runner, and the failure does not come
back when you run it again. Elapsed-time checks such as "this takes under 50 ms" fail when the
runner is busy. A fixed date makes the test the same on every run.

Bad:

```ts bad file=src/invoice.test.ts
import { expect, it } from "vitest";
import { createInvoice, isOverdue } from "./invoice.ts";

it("marks an invoice overdue after 30 days", () => {
  const invoice = createInvoice({ issuedAt: new Date() });
  const later = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
  expect(isOverdue(invoice, later)).toBe(true);
});
```

Good:

```ts good file=src/invoice.test.ts
import { expect, it } from "vitest";
import { createInvoice, isOverdue } from "./invoice.ts";

it("marks an invoice overdue after 30 days", () => {
  const invoice = createInvoice({ issuedAt: new Date("2026-03-01T09:00:00.000Z") });
  const later = new Date("2026-04-01T09:00:00.000Z");
  expect(isOverdue(invoice, later)).toBe(true);
});
```

A clock read inside `vi.setSystemTime(...)`, `vi.spyOn(...)` or a `mockReturnValue(...)` passes,
because it feeds a fake clock. Benchmarks go behind an env gate.

### `no-test-in-loop`

Preset: `tests`. It rejects a test declared inside a `for` loop.

**Why.** A loop hides the list of cases inside code, so a reader must run the loop in their head to
see what the test covers. Tools that read the file, such as an editor's test list, see one `it` call
and not one test per case. `it.each` makes the cases a table of data, and Vitest names each test
from its row. A new case is then one more row, not a change to the loop.

Bad:

```ts bad file=src/slug.test.ts
import { expect, it } from "vitest";
import { slugify } from "./slug.ts";

const cases = [
  ["Hello World", "hello-world"],
  ["  trim me  ", "trim-me"],
];

for (const [input, expected] of cases) {
  it(`slugifies ${input}`, () => {
    expect(slugify(input)).toBe(expected);
  });
}
```

Good:

```ts good file=src/slug.test.ts
import { expect, it } from "vitest";
import { slugify } from "./slug.ts";

it.each([
  ["Hello World", "hello-world"],
  ["  trim me  ", "trim-me"],
])("slugifies %j", (input, expected) => {
  expect(slugify(input)).toBe(expected);
});
```

A loop inside a test body passes. `it.effect.each` and `describe.each` work the same way. Files that
use `node:test`, which has no `.each`, are skipped.

### `prefer-returned-cleanup`

Preset: `tests`. It rejects a `let` that only carries a cleanup function from `beforeAll` to `afterAll`, or from `beforeEach` to `afterEach`.

**Why.** Vitest runs the function that a setup hook returns as its cleanup. The variable, its empty start
value and the second hook add nothing, and they are copied into every test file that uses the
fixture. A returned cleanup runs after the teardown hooks of the same file, so keep the second hook
when its order matters, and say so in the suppression.

```ts bad file=example.test.ts
let restoreFetch = () => {};
beforeAll(() => {
  restoreFetch = installFakeServer();
});
afterAll(() => restoreFetch());
```

```ts good file=example.test.ts
beforeAll(() => installFakeServer());
```

### `no-test-timeout-or-unreasoned-skip`

Preset: `tests`. It rejects per-test timeouts and retries, and a skipped or focused test with no
tracking issue.

**Why.** A longer timeout makes a slow test pass without making it faster, and the wait it hides
stays in the suite. A retry turns a flaky test green, so the flake never gets fixed. A skip without
an issue is forgotten, and the code it covered goes untested. A committed `.only` is worse: it
silently skips every other test in the file.

Bad:

```ts bad file=src/upload.test.ts
import { expect, it } from "vitest";
import { upload } from "./upload.ts";
import { largeFile, windowsPathFile } from "./fixtures.ts";

it("sends a large file", async () => {
  expect(await upload(largeFile)).toEqual({ status: "done" });
}, 30_000);

it("resumes after a dropped connection", { retry: 3 }, async () => {
  expect(await upload(largeFile, { dropAfterBytes: 1024 })).toEqual({ status: "done" });
});

it.skip("uploads a file with a Windows path", async () => {
  expect(await upload(windowsPathFile)).toEqual({ status: "done" });
});
```

Good:

```ts good file=src/upload.test.ts
import { expect, it } from "vitest";
import { upload } from "./upload.ts";
import { largeFile, windowsPathFile } from "./fixtures.ts";

it("sends a large file", async () => {
  expect(await upload(largeFile)).toEqual({ status: "done" });
});

// quarantine: #1234 path separators break until the Windows fix lands
it.skip("uploads a file with a Windows path", async () => {
  expect(await upload(windowsPathFile)).toEqual({ status: "done" });
});
```

A skip passes when the comment above it holds `quarantine: #<issue>` or a GitHub issue URL. `skipIf`
and `runIf` pass, and `*.live.test.ts` files may set timeouts.

## Tests that cannot fail

The rules in `tests` that reject a test that passes whatever the code does. Agents write these
often, because such a test is green on the first try. People write them too.

### `no-tautological-assertion`

Preset: `tests`. Rejects an assertion that compares a name with itself, or a literal with a
literal.

**Why.** An assertion like this cannot fail, whatever the code does. It often comes from a test
that was written after the code, by copying the result into the expectation. The test adds
coverage and finds no bugs. Compare the result with a value that the spec gives.

Bad:

```ts bad file=src/cart.test.ts
import { expect, it } from "vitest";
import { addItem } from "./cart";

it("adds an item", () => {
  const cart = addItem([], { sku: "tea", quantity: 1 });
  expect(cart).toEqual(cart);
  expect(true).toBe(true);
});
```

Good:

```ts good file=src/cart.test.ts
import { expect, it } from "vitest";
import { addItem } from "./cart";

it("adds an item", () => {
  const cart = addItem([], { sku: "tea", quantity: 1 });
  expect(cart).toEqual([{ sku: "tea", quantity: 1 }]);
});
```

Two calls can give different values, so `expect(nextId()).toBe(nextId())` passes: it can find
an id that is not stable.

### `no-vacuous-matcher`

Preset: `tests`. Rejects a matcher that passes for any value: `toMatchObject({})`, a RegExp in
`toMatchObject`, `.length >= 0`, `typeof x` checked for truthiness, and
`toEqual(expect.anything())`.

**Why.** These read like checks, but each one accepts every value. `toMatchObject` treats a
RegExp as an object with no keys, so `{ message: /zip64/ }` matches any message. A length is
never negative, and `typeof` always gives a non-empty string. The test stays green when the code
breaks.

Bad:

```ts bad file=src/unzip.test.ts
import { expect, it } from "vitest";
import { unzip } from "./unzip";

it("rejects zip64 archives", async () => {
  const result = await unzip(zip64Archive);
  expect(result.error).toMatchObject({ message: /zip64/ });
  expect(result.files.length).toBeGreaterThanOrEqual(0);
});
```

Good:

```ts good file=src/unzip.test.ts
import { expect, it } from "vitest";
import { unzip } from "./unzip";

it("rejects zip64 archives", async () => {
  const result = await unzip(zip64Archive);
  expect(result.error).toMatchObject({ message: expect.stringMatching(/zip64/) });
  expect(result.files).toHaveLength(0);
});
```

### `no-absence-only-assertion`

Preset: `tests`. It rejects a text that a test checks only with `not.toContain`, `not.toMatch` or their `assert` forms.

**Why.** An empty page contains no secret, and neither does an error page. So a test that only checks what a
text lacks stays green when the page breaks, and when the guard it names is gone but the page fails
for another reason. One assertion on what the right text does contain makes the absence mean
something.

```ts bad file=example.test.ts
it("hides a private note", async () => {
  const page = await read("/notes");
  expect(page).not.toContain("Private note");
});
```

```ts good file=example.test.ts
it("hides a private note", async () => {
  const page = await read("/notes");
  expect(page).toContain("Shared note");
  expect(page).not.toContain("Private note");
});
```

### `no-constant-test`

Preset: `tests`. Rejects a test that calls no code and checks only data that it made, or a
relation between constants.

**Why.** A test that calls no code cannot find a bug in the code. When it checks data that the
test itself built, it tests JavaScript. When it checks a relation between two constants, the
check belongs next to the constants, as an `assert` that runs when the module loads, or as a
type. Then the rule holds in production too, not only in the test run.

Bad:

```ts bad file=src/limits.test.ts
import { expect, it } from "vitest";
import { BATCH_SIZE_MAX, PAGE_SIZE_MAX } from "./limits";

it("keeps a page inside a batch", () => {
  expect(PAGE_SIZE_MAX).toBeLessThanOrEqual(BATCH_SIZE_MAX);
});

it("builds the request", () => {
  const request = { service: "s3", region: "eu-north-1" };
  expect(request.service).toBe("s3");
});
```

Good:

```ts good file=src/limits.ts
import * as NodeAssert from "node:assert/strict";

export const PAGE_SIZE_MAX = 100;
export const BATCH_SIZE_MAX = 500;

NodeAssert.ok(PAGE_SIZE_MAX <= BATCH_SIZE_MAX, "a page fits in a batch");
```

A test that pins an imported value to a literal, such as `expect(DEFAULT_TIMEOUT_MS).toBe(30_000)`,
passes. It is a contract: it fails when someone changes a default by accident.

### `no-index-order-oracle`

Preset: `tests`. It rejects an order check that compares two `indexOf`, `search` or `findIndex` results.

**Why.** `indexOf` gives -1 for a text that is missing, and -1 is smaller than every position. So the check
"the safety rule comes first" passes when the safety rule is deleted. Assert the texts in their
order, or prove first that the earlier one is there.

```ts bad file=example.test.ts
it("puts the safety rule first", () => {
  expect(guide.indexOf("Never share")).toBeLessThan(guide.indexOf("How to start"));
});
```

```ts good file=example.test.ts
it("puts the safety rule first", () => {
  expect(guide.match(/Never share|How to start/gu)).toEqual(["Never share", "How to start"]);
});
```

### `no-mock-echo`

Preset: `tests`. Rejects an assertion on the value that the test told a mock to return.

**Why.** If the test says "return 5" and then checks that the result is 5, the only code under
test is the mock library. Agents write this often, because the test is green on the first try.
Give the mock to the code under test, and assert what that code does with it.

Bad:

```ts bad file=src/greet.test.ts
import { expect, it, vi } from "vitest";
import { fetchUser } from "./api";

vi.mock("./api");

it("fetches the user", async () => {
  vi.mocked(fetchUser).mockResolvedValue({ name: "Ada" });
  expect(await fetchUser("1")).toEqual({ name: "Ada" });
});
```

Good:

```ts good file=src/greet.test.ts
import { expect, it, vi } from "vitest";
import { fetchUser } from "./api";
import { greet } from "./greet";

vi.mock("./api");

it("greets the user by name", async () => {
  vi.mocked(fetchUser).mockResolvedValue({ name: "Ada" });
  expect(await greet("1")).toBe("Hello, Ada");
});
```

A spy that calls the real code, such as `vi.spyOn(parser, "parse")` with no
`mockReturnValue`, is not a mock here. Assertions on its results pass.

### `no-mocked-subject`

Preset: `tests`. Rejects a test file that mocks the module that it tests.

**Why.** `vi.mock("./cart")` in `cart.test.ts` replaces the code under test with a fake. Every
assertion after that checks the fake. Mock the dependencies of the module, not the module.

Bad:

```ts bad file=src/cart.test.ts
import { expect, it, vi } from "vitest";
import { total } from "./cart";

vi.mock("./cart", () => ({ total: () => 3 }));

it("totals the cart", () => {
  expect(total([1, 2])).toBe(3);
});
```

Good:

```ts good file=src/cart.test.ts
import { expect, it, vi } from "vitest";
import { total } from "./cart";

vi.mock("./tax-rates", () => ({ vatRate: () => 0 }));

it("totals the cart", () => {
  expect(total([1, 2])).toBe(3);
});
```

A partial mock that keeps the real module (`importOriginal`) passes, and so do paths through an
alias such as `@/cart`, because the rule cannot resolve them.

### `no-float-noise-oracle`

Preset: `tests`. Rejects an expected value with floating-point rounding noise, such as
`toBe(0.30000000000000004)`.

**Why.** Nobody writes `0.30000000000000004` from a spec. The number was copied from the output
of the code, so the test says "the code does what it does", including any bug. Write the value
that the spec gives, and compare with `toBeCloseTo`.

Bad:

```ts bad file=src/price.test.ts
import { expect, it } from "vitest";
import { withVat } from "./price";

it("adds VAT", () => {
  expect(withVat(2.32)).toBe(2.9000000000000004);
});
```

Good:

```ts good file=src/price.test.ts
import { expect, it } from "vitest";
import { withVat } from "./price";

it("adds VAT", () => {
  expect(withVat(2.32)).toBeCloseTo(2.9);
});
```

The rule checks only expected values. A boundary input such as
`roundTrip(0.9999999999999999)` passes.

### `no-swallowed-assertion`

Preset: `tests`. Rejects an assertion in a `try` block whose `catch` neither rethrows nor
asserts.

**Why.** A failed assertion throws an error. The `catch` catches that error too, logs it, and
the test passes. The test can never fail. Let the error escape, or use the matchers that are made
for errors: `rejects` and `toThrow`.

Bad:

```ts bad file=src/parse.test.ts
import { expect, it } from "vitest";
import { parse } from "./parse";

it("parses a number", async () => {
  try {
    expect(await parse("42")).toEqual({ value: 42 });
  } catch (error) {
    console.error(error);
  }
});
```

Good:

```ts good file=src/parse.test.ts
import { expect, it } from "vitest";
import { parse } from "./parse";

it("parses a number", async () => {
  expect(await parse("42")).toEqual({ value: 42 });
});

it("rejects text", async () => {
  await expect(parse("x")).rejects.toThrow("not a number");
});
```

## Effect

The rules in `effect`.

### `no-inline-schema-compile`

Preset: `effect`. It rejects a Schema decoder or encoder that is compiled inside a function body and
called at once.

**Why.** `Schema.decodeUnknownEffect(User)` does real work: it walks the schema and builds a decoder
function. Inside a function, that work runs again on every call. In a request handler or a message
consumer, you pay that cost thousands of times for the same result. When the schema itself is
written inline, the schema is rebuilt every call too. Compile once at module scope and reuse the
function.

Bad:

```ts bad
import { Schema } from "effect";

const User = Schema.Struct({ id: Schema.String, name: Schema.String });

export const parseUser = (body: unknown) => Schema.decodeUnknownEffect(User)(body);
```

Good:

```ts good
import { Schema } from "effect";

const User = Schema.Struct({ id: Schema.String, name: Schema.String });
const decodeUser = Schema.decodeUnknownEffect(User);

export const parseUser = (body: unknown) => decodeUser(body);
```

A schema that arrives as a parameter cannot move to module scope, so the rule lets it pass.

### `no-manual-effect-runtime-in-tests`

Preset: `effect`. It rejects `Effect.runPromise`, `Effect.runSync`, the other `Effect.run*`
functions and `ManagedRuntime.make` in test files.

**Why.** A test that runs an Effect by hand gets none of the test support from `@effect/vitest`. It
has no `TestClock`, so code that sleeps makes the test slow. It has no scope per test, so fibers and
resources can live on after the test ends. A failure comes back as a rejected promise, not as the
full Effect cause. `it.effect` gives you all of these, and test layers replace services in one
place.

Bad:

```ts bad file=src/cart.test.ts
import * as Effect from "effect/Effect";

import { addItem } from "./cart.ts";

test("adds an item", async () => {
  const cart = await Effect.runPromise(addItem("apple"));
  expect(cart.items).toEqual(["apple"]);
});
```

Good:

```ts good file=src/cart.test.ts
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { addItem } from "./cart.ts";

it.effect("adds an item", () =>
  Effect.gen(function* () {
    const cart = yield* addItem("apple");
    assert.deepStrictEqual(cart.items, ["apple"]);
  }),
);
```

An old test file can set the option `maxOccurrences` to its current count: the rule then blocks only
new runtimes.

### `prefer-catch-tags`

Preset: `effect`. It rejects `Effect.catchTag` and asks for `Effect.catchTags` with an object of
handlers.

**Why.** Effect has two ways to catch a tagged error. When a codebase uses both, readers must know
both, and a second error tag means a second `pipe` step. `catchTags` takes an object, so one tag and
five tags look the same. To handle one more failure, you add one key next to the others. One shape
makes recovery code easy to scan.

Bad:

```ts bad
import * as Effect from "effect/Effect";

import { findUser } from "./users.ts";

export const user = findUser("42").pipe(
  Effect.catchTag("UserNotFound", () => Effect.succeed(null)),
);
```

Good:

```ts good
import * as Effect from "effect/Effect";

import { findUser } from "./users.ts";

export const user = findUser("42").pipe(
  Effect.catchTags({ UserNotFound: () => Effect.succeed(null) }),
);
```

### `prefer-effect-fn`

Preset: `effect` (off in test files). It rejects a reusable function that only returns
`Effect.gen(...)`.

**Why.** A plain function that wraps `Effect.gen` has no name in a trace. When it fails in
production, the span tree and the error do not say which operation ran. `Effect.fn("Users.find")`
adds a span with that name and keeps the call site in the stack trace. It is also shorter: one
wrapper, not two. Use `Effect.gen` only for inline programs, and `Effect.fnUntraced` only for hot
paths where you measured the cost of the span.

Bad:

```ts bad
import * as Effect from "effect/Effect";

export const findUser = (id: string) =>
  Effect.gen(function* () {
    yield* Effect.log(`finding user ${id}`);
    return { id };
  });
```

Good:

```ts good
import * as Effect from "effect/Effect";

export const findUser = Effect.fn("Users.find")(function* (id: string) {
  yield* Effect.log(`finding user ${id}`);
  return { id };
});
```

## React

The rules in `react` and `reactCompiler`.

### `no-unreasoned-state-sync`

Preset: `react`. It reports every `useEffect`, `useLayoutEffect` and `useInsertionEffect` that has
no suppression comment with a reason.

**Why.** Most effects copy one piece of state into another. That costs an extra render, and for one
frame the screen shows the old value. Effects that set state that other effects read turn into
chains that are hard to follow and easy to break. Usually there is a better place: compute the value
during render, do the work in the event handler, or key the component. An effect is right only when
it keeps something outside React in step, such as a listener, a timer or a connection. The rule
makes the author write down what that is.

Bad:

```tsx bad
import { useEffect, useState } from "react";

export function Greeting({ first, last }: { first: string; last: string }) {
  const [fullName, setFullName] = useState("");
  useEffect(() => {
    setFullName(`${first} ${last}`);
  }, [first, last]);
  return <h1>{fullName}</h1>;
}
```

Good:

```tsx good
export function Greeting({ first, last }: { first: string; last: string }) {
  const fullName = `${first} ${last}`;
  return <h1>{fullName}</h1>;
}
```

An effect that really syncs with the outside world stays, with `// oxlint-disable-next-line
jandragsbaek/no-unreasoned-state-sync -- <what it syncs with>` above it.

### `no-hookless-use-function`

Preset: `reactCompiler`. It rejects a function named `use*` that calls no hook in its own body.

**Why.** The React Compiler compiles components and hooks, and it treats a hook as a function that
calls hooks. A `use*` function that calls none gets skipped, so whatever it returns is rebuilt on
every render. The name also lies to readers and to the hook rules: they forbid a call in a condition
or a loop for no reason. Give it a plain name, or make it read the hook it needs.

Bad:

```tsx bad
const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function usePriceLabel(cents: number) {
  return formatter.format(cents / 100);
}
```

Good:

```tsx good
const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(cents: number) {
  return formatter.format(cents / 100);
}
```

### `no-manual-memo`

Preset: `reactCompiler`. It rejects `useMemo`, `useCallback` and the `"use memo"`, `"use no memo"`
and `"use no forget"` directives.

**Why.** The React Compiler memoizes values and functions on its own. A manual `useMemo` adds a
dependency array that someone must keep correct, and a wrong array gives stale values. It is noise
that hides the real logic. The `"use no memo"` directive is worse: it turns the compiler off for
that function, so a bailout stays hidden and the function silently stops being optimized. Write the
plain value, and fix the code the compiler cannot handle.

Bad:

```tsx bad
import { useMemo } from "react";

export function CartTotal({ items }: { items: Array<{ price: number }> }) {
  const total = useMemo(() => items.reduce((sum, item) => sum + item.price, 0), [items]);
  return <p>{total}</p>;
}
```

Good:

```tsx good
export function CartTotal({ items }: { items: Array<{ price: number }> }) {
  const total = items.reduce((sum, item) => sum + item.price, 0);
  return <p>{total}</p>;
}
```

While a codebase moves to full compiler coverage, the option `allowMemoHooks: true` permits the two
hooks. The directives stay banned.

## Product copy, UI text and theming

The rules in `productCopy`, `uiText` and `theming`.

### `no-em-dash-copy`

Preset: `productCopy`. It rejects em dashes in strings, template literals and JSX text.

**Why.** Em dashes are a strong sign of machine-written text, and many readers now notice them. They
also make sentences long, where a period would make two clear ones. Some fonts and terminals show
them badly, and they are hard to type, so copy edits by hand drift. A period, comma, colon or
parentheses does the same job. Comments and regular expressions are not checked, because users do
not read them.

Bad:

```tsx bad
export const SyncError = () => <p>Sync failed — check your connection and try again.</p>;
```

Good:

```tsx good
export const SyncError = () => <p>Sync failed. Check your connection and try again.</p>;
```

### `no-uncounted-plural`

Preset: `productCopy({ files })`. It rejects a template with a count before a plural unit of time (`years`, `days`, `minutes` and so on) when the function has no case for one. The option `nouns` replaces the list.

**Why.** A count is 1 sooner or later, and then the page says "1 years old". Tests rarely use 1, so readers
find it first.

```ts bad
const age = (years: number) => `${years} years old`;
```

```ts good
const age = (years: number) => (years === 1 ? "1 year old" : `${years} years old`);
```

### `no-untranslated-ui-text`

Preset: `uiText`. It rejects text in JSX and in attributes that users read or hear (`aria-label`,
`placeholder`, `title`, `alt` and similar) when the text is not read from a message catalog.

**Why.** In an app with translations, one inline string is enough to break a screen. A Danish user
sees an English "Close" button among Danish text, and nobody notices until a user reports it. Screen
reader labels are the easiest to miss, because nobody sees them. When all text goes through the
catalog, translators find every string in one place. Separators and numbers pass, because they have
no letters.

Bad:

```tsx bad
export const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <button aria-label="Close dialog" onClick={onClose}>
    Close
  </button>
);
```

Good:

```tsx good
import { t } from "./i18n.ts";

export const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <button aria-label={t.dialog.closeLabel} onClick={onClose}>
    {t.dialog.close}
  </button>
);
```

The option `message` tells the reader where the project's catalogs are. The `uiText({ files, message
})` preset passes it on.

### `no-raw-color`

Preset: `theming`. It rejects color literals in code: hex values, `rgb()`, `oklch()` and similar
functions, and named colors in color places such as `style`, `fill` or `fillStyle`.

**Why.** A hard-coded color ignores the theme. It looks right in light mode, and in dark mode it
turns into white text on a white card or a border you cannot see. When a designer changes the brand
color, every literal must be found by hand, and some always stay behind. A CSS custom property such
as `var(--accent)` follows every theme and its light and dark variants. Selectors like `#add` and
text like "issue #123" pass.

Bad:

```tsx bad
export const Badge = ({ label }: { label: string }) => (
  <span style={{ color: "#ffffff", background: "#1e2f7a" }}>{label}</span>
);
```

Good:

```tsx good
export const Badge = ({ label }: { label: string }) => (
  <span style={{ color: "var(--on-accent)", background: "var(--accent)" }}>{label}</span>
);
```

The option `message` names the project's theme tokens and where they live. The `theming({ files,
message })` preset passes it on.
