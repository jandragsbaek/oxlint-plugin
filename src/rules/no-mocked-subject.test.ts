import { describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-mocked-subject", {
  filename: "src/cart.test.ts",
});
const indexRule = createOxlintRuleHarness("jandragsbaek/no-mocked-subject", {
  filename: "src/cart/index.test.ts",
});

describe("jandragsbaek/no-mocked-subject", () => {
  rule.valid(
    "allows mocks of dependencies, packages and partial mocks of the subject",
    `
      import { vi } from "vitest";
      vi.mock("./payment");
      vi.mock("./cart-store.ts");
      vi.mock("cart");
      vi.mock("./cart", async (importOriginal) => ({ ...(await importOriginal()), now: vi.fn() }));
      vi.mock(import("./tax"));
    `,
  );

  rule.invalid(
    "reports a mock of the module under test",
    `
      import { vi } from "vitest";
      vi.mock("./cart");
    `,
  );

  rule.invalid(
    "reports the subject with an extension, through an alias or by import",
    `
      import { vi } from "vitest";
      vi.mock("../src/cart.ts", () => ({ total: () => 3 }));
      vi.doMock("@/cart");
      vi.mock(import("./cart"));
    `,
  );

  indexRule.invalid(
    "reports an index module mocked by its folder name",
    `
      import { vi } from "vitest";
      vi.mock("../cart");
    `,
  );
});
