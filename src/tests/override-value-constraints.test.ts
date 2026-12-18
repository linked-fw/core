/*
 * An override inherits every value constraint it does not restate, and a restated one may only
 * tighten: a widening throws at registration for a decorated shape and warns for a data-only one.
 * Validation sees the inherited constraints.
 */
import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, type LiteralPropertyShapeConfig} from '../shapes/SHACL';
import {getPropertyShape, getUniquePropertyShapes, type NodeShapeData} from '../shapes/nodeShapeData';
import {registerRuntimeShape} from '../shapes/registerRuntimeShape';
import {getNodeShape} from '../utils/ShapeClass';
import {validate} from '../shapes/validation';
import {shacl} from '../ontologies/shacl';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import {declaredPropertyShape} from '../shapes/nodeShapeData';
import {toWire} from '../shapes/nodeShapeWire';
import {ShapeCatalog} from '../utils/ShapeCatalog';

const {linkedShape} = linkedPackage('override-value-constraints-test');
const ex = (term: string) => ({id: `http://example.org/override/${term}`});

let warn: jest.SpiedFunction<typeof console.warn>;
const warnings = () => warn.mock.calls.map((c) => String(c[0]));
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

@linkedShape
class VPerson extends Shape {
  static targetClass = ex('VPerson');
  @literalProperty({path: ex('email'), maxCount: 1, pattern: /^[^@\s]+@[^@\s]+$/i, minLength: 3, maxLength: 80})
  get email(): string {
    return '';
  }
  @literalProperty({path: ex('age'), maxCount: 1, minInclusive: 0, maxInclusive: 150, minExclusive: -1, maxExclusive: 151})
  get age(): number {
    return 0;
  }
  @literalProperty({path: ex('status'), in: ['ACTIVE', 'PENDING', 'CLOSED']})
  get status(): string {
    return '';
  }
  @literalProperty({path: ex('title'), languageIn: ['en', 'nl', 'de'], uniqueLang: true})
  get title(): string {
    return '';
  }
  @literalProperty({path: ex('kind'), hasValue: 'person'})
  get kind(): string {
    return '';
  }
  @literalProperty({
    path: ex('start'),
    maxCount: 1,
    equals: ex('begin'),
    disjoint: ex('end'),
    lessThan: ex('end'),
    lessThanOrEquals: ex('stop'),
  })
  get start(): number {
    return 0;
  }
}

/** A `VPerson` sub-shape `name` overriding `label` with `config`, declared as a decorator would. */
const override = (name: string, label: keyof VPerson, config: Partial<LiteralPropertyShapeConfig>) => {
  const cls = {[name]: class extends VPerson {}}[name] as typeof VPerson;
  cls.targetClass = ex(name);
  const descriptor = Object.getOwnPropertyDescriptor(VPerson.prototype, label)!;
  Object.defineProperty(cls.prototype, label, descriptor);
  literalProperty({path: ex(label), ...config} as LiteralPropertyShapeConfig)(cls.prototype, label, descriptor);
  return cls;
};

