import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-index-order-oracle", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-index-order-oracle", () => {
  rule.valid(
    "allows order checks that a missing text fails",
    `
      import { assert, expect, it } from "vitest";
      it("orders", () => {
        expect(page.match(/first|second/gu)).toEqual(["first", "second"]);
        expect(page.indexOf("first")).toBe(0);
        expect(page.indexOf("second")).toBeGreaterThan(-1);
        expect(price).toBeLessThan(limit);
        assert.isBelow(price, limit);
      });
    `,
  );

  rule.valid(
    "allows a position that another assertion proves present",
    `
      import { expect, it } from "vitest";
      it("orders", () => {
        const first = page.indexOf("first");
        const second = page.indexOf("second");
        const third = page.indexOf("third");
        expect(first).not.toBe(-1);
        expect(first).toBeLessThan(second);
        expect(second).toBeLessThan(third);
      });
    `,
  );

  rule.invalid(
    "reports a comparison of two positions",
    `
      import { assert, expect, it } from "vitest";
      it("orders", () => {
        expect(page.indexOf("first")).toBeLessThan(page.indexOf("second"));
        expect(page.search(/second/u)).toBeGreaterThan(page.search(/first/u));
        expect(page.indexOf("first") < page.indexOf("second")).toBe(true);
        assert.isBelow(ids.findIndex(isFirst), ids.findIndex(isSecond));
        assert.ok(page.indexOf("second") > page.indexOf("first"));
      });
    `,
    (output) => {
      assert.equal(output.match(/no-index-order-oracle/gu)?.length, 5);
    },
  );

  rule.invalid(
    "reports a stored position that nothing proves present",
    `
      import { expect, it } from "vitest";
      it("orders", () => {
        const first = page.indexOf("first");
        const second = page.indexOf("second");
        expect(first).toBeLessThan(second);
      });
    `,
    (output) => {
      assert.equal(output.match(/no-index-order-oracle/gu)?.length, 1);
    },
  );
});
