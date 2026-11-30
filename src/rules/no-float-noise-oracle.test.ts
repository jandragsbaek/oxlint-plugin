import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-float-noise-oracle", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-float-noise-oracle", () => {
  rule.valid(
    "allows values from a spec",
    `
      import { expect, it } from "vitest";
      it("adds", () => {
        expect(add(0.1, 0.2)).toBeCloseTo(0.3);
        expect(ratio()).toBe(0.999999);
        expect(rate()).toBe(1.0000001);
        expect(pi()).toBe(3.141592653589793);
        expect(big()).toBe(1_000_000_000_000_000);
        expect(roundTrip(0.9999999999999999)).toBe(expected);
        const boundary = 0.30000000000000004;
        assert.ok(isBoundary(input), \`Boundary \${0.9999999999999999}\`);
        assert.isString(value, \`Boundary \${0.9999999999999999}\`);
      });
    `,
  );

  rule.invalid(
    "reports expected values copied from floating-point output",
    `
      import { assert, expect, it } from "vitest";
      it("adds", () => {
        expect(add(0.1, 0.2)).toBe(0.30000000000000004);
        expect(total(p, q)).toBe(2.9000000000000004);
        expect(share()).toEqual({ value: 0.7999999999999999 });
        expect(tiny()).toBe(1.0000000000000002e-7);
        assert.strictEqual(sum(0.1, 0.2), 0.30000000000000004);
      });
    `,
    (output) => {
      assert.match(output, /rounding noise/u);
      assert.equal(output.match(/no-float-noise-oracle/gu)?.length, 5);
    },
  );
});
