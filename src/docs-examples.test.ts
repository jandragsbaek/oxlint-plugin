import { assert, describe, it } from "@effect/vitest";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { createOxlintRuleHarness } from "../test/utils.ts";
import plugin from "./index.ts";

const DOCS_DIR = NodePath.join(import.meta.dirname, "..", "docs");
const RULE_HEADING = /^### `([a-z-]+)`$/u;
const EXAMPLE_FENCE = /^```(ts|tsx) (bad|good)((?: [a-z]+=\S+)*)$/u;
const FENCE_END = "```";

interface Example {
  readonly doc: string;
  readonly line: number;
  readonly rule: string;
  readonly verdict: "bad" | "good";
  readonly filename: string;
  readonly ruleOptions: ReadonlyArray<unknown>;
  readonly source: string;
}

const attributesOf = (text: string) =>
  new Map(
    text
      .trim()
      .split(" ")
      .filter((pair) => pair.length > 0)
      .map((pair) => {
        const at = pair.indexOf("=");
        return [pair.slice(0, at), pair.slice(at + 1)] as const;
      }),
  );

const parseOptions = (json: string | undefined): ReadonlyArray<unknown> => {
  if (json === undefined) return [];
  const parsed: unknown = JSON.parse(json);
  return [parsed];
};

const examplesIn = (doc: string): ReadonlyArray<Example> => {
  const lines = NodeFS.readFileSync(NodePath.join(DOCS_DIR, doc), "utf8").split("\n");
  const examples: Array<Example> = [];
  let rule: string | undefined;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const heading = RULE_HEADING.exec(line);
    if (heading !== null) rule = heading[1];
    const fence = EXAMPLE_FENCE.exec(line);
    if (fence === null || rule === undefined) continue;
    const end = lines.indexOf(FENCE_END, index + 1);
    assert.isAbove(end, index, `${doc}:${index + 1} has no closing fence`);
    const [, language = "ts", verdict, attributes = ""] = fence;
    const attribute = attributesOf(attributes);
    examples.push({
      doc,
      line: index + 1,
      rule,
      verdict: verdict === "bad" ? "bad" : "good",
      filename: attribute.get("file") ?? `example.${language}`,
      ruleOptions: parseOptions(attribute.get("options")),
      source: `${lines.slice(index + 1, end).join("\n")}\n`,
    });
    index = end;
  }
  return examples;
};

const docs = NodeFS.readdirSync(DOCS_DIR).filter((name) => name.endsWith(".md"));
const examples = docs.flatMap(examplesIn);

describe("docs examples", () => {
  it("show a bad and a good example of every rule", () => {
    for (const rule of Object.keys(plugin.rules ?? {})) {
      const verdicts = new Set(
        examples.filter((example) => example.rule === rule).map((example) => example.verdict),
      );
      assert.deepStrictEqual([...verdicts].toSorted(), ["bad", "good"], `docs: ${rule}`);
    }
  });

  for (const example of examples) {
    const harness = createOxlintRuleHarness(`jandragsbaek/${example.rule}`, {
      filename: example.filename,
      ruleOptions: example.ruleOptions,
    });
    const name = `${example.doc}:${example.line} ${example.rule} (${example.verdict})`;
    if (example.verdict === "bad") harness.invalid(name, example.source);
    else harness.valid(name, example.source);
  }
});
