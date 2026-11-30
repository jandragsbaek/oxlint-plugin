import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-vacuous-matcher", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-vacuous-matcher", () => {
  rule.valid(
    "allows matchers that can fail",
    `
      import { assert, expect, it } from "vitest";
      it("parses", () => {
        expect(error).toMatchObject({ message: expect.stringMatching(/zip64/) });
        expect(error).toEqual({ message: /zip64/ });
        expect(list).toMatchObject([]);
        expect(list.length).toBeGreaterThanOrEqual(1);
        expect(typeof value).toBe("string");
        expect(handler).toBeTypeOf("object");
        expect(result).toEqual({ id: expect.anything() });
        expect(typeof value).not.toBe("undefined");
        assert.isAtLeast(list.length, 2);
        assert.strictEqual(typeof value, "number");
      });
    `,
  );

  rule.invalid(
    "reports toMatchObject that matches anything",
    `
      import { expect, it } from "vitest";
      it("fails", () => {
        expect(error).toMatchObject({});
        expect(error).toMatchObject({ message: /zip64/ });
        expect(errors).toMatchObject([{ cause: { message: /zip64/i } }]);
      });
    `,
    (output) => {
      assert.match(output, /matches any object/);
      assert.match(output, /expect\.stringMatching/);
      assert.equal(output.match(/no-vacuous-matcher/g)?.length, 3);
    },
  );

  rule.invalid(
    "reports sizes that are never negative and typeof truthiness",
    `
      import { assert, expect, it } from "vitest";
      it("lists", () => {
        expect(list.length).toBeGreaterThanOrEqual(0);
        expect(map.size).toBeGreaterThan(-1);
        expect(typeof value).toBeDefined();
        expect(typeof value).not.toBeUndefined();
        assert.isAtLeast(list.length, 0);
        assert.ok(typeof value);
      });
    `,
    (output) => {
      assert.match(output, /never negative/);
      assert.match(output, /non-empty string/);
      assert.equal(output.match(/no-vacuous-matcher/g)?.length, 6);
    },
  );

  rule.invalid(
    "reports function-type checks and expect.anything as the whole value",
    `
      import { assert, expect, it } from "vitest";
      it("exports", () => {
        expect(typeof createCart).toBe("function");
        expect(createCart).toBeTypeOf("function");
        expect(createCart).toBeInstanceOf(Function);
        assert.isFunction(createCart);
        assert.typeOf(createCart, "function");
        expect(createCart()).toEqual(expect.anything());
      });
    `,
    (output) => {
      assert.match(output, /proves that this is a function/);
      assert.match(output, /not null/);
      assert.equal(output.match(/no-vacuous-matcher/g)?.length, 6);
    },
  );
});
