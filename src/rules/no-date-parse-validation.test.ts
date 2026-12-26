import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-date-parse-validation");

describe("jandragsbaek/no-date-parse-validation", () => {
  rule.valid(
    "allows other reads of a date and other NaN checks",
    `
      const at = Date.parse(text);
      const isPast = new Date(text).getTime() < now;
      const isMissing = Number.isNaN(price);
      const isBroken = Number.isNaN(new Date(year, month, day).getTime());
      const day = Temporal.PlainDate.from(text);
    `,
  );

  rule.invalid(
    "reports a NaN check on a parsed date",
    `
      const a = Number.isNaN(Date.parse(text));
      const b = !isNaN(new Date(text).getTime());
      const c = isNaN(new Date(text).valueOf());
      const d = isNaN(new Date(text));
    `,
    (output) => {
      assert.equal(output.match(/no-date-parse-validation/gu)?.length, 4);
    },
  );
});
