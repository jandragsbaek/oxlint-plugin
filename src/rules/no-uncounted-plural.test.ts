import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-uncounted-plural");

describe("jandragsbaek/no-uncounted-plural", () => {
  rule.valid(
    "allows a case for one, a fixed count and other words",
    `
      const a = years === 1 ? "1 year" : \`\${years} years\`;
      const everyDays = (days: number) => {
        if (days === 1) return "every day";
        return \`every \${days} days\`;
      };
      const b = \`At most \${MAX_DAYS} days\`;
      const c = \`\${7} days\`;
      const d = \`\${name} yearsmith\`;
      const e = \`\${count} notes\`;
    `,
  );

  rule.invalid(
    "reports a count that can be one",
    `
      const a = \`\${years} years old\`;
      const b = \`in \${soon.days} days\`;
      const c = years > 9 ? \`\${days} days\` : "";
    `,
    (output) => {
      assert.equal(output.match(/no-uncounted-plural/gu)?.length, 3);
    },
  );
});

const withNouns = createOxlintRuleHarness("jandragsbaek/no-uncounted-plural", {
  ruleOptions: [{ nouns: ["notes"] }],
});

describe("jandragsbaek/no-uncounted-plural with nouns", () => {
  withNouns.valid("checks only the named nouns", "const a = `${years} years`;");
  withNouns.invalid("reports a named noun", "const a = `${count} notes`;");
});
