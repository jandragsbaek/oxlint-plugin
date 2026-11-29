import { defineRule, type Definition, type ESTree } from "@oxlint/plugins";
import * as Option from "effect/Option";

import { findVariable, getPropertyName, importedName } from "../utils.ts";

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;
type GenAccess = "bare-gen" | "member-gen";

const MESSAGE =
  'Use Effect.fn("Service.operation") for reusable Effect functions. ' +
  "Reserve Effect.fnUntraced for documented hot paths or an existing span; " +
  "keep Effect.gen for inline programs.";

const HANDLER_OBJECT_COMBINATORS = new Set([
  "catchTags",
  "match",
  "matchEffect",
  "matchCauseEffect",
]);

const isEffectGenImport = (def: Definition, access: GenAccess): boolean => {
  if (def.type !== "ImportBinding" || def.parent?.type !== "ImportDeclaration") return false;
  const source = def.parent.source.value;
  if (source === "effect") {
    return def.node.type === "ImportSpecifier" && importedName(def.node) === "Effect";
  }
  if (source !== "effect/Effect") return false;
  if (access === "member-gen") return def.node.type === "ImportNamespaceSpecifier";
  return def.node.type === "ImportSpecifier" && importedName(def.node) === "gen";
};

const outermostCallee = (call: ESTree.CallExpression): ESTree.Expression | ESTree.Super => {
  let callee = call.callee;
  while (callee.type === "CallExpression") callee = callee.callee;
  return callee;
};

const isHandlerObjectProperty = (property: Extract<ESTree.Node, { type: "Property" }>): boolean => {
  const call = property.parent.parent;
  if (call?.type !== "CallExpression") return false;
  const callee = outermostCallee(call);
  if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return false;
  if (HANDLER_OBJECT_COMBINATORS.has(callee.property.name)) return true;
  const key = Option.getOrUndefined(getPropertyName(property.key));
  return callee.property.name === "Reference" && key === "defaultValue";
};

const isReusableFunctionPosition = (node: FunctionNode): boolean => {
  if (node.type === "FunctionDeclaration") return true;
  const parent = node.parent;
  if (parent.type === "MethodDefinition") return parent.kind === "method";
  if (parent.type === "Property") return parent.kind === "init" && !isHandlerObjectProperty(parent);
  return parent.type === "VariableDeclarator" || parent.type === "PropertyDefinition";
};

const returnedExpression = (body: NonNullable<FunctionNode["body"]>): ESTree.Expression | null => {
  if (body.type !== "BlockStatement") return body;
  if (body.body.length !== 1) return null;
  const statement = body.body[0];
  return statement?.type === "ReturnStatement" ? statement.argument : null;
};

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Use Effect.fn for reusable generator-based Effect functions.",
    },
  },
  create(context) {
    const isEffectImport = (identifier: ESTree.IdentifierReference, access: GenAccess) =>
      Option.match(findVariable(context.sourceCode.getScope(identifier), identifier.name), {
        onNone: () => false,
        onSome: (variable) => variable.defs.some((def) => isEffectGenImport(def, access)),
      });

    const isGeneratorCall = (expression: ESTree.Expression): boolean => {
      if (expression.type !== "CallExpression") return false;
      const callee = expression.callee;
      if (callee.type === "Identifier") return isEffectImport(callee, "bare-gen");
      if (callee.type !== "MemberExpression" || callee.computed) return false;
      if (callee.property.type !== "Identifier") return false;
      if (callee.property.name === "pipe") return isGeneratorCall(callee.object);
      return (
        callee.property.name === "gen" &&
        callee.object.type === "Identifier" &&
        isEffectImport(callee.object, "member-gen")
      );
    };

    const check = (node: FunctionNode) => {
      if (node.async || node.generator) return;
      if (!isReusableFunctionPosition(node) || node.body === null) return;
      const expression = returnedExpression(node.body);
      if (expression === null || !isGeneratorCall(expression)) return;
      context.report({ node, message: MESSAGE });
    };

    return {
      ArrowFunctionExpression: check,
      FunctionExpression: check,
      FunctionDeclaration: check,
    };
  },
});
