import { isGroup, type LabelObject } from "../types/Group";
import type { ScriptJsonValue } from "../types/DesignScript";
import type { Variable, ColumnMapping } from "../types/Variable";
import { designScriptProgramSchema } from "../types/DesignScript";
import { getEntry } from "../registry";
import { propDomainIssue, propTypeIssue, type PropSpec } from "../types/propSpec";

const MAX_STEPS = 20_000;
const MAX_VALUE_NODES = 2_048;
const MAX_VALUE_DEPTH = 16;
const MAX_STRING_LENGTH = 65_536;
const MAX_DIAGNOSTICS = 100;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const ROOT_TARGETS = new Set([
  "x",
  "y",
  "rotation",
  "positionType",
  "fieldJustify",
  "comment",
  "locked",
  "visible",
  "includeInExport",
  "name",
]);

export interface DesignScriptActiveRow {
  headers: readonly string[];
  row: readonly string[];
  mapping: Pick<ColumnMapping, "bindings">;
}

export interface DesignScriptContext {
  variables: readonly Variable[];
  active: DesignScriptActiveRow | null;
  label: object;
  pageIndex: number;
  rowIndex: number;
}

export interface DesignScriptDiagnostic {
  ownerId: string;
  ruleId: string;
  message: string;
}

export interface DesignScriptResult {
  objects: LabelObject[];
  diagnostics: DesignScriptDiagnostic[];
}

export class DesignScriptExecutionError extends Error {
  readonly diagnostics: readonly DesignScriptDiagnostic[];

  constructor(diagnostics: readonly DesignScriptDiagnostic[]) {
    super(
      diagnostics
        .map(({ ownerId, ruleId, message }) => `Object ${ownerId}, rule ${ruleId}: ${message}`)
        .join("\n"),
    );
    this.name = "DesignScriptExecutionError";
    this.diagnostics = diagnostics;
  }
}

export function throwOnDesignScriptErrors(diagnostics: readonly DesignScriptDiagnostic[]): void {
  if (diagnostics.length > 0) throw new DesignScriptExecutionError(diagnostics);
}

interface EvalContext {
  data: Record<string, unknown>;
  vars: Record<string, unknown>;
  object: LabelObject;
  owner: LabelObject;
  objects: Record<string, unknown>;
  label: object;
  rowIndex: number;
  pageIndex: number;
}

class ScriptRuleFailure extends Error {}

export function hasDesignScripts(objects: readonly LabelObject[]): boolean {
  for (const object of walk(objects)) {
    if (object.scripts !== undefined) return true;
  }
  return false;
}

/**
 * Evaluate the JSON expression script format. It has no JavaScript runtime,
 * host objects, imports, I/O, clocks, or printer capabilities. Objects are
 * copied before evaluation, and writes are restricted to explicit object data
 * paths, so the saved design is never mutated by a data row.
 */
export function applyDesignScripts(
  objects: readonly LabelObject[],
  context: DesignScriptContext,
): DesignScriptResult {
  if (!hasDesignScripts(objects)) return { objects: objects as LabelObject[], diagnostics: [] };

  const output = objects.map(cloneObject);
  const objectIndex = Object.create(null) as Record<string, unknown>;
  const owners = [...walk(output)];
  for (const object of owners) objectIndex[object.id] = object;

  const rowData = Object.create(null) as Record<string, unknown>;
  if (context.active) {
    context.active.headers.forEach((header, index) => {
      rowData[header] = context.active?.row[index] ?? "";
    });
  }
  const variableValues = Object.create(null) as Record<string, unknown>;
  for (const variable of context.variables) {
    const header = context.active?.mapping.bindings[variable.id];
    const columnIndex = header === undefined ? -1 : context.active?.headers.indexOf(header) ?? -1;
    variableValues[variable.name] =
      columnIndex >= 0 && context.active ? context.active.row[columnIndex] ?? "" : variable.defaultValue;
  }

  const diagnostics: DesignScriptDiagnostic[] = [];
  const resultObjects = () => diagnostics.length > 0 ? objects as LabelObject[] : output;
  let remainingSteps = MAX_STEPS;
  const consume = () => {
    remainingSteps -= 1;
    if (remainingSteps < 0) throw new ScriptRuleFailure("Script execution limit exceeded.");
  };

  for (const owner of owners) {
    if (owner.scripts === undefined) continue;
    const parsed = designScriptProgramSchema.safeParse(owner.scripts);
    if (!parsed.success) {
      diagnostics.push({
        ownerId: owner.id,
        ruleId: "program",
        message: "Script program is invalid.",
      });
      if (diagnostics.length >= MAX_DIAGNOSTICS) return { objects: resultObjects(), diagnostics };
      continue;
    }
    for (const rule of parsed.data.rules) {
      if (!rule.enabled) continue;
      const targets = targetsFor(owner, rule.scope);
      for (const target of targets) {
        try {
          const evalContext: EvalContext = {
            data: rowData,
            vars: variableValues,
            object: target,
            owner,
            objects: objectIndex,
            label: context.label,
            rowIndex: context.rowIndex,
            pageIndex: context.pageIndex,
          };
          if (rule.when !== undefined && !truthy(evaluate(rule.when, evalContext, consume))) continue;
          const assignments = Object.entries(rule.set).map(([path, expression]) => ({
            path,
            value: evaluate(expression, evalContext, consume),
          }));
          for (const assignment of assignments) validateAssignment(target, assignment.path, assignment.value);
          for (const assignment of assignments) setTargetPath(target, assignment.path, assignment.value);
          if (!isGroup(target) && assignments.length > 0) target.dirty = true;
        } catch (error) {
          diagnostics.push({
            ownerId: owner.id,
            ruleId: rule.id,
            message: error instanceof ScriptRuleFailure ? error.message : "Script rule failed.",
          });
          if (diagnostics.length >= MAX_DIAGNOSTICS) return { objects: resultObjects(), diagnostics };
        }
      }
    }
  }
  return { objects: resultObjects(), diagnostics };
}

