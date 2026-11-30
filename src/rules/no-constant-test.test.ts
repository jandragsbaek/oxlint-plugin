import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-constant-test", {
  filename: "fixture.test.ts",
});
const tsxRule = createOxlintRuleHarness("jandragsbaek/no-constant-test", {
  filename: "fixture.test.tsx",
});

describe("jandragsbaek/no-constant-test", () => {
  rule.valid(
    "allows tests that call the code under test",
    `
      import { assert, expect, it } from "vitest";
      import { Cart, render, total } from "./cart";
      it("totals", () => {
        expect(total([1, 2])).toBe(3);
      });
      it("constructs", () => {
        expect(new Cart().items).toEqual([]);
      });
      it("loads", async () => {
        const cart = await import("./cart");
        expect(cart.EMPTY).toEqual([]);
      });
      it("throws", () => {
        expect(() => total(null)).toThrow("items");
      });
      it.effect("runs", () => Effect.gen(function* () {
        assert.strictEqual(yield* load, 1);
      }));
      it("has no assertion yet", () => {});
      it("keeps the flag on", () => {
        expect(flags.enabled).toBe(true);
        expect(DEFAULT_TIMEOUT_MS).toBe(30_000);
      });
      it.todo("documents later");
    `,
  );

  tsxRule.valid(
    "allows tests that render JSX",
    `
      import { expect, it } from "vitest";
      import { Cart } from "./cart";
      it("renders", () => {
        expect(<Cart />).toMatchSnapshot();
      });
    `,
  );

  rule.invalid(
    "reports tests on constants",
    `
      import { expect, it } from "vitest";
      import { BATCH_SIZE_MAX, PAGE_SIZE_MAX } from "./limits";
      it("keeps a page inside a batch", () => {
        expect(PAGE_SIZE_MAX).toBeLessThanOrEqual(BATCH_SIZE_MAX);
      });
    `,
    (output) => {
      assert.match(output, /calls no code/u);
    },
  );

  rule.invalid(
    "reports tests on data the test made",
    `
      import { assert, expect, test } from "vitest";
      test("builds params", () => {
        const params = { service: "s3", region: "eu-north-1" };
        expect(params.service).toBe("s3");
        expect(params).toHaveProperty("region");
      });
      test.each([[1, 2, 3]])("adds %i and %i", (a, b, sum) => {
        assert.strictEqual(a + b, sum);
      });
    `,
    (output) => {
      assert.equal(output.match(/no-constant-test/gu)?.length, 2);
    },
  );
});
