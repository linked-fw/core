/**
 * A validator for the JSON Schema keywords `dsl-json.schema.json` uses. An unknown keyword throws,
 * so the schema cannot state something that is not checked.
 */
type Schema = boolean | Record<string, any>;

const typeOf = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

const isObject = (value: unknown): value is Record<string, unknown> => typeOf(value) === 'object';

const hasType = (value: unknown, type: string): boolean =>
  type === 'integer' ? Number.isInteger(value) : typeOf(value) === type;

const ANNOTATIONS = new Set(['$schema', '$id', '$defs', 'title', 'description']);

type Check = (rule: any, value: any, at: string, schema: Record<string, any>, root: Record<string, any>) => string[];

const each = (values: unknown[], schema: Schema, at: string, root: Record<string, any>, from = 0): string[] =>
  values.slice(from).flatMap((value, i) => schemaErrors(schema, value, `${at}[${from + i}]`, root));

const CHECKS: Record<string, Check> = {
  $ref: (ref: string, value, at, _schema, root) => {
    const target = root.$defs[ref.replace('#/$defs/', '')];
    if (target === undefined) throw new Error(`The schema has no ${ref}.`);
    return schemaErrors(target, value, at, root);
  },
  const: (expected, value, at) => (value === expected ? [] : [`${at} must be ${JSON.stringify(expected)}`]),
  enum: (allowed: unknown[], value, at) => (allowed.includes(value) ? [] : [`${at} must be one of ${JSON.stringify(allowed)}`]),
  type: (type: string | string[], value, at) =>
    [type].flat().some((t) => hasType(value, t)) ? [] : [`${at} must be ${[type].flat().join(' or ')}`],
  pattern: (pattern: string, value, at) =>
    typeof value !== 'string' || new RegExp(pattern).test(value) ? [] : [`${at} must match ${pattern}`],
  minLength: (min: number, value, at) => (typeof value !== 'string' || value.length >= min ? [] : [`${at} is too short`]),
  minimum: (min: number, value, at) => (typeof value !== 'number' || value >= min ? [] : [`${at} must be at least ${min}`]),
  minItems: (min: number, value, at) => (!Array.isArray(value) || value.length >= min ? [] : [`${at} has too few items`]),
  maxItems: (max: number, value, at) => (!Array.isArray(value) || value.length <= max ? [] : [`${at} has too many items`]),
  minProperties: (min: number, value, at) =>
    !isObject(value) || Object.keys(value).length >= min ? [] : [`${at} has too few keys`],
  maxProperties: (max: number, value, at) =>
    !isObject(value) || Object.keys(value).length <= max ? [] : [`${at} has too many keys`],
  required: (names: string[], value, at) =>
    isObject(value) ? names.filter((name) => !(name in value)).map((name) => `${at} lacks ${name}`) : [],
  prefixItems: (schemas: Schema[], value, at, _schema, root) =>
    Array.isArray(value) ? schemas.flatMap((s, i) => (i < value.length ? schemaErrors(s, value[i], `${at}[${i}]`, root) : [])) : [],
  items: (items: Schema, value, at, schema, root) =>
    Array.isArray(value) ? each(value, items, at, root, schema.prefixItems?.length ?? 0) : [],
  properties: (properties: Record<string, Schema>, value, at, _schema, root) =>
    isObject(value)
      ? Object.keys(value).flatMap((key) =>
          Object.hasOwn(properties, key) ? schemaErrors(properties[key], value[key], `${at}.${key}`, root) : [],
        )
      : [],
  patternProperties: (patterns: Record<string, Schema>, value, at, _schema, root) =>
    isObject(value)
      ? Object.entries(patterns).flatMap(([pattern, s]) =>
          Object.keys(value)
            .filter((key) => new RegExp(pattern).test(key))
            .flatMap((key) => schemaErrors(s, value[key], `${at}.${key}`, root)),
        )
      : [],
  additionalProperties: (rest: Schema, value, at, schema, root) => {
    if (!isObject(value)) return [];
    const patterns = Object.keys(schema.patternProperties ?? {}).map((pattern) => new RegExp(pattern));
    return Object.keys(value)
      .filter((key) => !Object.hasOwn(schema.properties ?? {}, key) && !patterns.some((pattern) => pattern.test(key)))
      .flatMap((key) => schemaErrors(rest, value[key], `${at}.${key}`, root));
  },
  allOf: (parts: Schema[], value, at, _schema, root) => parts.flatMap((part) => schemaErrors(part, value, at, root)),
  anyOf: (options: Schema[], value, at, _schema, root) => {
    const failures = options.map((option) => schemaErrors(option, value, at, root));
    return failures.some((errors) => errors.length === 0) ? [] : [`${at} matches no form: ${failures.map((f) => f[0]).join(' | ')}`];
  },
  not: (schema: Schema, value, at, _schema, root) =>
    schemaErrors(schema, value, at, root).length > 0 ? [] : [`${at} has a form it must not have`],
};

/** What is wrong with `value`, by the first keyword that says so; an empty list when it conforms. */
export function schemaErrors(schema: Schema, value: unknown, at = '$', root = schema as Record<string, any>): string[] {
  if (typeof schema === 'boolean') return schema ? [] : [`${at} is not allowed`];
  const rules = Object.entries(schema).filter(([keyword]) => !ANNOTATIONS.has(keyword));
  for (const [keyword] of rules) {
    if (!CHECKS[keyword]) throw new Error(`The validator does not know the schema keyword "${keyword}".`);
  }
  // The first keyword that fails ends it. An expression has an alternative for each group of heads: without
  // this, those of another head would check its arguments too, again at every level.
  for (const [keyword, rule] of rules) {
    const errors = CHECKS[keyword](rule, value, at, schema, root);
    if (errors.length > 0) return errors;
  }
  return [];
}
