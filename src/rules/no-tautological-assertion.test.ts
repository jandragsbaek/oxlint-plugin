import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-tautological-assertion", {
  filename: "fixture.test.ts",
});
const ruleOutsideTests = createOxlintRuleHarness("jandragsbaek/no-tautological-assertion");

describe("jandragsbaek/no-tautological-assertion", () => {
  rule.valid(
    "allows a result compared with a value from the spec",
    `
      import { assert, expect, it } from "vitest";
      import { createId, total } from "./cart";
      it("totals", () => {
        expect(total([1, 2])).toBe(3);
        expect("a@b.dk").toMatch(EMAIL_PATTERN);
        expect(createId()).not.toBe(createId());
        expect(nextId()).toBe(nextId());
        expect(format(user)).toEqual(format(user));
        expect(cursor.next).toBe(cursor.next);
        expect(items).toHaveLength(other.length);
        assert.strictEqual(total([2]), 2);
        assert.isTrue(isValid(input));
      });
    `,
  );

  ruleOutsideTests.valid(
    "ignores files that are not tests",
    `
      expect(true).toBe(true);
    `,
  );

  rule.invalid(
    "reports a value compared with itself",
    `
      import { expect, it } from "vitest";
      it("formats", () => {
        expect(user).toEqual( user );
        expect(list).toHaveLength(list.length);
        expect(count).toBeGreaterThanOrEqual(count);
      });
    `,
    (output) => {
      assert.match(output, /compares a value with itself/u);
      assert.equal(output.match(/no-tautological-assertion/gu)?.length, 3);
    },
  );

  rule.invalid(
    "reports literals checked against literals",
    `
      import { expect, it } from "vitest";
      it("works", () => {
        expect(true).toBe(true);
        expect(1).toBeTruthy();
        expect(\`done\`).toEqual("done");
      });
    `,
    (output) => {
      assert.match(output, /literal against a literal/u);
      assert.equal(output.match(/no-tautological-assertion/gu)?.length, 3);
    },
  );

  rule.invalid(
    "reports the assert forms",
    `
      import { assert, it } from "@effect/vitest";
      it("works", () => {
        assert(true);
        assert.isTrue(true);
        assert.strictEqual(result, result);
        assert.deepStrictEqual(list, list);
      });
    `,
    (output) => {
      assert.equal(output.match(/no-tautological-assertion/gu)?.length, 4);
    },
  );
});
