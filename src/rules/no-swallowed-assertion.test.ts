import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-swallowed-assertion", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-swallowed-assertion", () => {
  rule.valid(
    "allows a catch that rethrows or asserts, and try blocks with no catch",
    `
      import { expect, it } from "vitest";
      it("parses", async () => {
        try {
          expect(parse("x")).toBe(1);
        } catch (error) {
          log(error);
          throw error;
        }
        try {
          await load();
          expect.fail("load must reject");
        } catch (error) {
          expect(error).toBeInstanceOf(LoadError);
        }
        try {
          expect(parse("y")).toBe(2);
        } finally {
          cleanup();
        }
        try {
          await load();
        } catch {
          retry();
        }
        try {
          emitter.on("saved", (event) => expect(event.id).toBe(1));
        } catch {
          retry();
        }
        try {
          return (async () => {
            expect(await load()).toBe(1);
          })();
        } catch {
          retry();
        }
      });
    `,
  );

  rule.invalid(
    "reports an assertion that the catch swallows",
    `
      import { expect, it } from "vitest";
      it("parses", async () => {
        try {
          const result = await parse("x");
          expect(result).toEqual({ ok: true });
        } catch (error) {
          console.error(error);
        }
      });
    `,
    (output) => {
      assert.match(output, /cannot fail the test/u);
    },
  );

  rule.invalid(
    "reports an assertion in a function the try calls right away",
    `
      import { expect, it } from "vitest";
      it("parses", async () => {
        try {
          (() => expect(parse("x")).toBe(1))();
        } catch {
          retry();
        }
        try {
          await (async () => expect(await load()).toBe(2))();
        } catch {
          retry();
        }
      });
    `,
    (output) => {
      assert.equal(output.match(/no-swallowed-assertion/gu)?.length, 2);
    },
  );

  rule.invalid(
    "reports the assert form",
    `
      import { assert, it } from "@effect/vitest";
      it("parses", () => {
        try {
          assert.strictEqual(parse("x"), 1);
        } catch {}
      });
    `,
  );
});