describe('decorated overrides', () => {
  test('inherit every value constraint they do not restate', () => {
    @linkedShape
    class VEmployee extends VPerson {
      static targetClass = ex('VEmployee');
      @literalProperty({path: ex('email'), required: true})
      get email(): string {
        return '';
      }
      @literalProperty({path: ex('age'), minCount: 1})
      get age(): number {
        return 0;
      }
      @literalProperty({path: ex('status'), minCount: 1})
      get status(): string {
        return '';
      }
      @literalProperty({path: ex('title'), minCount: 1})
      get title(): string {
        return '';
      }
      @literalProperty({path: ex('kind'), minCount: 1})
      get kind(): string {
        return '';
      }
      @literalProperty({path: ex('start'), minCount: 1})
      get start(): number {
        return 0;
      }
    }
    expect(warnings()).toEqual([]);
    const email = getPropertyShape(VEmployee.shape, 'email')!;
    expect(email.minCount).toBe(1);
    expect(email.pattern?.source).toBe('^[^@\\s]+@[^@\\s]+$');
    expect(email.flags).toBe('i');
    expect([email.minLength, email.maxLength]).toEqual([3, 80]);
    const age = getPropertyShape(VEmployee.shape, 'age')!;
    expect([age.minInclusive, age.maxInclusive, age.minExclusive, age.maxExclusive]).toEqual([0, 150, -1, 151]);
    expect(getPropertyShape(VEmployee.shape, 'status')!.in).toEqual(['ACTIVE', 'PENDING', 'CLOSED']);
    const title = getPropertyShape(VEmployee.shape, 'title')!;
    expect(title.languageIn).toEqual(['en', 'nl', 'de']);
    expect(title.uniqueLang).toBe(true);
    expect(getPropertyShape(VEmployee.shape, 'kind')!.hasValueConstraint).toBe('person');
    const start = getPropertyShape(VEmployee.shape, 'start')!;
    expect(start.equalsConstraint).toEqual(ex('begin'));
    expect(start.disjoint).toEqual(ex('end'));
    expect(start.lessThan).toEqual(ex('end'));
    expect(start.lessThanOrEquals).toEqual(ex('stop'));

    // The form readers see the override with the inherited constraints.
    const unique = getUniquePropertyShapes(VEmployee.shape).find((ps) => ps.label === 'email')!;
    expect(unique.pattern?.source).toBe('^[^@\\s]+@[^@\\s]+$');
    expect(unique.minCount).toBe(1);
  });

  test('an inherited pattern is validated', () => {
    @linkedShape
    class VWorker extends VPerson {
      static targetClass = ex('VWorker');
      @literalProperty({path: ex('email'), required: true})
      get email(): string {
        return '';
      }
    }
    const bad = validate(VWorker, {email: 'not-an-email'});
    expect(bad.conforms).toBe(false);
    expect(bad.results.map((r) => r.sourceConstraintComponent.id)).toEqual([
      shacl.PatternConstraintComponent.id,
    ]);
    // The inherited `i` flag still applies.
    expect(validate(VWorker, {email: 'A@EXAMPLE.ORG'}).conforms).toBe(true);
    const missing = validate(VWorker, {});
    expect(missing.results.map((r) => r.sourceConstraintComponent.id)).toEqual([
      shacl.MinCountConstraintComponent.id,
    ]);
  });

  test.each<[string, keyof VPerson, Partial<LiteralPropertyShapeConfig>]>([
    ['pattern (same source and flags)', 'email', {pattern: /^[^@\s]+@[^@\s]+$/i}],
    ['minLength raised', 'email', {minLength: 5}],
    ['maxLength lowered', 'email', {maxLength: 40}],
    ['minInclusive raised', 'age', {minInclusive: 18}],
    ['maxInclusive lowered', 'age', {maxInclusive: 70}],
    ['minExclusive raised', 'age', {minExclusive: 17}],
    ['maxExclusive lowered', 'age', {maxExclusive: 71}],
    ['in a subset', 'status', {in: ['ACTIVE']}],
    ['languageIn a subset', 'title', {languageIn: ['EN']}],
    ['uniqueLang kept on', 'title', {uniqueLang: true}],
    ['hasValue the same', 'kind', {hasValue: 'person'}],
    ['equals the same', 'start', {equals: ex('begin')}],
    ['disjoint the same', 'start', {disjoint: ex('end')}],
    ['lessThan the same', 'start', {lessThan: ex('end')}],
    ['lessThanOrEquals the same', 'start', {lessThanOrEquals: ex('stop')}],
  ])('tightening passes: %s', (_name, label, config) => {
    expect(() => linkedShape(override(`VOk${label}${Object.keys(config)[0]}`, label, config))).not.toThrow();
    expect(warnings()).toEqual([]);
  });

  test('uniqueLang may go from false to true', () => {
    @linkedShape
    class VLoose extends Shape {
      static targetClass = ex('VLoose');
      @literalProperty({path: ex('note'), uniqueLang: false})
      get note(): string {
        return '';
      }
    }
    @linkedShape
    class VStrict extends VLoose {
      static targetClass = ex('VStrict');
      @literalProperty({path: ex('note'), uniqueLang: true})
      get note(): string {
        return '';
      }
    }
    expect(getPropertyShape(VStrict.shape, 'note')!.uniqueLang).toBe(true);
  });

  test.each<[string, keyof VPerson, Partial<LiteralPropertyShapeConfig>, RegExp]>([
    ['pattern changed', 'email', {pattern: /^.+$/}, /pattern cannot change/],
    ['pattern flags dropped', 'email', {pattern: /^[^@\s]+@[^@\s]+$/}, /pattern cannot change/],
    ['minLength lowered', 'email', {minLength: 1}, /minLength cannot be lowered \(3 -> 1\)/],
    ['maxLength increased', 'email', {maxLength: 200}, /maxLength cannot be increased \(80 -> 200\)/],
    ['minInclusive lowered', 'age', {minInclusive: -5}, /minInclusive cannot be lowered/],
    ['maxInclusive raised', 'age', {maxInclusive: 200}, /maxInclusive cannot be raised/],
    ['minExclusive lowered', 'age', {minExclusive: -10}, /minExclusive cannot be lowered/],
    ['maxExclusive raised', 'age', {maxExclusive: 300}, /maxExclusive cannot be raised/],
    ['in a new value', 'status', {in: ['ACTIVE', 'ARCHIVED']}, /in may only keep inherited values \("ARCHIVED" added\)/],
    ['languageIn a new tag', 'title', {languageIn: ['en', 'fr']}, /languageIn may only keep inherited tags \(fr added\)/],
    ['uniqueLang switched off', 'title', {uniqueLang: false}, /uniqueLang cannot be switched off/],
    ['hasValue changed', 'kind', {hasValue: 'robot'}, /hasValue cannot change/],
    ['equals changed', 'start', {equals: ex('other')}, /equals cannot change/],
    ['disjoint changed', 'start', {disjoint: ex('other')}, /disjoint cannot change/],
    ['lessThan changed', 'start', {lessThan: ex('other')}, /lessThan cannot change/],
    ['lessThanOrEquals changed', 'start', {lessThanOrEquals: ex('other')}, /lessThanOrEquals cannot change/],
  ])('a widening throws: %s', (_name, label, config, message) => {
    const name = `VBad${label}${_name.replace(/\W/g, '')}`;
    expect(() => linkedShape(override(name, label, config))).toThrow(
      new RegExp(`Invalid override for ${name}\\.${label}: ${message.source}`),
    );
  });
});

