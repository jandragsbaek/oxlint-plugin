import { assert, describe } from "@effect/vitest";

import { createOxlintRuleHarness } from "../../test/utils.ts";

const rule = createOxlintRuleHarness("jandragsbaek/no-cleanup-after-await");

describe("jandragsbaek/no-cleanup-after-await", () => {
  rule.valid(
    "allows a release that always runs and an error that survives",
    `
      async function run() {
        try {
          await work();
        } catch (error) {
          await rollback().catch(report);
          await connection.query("ROLLBACK").then(markUsable, markBroken);
          log(error);
          throw error;
        } finally {
          connection.release();
          await pool.end();
        }
      }
      async function convert() {
        try {
          await work();
        } catch (error) {
          await report(error);
          throw new WorkError({ cause: error });
        } finally {
          try {
            await unlock();
          } catch (error) {
            report(error);
          }
          connection.release();
        }
      }
    `,
  );

  rule.invalid(
    "reports an await that can skip the release or hide the error",
    `
      async function run() {
        try {
          await work();
        } catch (error) {
          await connection.query("ROLLBACK");
          throw error;
        } finally {
          await connection.query("SELECT pg_advisory_unlock_all()");
          connection.release();
        }
      }
    `,
    (output) => {
      assert.equal(output.match(/no-cleanup-after-await/gu)?.length, 2);
    },
  );
});

const inTestFile = createOxlintRuleHarness("jandragsbaek/no-cleanup-after-await", {
  filename: "fixture.test.ts",
});

describe("jandragsbaek/no-cleanup-after-await in a test file", () => {
  inTestFile.valid(
    "allows teardown steps, since the test runner reports the failure",
    `
      try {
        await work();
      } finally {
        await first.close();
        await second.close();
      }
    `,
  );
});
