import type { ESTree, Scope, Variable } from "@oxlint/plugins";
import * as Option from "effect/Option";

type ExpressionWrapper =
  | ESTree.ChainExpression
  | ESTree.ParenthesizedExpression
  | ESTree.TSNonNullExpression
  | ESTree.TSAsExpression
  | ESTree.TSTypeAssertion;

type AstNode = ESTree.Node;

export const isAstNode = (node: unknown): node is AstNode =>
  typeof node === "object" && node !== null && "type" in node && typeof node.type === "string";

const asAstNode = (node: unknown): Option.Option<AstNode> =>
  isAstNode(node) ? Option.some(node) : Option.none();

const isExpressionWrapper = (node: AstNode): node is ExpressionWrapper =>
  node.type === "ChainExpression" ||
  node.type === "ParenthesizedExpression" ||
  node.type === "TSNonNullExpression" ||
  node.type === "TSAsExpression" ||
  node.type === "TSTypeAssertion";

export function unwrapExpression(node: unknown): Option.Option<AstNode> {
  let current = asAstNode(node);

  while (Option.isSome(current) && isExpressionWrapper(current.value)) {
    current = asAstNode(current.value.expression);
  }

  return current;
}

export function getPropertyName(node: unknown): Option.Option<string> {
  return Option.flatMap(asAstNode(node), (expression) => {
    if (expression.type === "Identifier" && typeof expression.name === "string") {
      return Option.some(expression.name);
    }
    if (expression.type === "PrivateIdentifier" && typeof expression.name === "string") {
      return Option.some(expression.name);
    }
    if (expression.type === "Literal" && typeof expression.value === "string") {
      return Option.some(expression.value);
    }
    return Option.none();
  });
}

export function isIdentifier(node: Option.Option<AstNode>, name?: string): boolean {
  if (Option.isNone(node)) return false;
  const expression = node.value;
  return (
    expression.type === "Identifier" &&
    typeof expression.name === "string" &&
    (name === undefined || expression.name === name)
  );
}

export function countFileLines(lines: ReadonlyArray<string>): number {
  return lines.at(-1) === "" ? lines.length - 1 : lines.length;
}

export function readMaxLines(options: ReadonlyArray<unknown>, defaultMax: number): number {
  const [first] = options;
  return typeof first === "object" &&
    first !== null &&
    "max" in first &&
    typeof first.max === "number" &&
    Number.isInteger(first.max) &&
    first.max > 0
    ? first.max
    : defaultMax;
}

export const maxLinesSchema = (defaultMax: number) => [
  {
    type: "object",
    properties: {
      max: { type: "integer", minimum: 1, default: defaultMax },
    },
    additionalProperties: false,
  },
];

export function findVariable(innermost: Scope, name: string): Option.Option<Variable> {
  for (let scope: Scope | null = innermost; scope !== null; scope = scope.upper) {
    const variable = scope.set.get(name);
    if (variable !== undefined) return Option.some(variable);
  }
  return Option.none();
}

export function importedName(specifier: ESTree.ImportSpecifier): string {
  return specifier.imported.type === "Identifier"
    ? specifier.imported.name
    : specifier.imported.value;
}