describe('an override is stored as declared', () => {
  @linkedShape
  class VRequired extends VPerson {
    static targetClass = ex('VRequired');
    @literalProperty({path: ex('email'), required: true})
    get email(): string {
      return '';
    }
  }

  /** The override's own property shape block in the shape's Turtle. */
  const emailBlock = (ttl: string) => ttl.split('\n\n').find((b) => b.includes('VRequired.email>\n'))!;

  test("an override restating only `required` writes only sh:minCount 1, its path and label", () => {
    expect(emailBlock(shapesToTurtle([VRequired]))).toBe(
      `<${VRequired.shape.id}.email>\n` +
        `  a sh:PropertyShape ;\n` +
        `  rdfs:label "email" ;\n` +
        `  sh:minCount "1"^^xsd:integer ;\n` +
        `  sh:path <http://example.org/override/email> .\n`,
    );
  });

  test("validation still enforces the parent's pattern and maxCount", () => {
    const email = getPropertyShape(VRequired.shape, 'email')!;
    expect([...email.inheritedFields!].sort()).toEqual(
      ['flags', 'maxCount', 'maxLength', 'minLength', 'nodeKind', 'pattern'],
    );
    const ids = (value: Record<string, unknown>) =>
      validate(VRequired, value).results.map((r) => r.sourceConstraintComponent.id);
    expect(ids({email: 'not-an-email'})).toEqual([shacl.PatternConstraintComponent.id]);
    expect(ids({email: ['a@example.org', 'b@example.org']})).toEqual([shacl.MaxCountConstraintComponent.id]);
    expect(ids({})).toEqual([shacl.MinCountConstraintComponent.id]);
  });

  /** VRequired's declared data under another IRI: what a store holds for it. */
  const declaredCopy = (name: string): NodeShapeData => {
    const wire = toWire(VRequired.shape);
    return {
      ...wire,
      id: `http://example.org/override/shape/${name}`,
      label: name,
      targetClass: ex(name),
      propertyShapes: wire.propertyShapes.map((ps) => ({
        ...declaredPropertyShape(ps as unknown as Parameters<typeof declaredPropertyShape>[0]),
        id: `http://example.org/override/shape/${name}/${ps.label}`,
        pattern: undefined,
      })),
    } as unknown as NodeShapeData;
  };
  const constraints = (shape: NodeShapeData) => {
    const ps = getPropertyShape(shape, 'email')!;
    return {
      minCount: ps.minCount,
      maxCount: ps.maxCount,
      nodeKind: ps.nodeKind,
      pattern: ps.pattern?.source,
      flags: ps.flags,
      minLength: ps.minLength,
      maxLength: ps.maxLength,
      inherited: [...(ps.inheritedFields ?? [])].sort(),
    };
  };

  test('data -> register -> validate gives the decorated shape back', () => {
    const stored = declaredCopy('VRequiredStored');
    expect(constraints(stored)).toMatchObject({maxCount: undefined, pattern: undefined, inherited: []});
    registerRuntimeShape(stored);
    expect(warnings()).toEqual([]);
    const shape = getNodeShape(stored.id)!;
    expect(constraints(shape)).toEqual(constraints(VRequired.shape));
    expect(validate(shape, {email: 'not-an-email'}).results.map((r) => r.sourceConstraintComponent.id)).toEqual([
      shacl.PatternConstraintComponent.id,
    ]);
  });

  test('a wire of the registered shape registers the same, its inherited fields taken again', () => {
    const wire = toWire(VRequired.shape);
    registerRuntimeShape({...wire, id: 'http://example.org/override/shape/VRequiredWire', targetClass: ex('VRequiredWire')});
    expect(constraints(getNodeShape('http://example.org/override/shape/VRequiredWire')!)).toEqual(
      constraints(VRequired.shape),
    );
  });

  test('a catalog read from data inherits as registration does', () => {
    const catalog = ShapeCatalog.from([toWire(VPerson.shape), declaredCopy('VRequiredCatalog')]);
    const shape = catalog.nodeShapes.get('http://example.org/override/shape/VRequiredCatalog')!;
    expect(constraints(shape)).toEqual(constraints(VRequired.shape));
  });
});

