import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-absence-only-assertion", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-absence-only-assertion", () => {
  rule.valid(
    "allows an absence next to something the text does contain",
    `
      import { assert, expect, it } from "vitest";
      it("hides the secret", async () => {
        const page = await read("/notes");
        expect(page).toContain("Notes");
        expect(page).not.toContain("secret");
        expect(await read("/people")).toMatch(/Ada/u);
        expect((await read("/people")).toLowerCase()).not.toContain("secret");
        const answer = await call("search");
        expect(answer.found).toEqual(["Ada"]);
        expect(JSON.stringify(answer)).not.toContain("secret");
        assert.include(menu, "Tasks");
        assert.notInclude(menu, "secret");
      });
    `,
  );

  rule.valid(
    "allows other negated matchers",
    `
      import { expect, it } from "vitest";
      it("changes the id", () => {
        expect(next).not.toBe(previous);
        expect(record).not.toHaveProperty("replacedBy");
      });
    `,
  );

  rule.invalid(
    "reports a text that is checked only for what it lacks",
    `
      import { assert, expect, it } from "vitest";
      it("hides the secret", async () => {
        const page = await read("/notes");
        expect(page).not.toContain("secret");
        expect(page).not.toMatch(/private/u);
        expect(await read("/people")).not.toContain("secret");
        expect(JSON.stringify(answer)).not.toContain("secret");
        assert.notInclude(menu, "secret");
      });
    `,
    (output) => {
      assert.equal(output.match(/no-absence-only-assertion/gu)?.length, 4);
    },
  );

  rule.invalid(
    "reports each text on its own",
    `
      import { expect, it } from "vitest";
      it("hides the secret", async () => {
        expect(await read("/notes")).toContain("Notes");
        expect(await read("/people")).not.toContain("secret");
      });
    `,
    (output) => {
      assert.equal(output.match(/no-absence-only-assertion/gu)?.length, 1);
    },
  );
});
