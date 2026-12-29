import { z } from "zod";

export type ScriptJsonValue =
  | null
  | boolean
  | number
  | string
  | ScriptJsonValue[]
  | { [key: string]: ScriptJsonValue };

export const SCRIPT_SCOPE_VALUES = ["self", "children", "descendants"] as const;

const jsonValueSchema: z.ZodType<ScriptJsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number().finite(),
    z.string().max(65_536),
    z.array(jsonValueSchema).max(2_048),
    z.record(z.string(), jsonValueSchema),
  ]),
);

const safePathPart = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const forbiddenPathParts = new Set(["__proto__", "prototype", "constructor"]);
const safeTargetPath = (path: string): boolean => {
  if (
    path === "x" ||
    path === "y" ||
    path === "rotation" ||
    path === "positionType" ||
    path === "fieldJustify" ||
    path === "comment" ||
    path === "locked" ||
    path === "visible" ||
    path === "includeInExport" ||
    path === "name"
  ) {
    return true;
  }
  if (!path.startsWith("props.")) return false;
  const parts = path.slice("props.".length).split(".");
  return parts.length > 0 && parts.every(
    (part) => safePathPart.test(part) && !forbiddenPathParts.has(part),
  );
};

const expressionOperators = new Set([
  "var",
  "literal",
  "if",
  "and",
  "or",
  "!",
  "==",
  "===",
  "!=",
  "!==",
  ">",
  ">=",
  "<",
  "<=",
  "+",
  "-",
  "*",
  "/",
  "%",
  "min",
  "max",
  "abs",
  "round",
  "floor",
  "ceil",
  "cat",
  "upper",
  "lower",
  "trim",
  "replace",
  "substr",
  "len",
  "contains",
  "startsWith",
  "endsWith",
  "join",
  "coalesce",
]);

function expressionIssue(value: ScriptJsonValue, depth = 0, count = { value: 0 }): string | null {
  count.value += 1;
  if (count.value > 256) return "An expression may contain at most 256 nodes.";
  if (depth > 16) return "An expression may be at most 16 levels deep.";
  if (value === null || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const child of value) {
      const issue = expressionIssue(child, depth + 1, count);
      if (issue) return issue;
    }
    return null;
  }
  const keys = Object.keys(value);
  if (keys.length !== 1) return 'Expression objects must contain one operator; use {"literal": ...} for data.';
  const operator = keys[0];
  if (!operator || !expressionOperators.has(operator)) return `Unsupported expression operator: ${operator ?? ""}.`;
  const argument = value[operator];
  if (argument === undefined) return `The "${operator}" operator is missing its arguments.`;
  if (operator === "literal") return staticValueIssue(argument);
  if (operator === "var") {
    if (typeof argument === "string") return null;
    if (Array.isArray(argument) && argument.length >= 1 && argument.length <= 2 && typeof argument[0] === "string") {
      return argument.length === 2 ? expressionIssue(argument[1] ?? null, depth + 1, count) : null;
    }
    return 'The "var" operator expects a path or [path, fallback].';
  }
  if (!Array.isArray(argument)) return `The "${operator}" operator expects an argument array.`;
  const [min, max] = operatorArity[operator] ?? [1, 16];
  if (argument.length < min || argument.length > max) return `The "${operator}" operator expects ${min}–${max} arguments.`;
  for (const child of argument) {
    const issue = expressionIssue(child, depth + 1, count);
    if (issue) return issue;
  }
  return null;
}

function staticValueIssue(value: ScriptJsonValue, depth = 0, count = { value: 0 }): string | null {
  count.value += 1;
  if (count.value > 2_048) return "A literal may contain at most 2,048 nodes.";
  if (depth > 16) return "A literal may be at most 16 levels deep.";
  if (value === null || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const child of value) {
      const issue = staticValueIssue(child, depth + 1, count);
      if (issue) return issue;
    }
    return null;
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      return `Unsafe literal key: ${key}.`;
    }
    const issue = staticValueIssue(child, depth + 1, count);
    if (issue) return issue;
  }
  return null;
}