describe('data-only overrides', () => {
  const prop = (shape: string, label: string, fields: Record<string, unknown>) => ({
    id: `http://example.org/override/shape/${shape}/${label}`,
    label,
    path: ex(label),
    ...fields,
  });

  test('inherit the value constraints they omit, and validate with them', () => {
    const stored = {
      id: 'http://example.org/override/shape/DataEmployee',
      label: 'DataEmployee',
      extends: {id: VPerson.shape.id},
      targetClass: ex('DataEmployee'),
      propertyShapes: [prop('DataEmployee', 'email', {minCount: 1, maxCount: 1})],
    } as unknown as NodeShapeData;
    registerRuntimeShape(stored);
    expect(warnings()).toEqual([]);
    const shape = getNodeShape(stored.id)!;
    const email = getPropertyShape(shape, 'email')!;
    expect(email.pattern?.source).toBe('^[^@\\s]+@[^@\\s]+$');
    expect([email.minLength, email.maxLength]).toEqual([3, 80]);
    const report = validate(shape, {email: 'not-an-email'});
    expect(report.results.map((r) => r.sourceConstraintComponent.id)).toEqual([
      shacl.PatternConstraintComponent.id,
    ]);
  });

  test('every widening warns, never a throw', () => {
    const shape = {
      id: 'http://example.org/override/shape/DataWide',
      label: 'DataWide',
      extends: {id: VPerson.shape.id},
      targetClass: ex('DataWide'),
      propertyShapes: [
        prop('DataWide', 'email', {maxCount: 1, pattern: /^.+$/, minLength: 1, maxLength: 200}),
        prop('DataWide', 'age', {maxCount: 1, minInclusive: -5, maxInclusive: 200, minExclusive: -10, maxExclusive: 300}),
        prop('DataWide', 'status', {in: ['ARCHIVED']}),
        prop('DataWide', 'title', {languageIn: ['fr'], uniqueLang: false}),
        prop('DataWide', 'kind', {hasValueConstraint: 'robot'}),
        prop('DataWide', 'start', {
          maxCount: 1,
          equalsConstraint: ex('x'),
          disjoint: ex('x'),
          lessThan: ex('x'),
          lessThanOrEquals: ex('x'),
        }),
      ],
    } as unknown as NodeShapeData;
    expect(() => registerRuntimeShape(shape)).not.toThrow();
    const texts = warnings().join('\n');
    for (const expected of [
      /DataWide\.email .*pattern cannot change/,
      /DataWide\.email .*minLength cannot be lowered/,
      /DataWide\.email .*maxLength cannot be increased/,
      /DataWide\.age .*minInclusive cannot be lowered/,
      /DataWide\.age .*maxInclusive cannot be raised/,
      /DataWide\.age .*minExclusive cannot be lowered/,
      /DataWide\.age .*maxExclusive cannot be raised/,
      /DataWide\.status .*in may only keep inherited values/,
      /DataWide\.title .*languageIn may only keep inherited tags/,
      /DataWide\.title .*uniqueLang cannot be switched off/,
      /DataWide\.kind .*hasValue cannot change/,
      /DataWide\.start .*equals cannot change/,
      /DataWide\.start .*disjoint cannot change/,
      /DataWide\.start .*lessThan cannot change/,
      /DataWide\.start .*lessThanOrEquals cannot change/,
    ]) {
      expect(texts).toMatch(expected);
    }
  });
});
