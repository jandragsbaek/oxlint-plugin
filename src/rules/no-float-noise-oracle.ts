import { defineRule } from "@oxlint/plugins";

import * as Option from "effect/Option";

import { assertionSides, descendants, isTestFile, parseAssertion } from "../test-assertions.ts";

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
        "Disallow expected values with floating-point rounding noise, such as `toBe(0.30000000000000004)`.",
    },
  },
  create(context) {
    if (!isTestFile(context.filename)) return {};

    return {
      CallExpression(node) {
        const assertion = parseAssertion(node);
        if (Option.isNone(assertion)) return;
        for (const expected of assertionSides(assertion.value).expected) {
          for (const child of [expected, ...descendants(expected)]) {
            if (child.type !== "Literal" || typeof child.value !== "number") continue;
            if (child.raw !== null && hasRoundingNoise(child.raw)) {
              context.report({ node: child, message: MESSAGE });
            }
          }
        }
      },
    };
  },
});