const operatorArity: Record<string, readonly [number, number]> = {
  if: [3, 3],
  and: [1, 16],
  or: [1, 16],
  "!": [1, 1],
  "==": [2, 2],
  "===": [2, 2],
  "!=": [2, 2],
  "!==": [2, 2],
  ">": [2, 2],
  ">=": [2, 2],
  "<": [2, 2],
  "<=": [2, 2],
  "+": [2, 16],
  "-": [1, 2],
  "*": [2, 16],
  "/": [2, 2],
  "%": [2, 2],
  min: [1, 16],
  max: [1, 16],
  abs: [1, 1],
  round: [1, 1],
  floor: [1, 1],
  ceil: [1, 1],
  cat: [1, 16],
  upper: [1, 1],
  lower: [1, 1],
  trim: [1, 1],
  replace: [3, 3],
  substr: [2, 3],
  len: [1, 1],
  contains: [2, 2],
  startsWith: [2, 2],
  endsWith: [2, 2],
  join: [2, 2],
  coalesce: [1, 16],
};

function rawScriptInputIssue(value: unknown): string | null {
  let nodes = 0;
  const seen = new WeakSet<object>();
  const visit = (item: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > 8_192) return "A script program may contain at most 8,192 JSON nodes.";
    if (depth > 32) return "A script program may be at most 32 levels deep.";
    if (typeof item === "string" && item.length > 65_536) return "Script strings may contain at most 65,536 characters.";
    if (typeof item === "number" && !Number.isFinite(item)) return "Script numbers must be finite.";
    if (item === null || typeof item !== "object") return null;
    if (seen.has(item)) return "Script programs must contain plain, acyclic JSON data.";
    seen.add(item);
    if (Array.isArray(item)) {
      for (const child of item) {
        const issue = visit(child, depth + 1);
        if (issue) return issue;
      }
    } else {
      for (const [key, child] of Object.entries(item)) {
        if (forbiddenPathParts.has(key)) return `Unsafe script key: ${key}.`;
        const issue = visit(child, depth + 1);
        if (issue) return issue;
      }
    }
    seen.delete(item);
    return null;
  };
  return visit(value, 0);
}

export const designScriptRuleSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().max(120).optional(),
  enabled: z.boolean().default(true),
  scope: z.enum(SCRIPT_SCOPE_VALUES).default("self"),
  when: jsonValueSchema.optional(),
  set: z.record(z.string(), jsonValueSchema),
}).strict().superRefine((rule, ctx) => {
  const paths = Object.keys(rule.set);
  if (paths.length === 0 || paths.length > 64) {
    ctx.addIssue({ code: "custom", path: ["set"], message: "A rule must assign between 1 and 64 properties." });
  }
  for (const path of Object.keys(rule.set)) {
    if (!safeTargetPath(path)) {
      ctx.addIssue({
        code: "custom",
        path: ["set", path],
        message: `Unsafe or unsupported target path: ${path}.`,
      });
    }
  }
  if (rule.when !== undefined) {
    const issue = expressionIssue(rule.when);
    if (issue) ctx.addIssue({ code: "custom", path: ["when"], message: issue });
  }
  for (const [path, expression] of Object.entries(rule.set)) {
    const issue = expressionIssue(expression as ScriptJsonValue);
    if (issue) ctx.addIssue({ code: "custom", path: ["set", path], message: issue });
  }
});

const designScriptProgramSchemaBase = z.object({
  version: z.literal(1),
  rules: z.array(designScriptRuleSchema).max(32),
}).strict();

export const designScriptProgramSchema = z.preprocess((input, ctx) => {
  const issue = rawScriptInputIssue(input);
  if (issue) {
    ctx.addIssue({ code: "custom", message: issue });
    return z.NEVER;
  }
  return input;
}, designScriptProgramSchemaBase);

export type DesignScriptRule = z.infer<typeof designScriptRuleSchema>;
export type DesignScriptProgram = z.infer<typeof designScriptProgramSchema>;

export const emptyDesignScriptProgram: DesignScriptProgram = {
  version: 1,
  rules: [],
};

export const designScriptEditorExample = JSON.stringify({
  version: 1,
  rules: [
    {
      id: "discount-label",
      name: "Discount item",
      enabled: true,
      scope: "self",
      when: { "===": [{ var: "data.type" }, "discount"] },
      set: {
        "props.content": { cat: [{ var: "object.props.content" }, " SALE"] },
        "props.fontHeight": { if: [{ ">": [{ var: "data.quantity" }, 10] }, 20, 14] },
        visible: true,
      },
    },
  ],
}, null, 2);
