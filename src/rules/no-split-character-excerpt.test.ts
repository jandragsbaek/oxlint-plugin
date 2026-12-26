import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-split-character-excerpt");

describe("jandragsbaek/no-split-character-excerpt", () => {
  rule.valid(
    "allows cuts that show no excerpt, and cuts between characters",
    `
      const day = iso.slice(0, 10);
      const label = \`\${name.slice(0, 10)} and more\`;
      const rest = \`\${text.slice(3)}…\`;
      const excerpt = \`\${Array.from(text).slice(0, 80).join("")}…\`;
      const loading = \`\${name}…\`;
    `,
  );

  rule.invalid(
    "reports a slice before an ellipsis",
    `
      const a = \`\${text.slice(0, 80)}…\`;
      const b = \`\${text.slice(0, 80).trimEnd()}...\`;
      const c = text.substring(0, 80) + "…";
      const d = text.trim().substr(0, 80) + "...";
    `,
    (output) => {
      assert.equal(output.match(/no-split-character-excerpt/gu)?.length, 4);
    },
  );
});
