import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-mock-echo", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-mock-echo", () => {
  rule.valid(
    "allows assertions on the code that uses the mock",
    `
      import { expect, it, vi } from "vitest";
      import { fetchUser } from "./api";
      import { greet } from "./greet";
      vi.mock("./api");
      it("greets", async () => {
        const send = vi.fn();
        vi.mocked(fetchUser).mockResolvedValue({ name: "Ada" });
        expect(await greet("1", send)).toBe("Hello Ada");
        expect(send).toHaveBeenCalledWith("Hello Ada");
        expect(send.mock.calls).toHaveLength(1);
      });
    `,
  );

  rule.valid(
    "allows a spy that calls through and vi.mocked as a type helper",
    `
      import { expect, it, vi } from "vitest";
      import { fetchUser, subject } from "./api";
      it("observes", async () => {
        vi.spyOn(subject, "run");
        expect(subject.run()).toBe(4);
        const parse = vi.spyOn(parser, "parse");
        parser.parse("1");
        expect(parse.mock.results[0]?.value).toBe(1);
        const fake = vi.fn();
        fake.mockReturnValue(2);
        expect(fake[mock][results]).toBe(200);
        expect(await vi.mocked(fetchUser)("2")).toEqual({ name: "Bo" });
      });
    `,
  );

  rule.invalid(
    "reports a call of the mock itself",
    `
      import { expect, it, vi } from "vitest";
      import { fetchUser } from "./api";
      it("fetches", async () => {
        const price = vi.fn().mockReturnValue(5);
        expect(price()).toBe(5);
        vi.mocked(fetchUser).mockResolvedValue({ name: "Ada" });
        expect(await fetchUser("1")).toEqual({ name: "Ada" });
        expect(await vi.mocked(fetchUser)("1")).toEqual({ name: "Ada" });
      });
    `,
    (output) => {
      assert.match(output, /tests the mock/u);
      assert.equal(output.match(/no-mock-echo/gu)?.length, 3);
    },
  );

  rule.invalid(
    "reports spies and mock.results",
    `
      import { assert, expect, it, vi } from "vitest";
      it("rounds", () => {
        vi.spyOn(Math, "random").mockReturnValue(0.5);
        expect(Math.random()).toBe(0.5);
        const clock = vi.fn(() => 7);
        clock();
        expect(clock.mock.results[0]?.value).toBe(7);
        assert.strictEqual(clock(), 7);
      });
    `,
    (output) => {
      assert.equal(output.match(/no-mock-echo/gu)?.length, 3);
    },
  );
});