function* walk(objects: readonly LabelObject[]): Iterable<LabelObject> {
  for (const object of objects) {
    yield object;
    if (isGroup(object)) yield* walk(object.children);
  }
}

function targetsFor(owner: LabelObject, scope: "self" | "children" | "descendants"): LabelObject[] {
  if (scope === "self") return [owner];
  if (!isGroup(owner)) return [];
  if (scope === "children") return owner.children;
  return [...walk(owner.children)];
}

function evaluate(
  expression: ScriptJsonValue,
  context: EvalContext,
  consume: () => void,
): unknown {
  consume();
  if (expression === null || typeof expression !== "object") return expression;
  if (Array.isArray(expression)) return expression.map((part) => evaluate(part, context, consume));
  const [operator] = Object.keys(expression);
  if (!operator) throw new ScriptRuleFailure("Empty expression.");
  const argument = expression[operator];
  if (argument === undefined) throw new ScriptRuleFailure(`Missing arguments for "${operator}".`);
  if (operator === "literal") return cloneValue(argument);
  if (operator === "var") {
    const [path, fallback] = typeof argument === "string" ? [argument, undefined] : argument as [string, ScriptJsonValue?];
    const value = readPath(context, path);
    return value === undefined && fallback !== undefined ? evaluate(fallback, context, consume) : value;
  }
  if (!Array.isArray(argument)) throw new ScriptRuleFailure(`Invalid arguments for "${operator}".`);
  if (operator === "if") {
    return truthy(evaluate(argument[0] ?? null, context, consume))
      ? evaluate(argument[1] ?? null, context, consume)
      : evaluate(argument[2] ?? null, context, consume);
  }
  if (operator === "and" || operator === "or") {
    let result: unknown = operator === "and";
    for (const item of argument) {
      result = evaluate(item, context, consume);
      if (operator === "and" ? !truthy(result) : truthy(result)) return result;
    }
    return result;
  }
  const values = argument.map((item) => evaluate(item, context, consume));
  const first = values[0];
  const second = values[1];
  switch (operator) {
    case "!": return !truthy(first);
    case "==":
    case "===": return first === second;
    case "!=":
    case "!==": return first !== second;
    case ">": return compare(first, second) > 0;
    case ">=": return compare(first, second) >= 0;
    case "<": return compare(first, second) < 0;
    case "<=": return compare(first, second) <= 0;
    case "+": return values.reduce<number>((sum, value) => sum + number(value), 0);
    case "-": return values.length === 1 ? -number(first) : number(first) - number(second);
    case "*": return values.reduce<number>((product, value) => product * number(value), 1);
    case "/": return finite(number(first) / number(second));
    case "%": return finite(number(first) % number(second));
    case "min": return Math.min(...values.map(number));
    case "max": return Math.max(...values.map(number));
    case "abs": return Math.abs(number(first));
    case "round": return Math.round(number(first));
    case "floor": return Math.floor(number(first));
    case "ceil": return Math.ceil(number(first));
    case "cat": return boundedString(values.map(string).join(""));
    case "upper": return boundedString(string(first).toUpperCase());
    case "lower": return boundedString(string(first).toLowerCase());
    case "trim": return boundedString(string(first).trim());
    case "replace": {
      const search = string(second);
      if (search === "") throw new ScriptRuleFailure("Replace search text cannot be empty.");
      return boundedString(string(first).split(search).join(string(values[2])));
    }
    case "substr": return boundedString(string(first).slice(number(second), values[2] === undefined ? undefined : number(values[2])));
    case "len": return length(first);
    case "contains":
      return typeof first === "string"
        ? string(first).includes(string(second))
        : Array.isArray(first) && first.some((value) => value === second);
    case "startsWith": return string(first).startsWith(string(second));
    case "endsWith": return string(first).endsWith(string(second));
    case "join":
      if (!Array.isArray(first)) throw new ScriptRuleFailure("Join expects an array.");
      return boundedString(first.map(string).join(string(second)));
    case "coalesce": return values.find((value) => value !== null && value !== undefined && value !== "") ?? null;
    default: throw new ScriptRuleFailure(`Unsupported operator "${operator}".`);
  }
}

