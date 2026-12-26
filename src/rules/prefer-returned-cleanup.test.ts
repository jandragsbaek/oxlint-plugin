import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/prefer-returned-cleanup", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/prefer-returned-cleanup", () => {
  rule.valid(
    "allows a returned cleanup and a teardown that does more",
    `
      import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
      beforeAll(() => installFakeServer());
      let server = startServer();
      beforeAll(() => {
        server = startServer();
      });
      afterAll(() => server.close());
      let restore = () => {};
      beforeEach(() => {
        restore = installFakeClock();
      });
      afterAll(() => restore());
      let stop = () => {};
      beforeEach(() => {
        stop = listen();
      });
      afterEach(() => {
        if (listening) stop();
        stop();
      });
    `,
  );

  rule.invalid(
    "reports a variable that only carries the cleanup to the teardown hook",
    `
      import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
      let restoreFetch = () => {};
      beforeAll(() => {
        restoreFetch = installFakeServer();
      });
      afterAll(() => restoreFetch());
      let stop: () => Promise<void>;
      beforeEach(async () => {
        stop = await listen();
      });
      afterEach(async () => {
        await stop();
      });
    `,
    (output) => {
      assert.equal(output.match(/prefer-returned-cleanup/gu)?.length, 2);
    },
  );
});
