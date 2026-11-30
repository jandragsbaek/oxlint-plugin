import { defineRule } from "@oxlint/plugins";

import { isTestFile } from "../test-assertions.ts";

const FRACTION_WITH_ROUNDING_NOISE = /\.\d*?(?:0{6,}|9{6,})\d{0,3}$/u;
const SIGNIFICANT_DIGITS_OF_A_PRINTED_DOUBLE = 15;
const EXPONENT = /e[+-]?\d+$/iu;

const MESSAGE =
  "This number has floating-point rounding noise, so it was copied from the output. Write the value the spec gives, and compare with `toBeCloseTo`.";

const significantDigits = (mantissa: string) =>
  mantissa.replaceAll(/\D/gu, "").replace(/^0+/u, "").length;

const hasRoundingNoise = (raw: string) => {
  const mantissa = raw.replaceAll("_", "").replace(EXPONENT, "");
  return (
    FRACTION_WITH_ROUNDING_NOISE.test(mantissa) &&
    significantDigits(mantissa) >= SIGNIFICANT_DIGITS_OF_A_PRINTED_DOUBLE
  );
};

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow numbers with floating-point rounding noise in tests, such as `0.30000000000000004`.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      Literal(node) {
        if (typeof node.value !== "number" || node.raw === null) return;
        if (hasRoundingNoise(node.raw)) context.report({ node, message: MESSAGE });
      },
    };
  },
});