function readPath(context: EvalContext, path: string): unknown {
  const roots: Record<string, unknown> = {
    data: context.data,
    vars: context.vars,
    object: context.object,
    owner: context.owner,
    objects: context.objects,
    label: context.label,
    rowIndex: context.rowIndex,
    pageIndex: context.pageIndex,
  };
  const exactData = Object.hasOwn(context.data, path) ? context.data[path] : undefined;
  if (exactData !== undefined) return exactData;
  const [root, ...parts] = path.split(".");
  if (!root || !Object.hasOwn(roots, root)) return undefined;
  let current = roots[root];
  for (const part of parts) {
    if (!part || FORBIDDEN_KEYS.has(part) || !current || typeof current !== "object") return undefined;
    if (!Object.hasOwn(current, part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function validateAssignment(target: LabelObject, path: string, value: unknown): void {
  const parts = path.split(".");
  if (value === undefined || value === null) {
    throw new ScriptRuleFailure(`${path} must have a concrete JSON value.`);
  }
  if (parts.length === 1 && ROOT_TARGETS.has(path)) {
    if (path === "x" || path === "y" || path === "rotation") {
      if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1_000_000) {
        throw new ScriptRuleFailure(`${path} must be a finite number within ±1,000,000.`);
      }
    } else if (path === "locked" || path === "visible" || path === "includeInExport") {
      if (typeof value !== "boolean") throw new ScriptRuleFailure(`${path} must be boolean.`);
    } else if (path === "positionType") {
      if (value !== "FO" && value !== "FT") throw new ScriptRuleFailure("positionType must be FO or FT.");
    } else if (path === "fieldJustify") {
      if (value !== "L" && value !== "C" && value !== "R") {
        throw new ScriptRuleFailure("fieldJustify must be L, C, or R.");
      }
    } else if (typeof value !== "string") {
      throw new ScriptRuleFailure(`${path} must be text.`);
    }
  } else if (parts[0] === "props" && parts.length >= 2) {
    if (isGroup(target)) throw new ScriptRuleFailure("Groups do not have object properties.");
    const entry = getEntry(target.type);
    const specs = entry?.propSpecs as Record<string, PropSpec> | undefined;
    const property = parts[1];
    if (!property) throw new ScriptRuleFailure(`Unsupported property "${property ?? ""}".`);
    const spec = specs && Object.hasOwn(specs, property) ? specs[property] : undefined;
    if (!spec) throw new ScriptRuleFailure(`Unsupported property "${property}".`);
    if (parts.length === 2) {
      const typeIssue = propTypeIssue(spec, value);
      if (typeIssue) throw new ScriptRuleFailure(`${path} ${typeIssue}.`);
      const domainIssue = propDomainIssue(spec, value);
      if (domainIssue) throw new ScriptRuleFailure(`${path} ${domainIssue}.`);
    } else {
      if (spec.type !== "object") {
        throw new ScriptRuleFailure(`${path} cannot be assigned through a non-object property.`);
      }
      const existing = readTargetPath(target, path);
      if (existing === undefined || !sameJsonType(existing, value)) {
        throw new ScriptRuleFailure(`${path} must update an existing value without changing its type.`);
      }
      if (typeof value === "number" && !Number.isFinite(value)) {
        throw new ScriptRuleFailure(`${path} must be finite.`);
      }
    }
  } else {
    throw new ScriptRuleFailure(`Unsupported target path "${path}".`);
  }
  assertBoundedData(value);
  const current = readTargetPath(target, path);
  if (current !== undefined && !sameJsonType(current, value)) {
    throw new ScriptRuleFailure(`${path} must keep its existing value type.`);
  }
}

function setTargetPath(target: LabelObject, path: string, value: unknown): void {
  const parts = path.split(".");
  let current: Record<string, unknown> = target as unknown as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) {
    if (FORBIDDEN_KEYS.has(part)) throw new ScriptRuleFailure("Unsafe target path.");
    const child = current[part];
    if (!child || typeof child !== "object" || Array.isArray(child)) {
      throw new ScriptRuleFailure(`Cannot write through missing path "${part}".`);
    }
    current = child as Record<string, unknown>;
  }
  const key = parts[parts.length - 1];
  if (!key || FORBIDDEN_KEYS.has(key)) throw new ScriptRuleFailure("Unsafe target path.");
  current[key] = cloneValue(value);
}

function readTargetPath(target: LabelObject, path: string): unknown {
  let current: unknown = target;
  for (const part of path.split(".")) {
    if (!part || FORBIDDEN_KEYS.has(part) || !current || typeof current !== "object") return undefined;
    if (!Object.hasOwn(current, part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function sameJsonType(left: unknown, right: unknown): boolean {
  if (left === null || right === null) return left === null && right === null;
  if (Array.isArray(left) || Array.isArray(right)) return Array.isArray(left) && Array.isArray(right);
  if (typeof left === "object" || typeof right === "object") {
    return typeof left === "object" && typeof right === "object";
  }
  return typeof left === typeof right;
}

function assertBoundedData(value: unknown): void {
  let count = 0;
  const visit = (item: unknown, depth: number) => {
    count += 1;
    if (count > MAX_VALUE_NODES || depth > MAX_VALUE_DEPTH) {
      throw new ScriptRuleFailure("Script value size limit exceeded.");
    }
    if (typeof item === "string" && item.length > MAX_STRING_LENGTH) {
      throw new ScriptRuleFailure("Script string size limit exceeded.");
    }
    if (typeof item === "number" && (!Number.isFinite(item) || Math.abs(item) > 1_000_000)) {
      throw new ScriptRuleFailure("Script numbers must be finite and within ±1,000,000.");
    }
    if (Array.isArray(item)) item.forEach((part) => visit(part, depth + 1));
    else if (item && typeof item === "object") {
      for (const [key, part] of Object.entries(item)) {
        if (FORBIDDEN_KEYS.has(key)) throw new ScriptRuleFailure("Unsafe script data key.");
        visit(part, depth + 1);
      }
    }
  };
  visit(value, 0);
}

function cloneObject(object: LabelObject): LabelObject {
  if (isGroup(object)) {
    return { ...object, scripts: cloneValue(object.scripts), children: object.children.map(cloneObject) };
  }
  return { ...object, scripts: cloneValue(object.scripts), props: cloneValue(object.props) } as LabelObject;
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneValue(item)) as T;
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, child] of Object.entries(value)) {
      if (!FORBIDDEN_KEYS.has(key)) result[key] = cloneValue(child);
    }
    return result as T;
  }
  return value;
}

function truthy(value: unknown): boolean {
  return !(value === false || value === null || value === undefined || value === 0 || value === "");
}

function number(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1_000_000) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const source = boundedString(value);
    const parsed = Number(source);
    if (Number.isFinite(parsed) && Math.abs(parsed) <= 1_000_000) return parsed;
  }
  throw new ScriptRuleFailure("Numeric operator needs a finite number within ±1,000,000.");
}

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new ScriptRuleFailure("Numeric result is not finite.");
  return value;
}

function string(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return boundedString(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  throw new ScriptRuleFailure("String operators only accept text, numbers, or booleans.");
}

function boundedString(value: string): string {
  if (value.length > MAX_STRING_LENGTH) throw new ScriptRuleFailure("Script string size limit exceeded.");
  return value;
}

function length(value: unknown): number {
  if (typeof value === "string") return boundedString(value).length;
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === "object") return Object.keys(value).length;
  return 0;
}

function compare(left: unknown, right: unknown): number {
  if (typeof left === "number" && typeof right === "number") return left - right;
  const leftString = string(left);
  const rightString = string(right);
  return leftString < rightString ? -1 : leftString > rightString ? 1 : 0;
}
