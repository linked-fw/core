import {beforeAll, describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Prefix, UnknownPrefixError} from '../utils/Prefix';
import {Shape} from '../shapes/Shape';
import {disallowProperty, literalProperty, objectProperty} from '../shapes/SHACL';
import {getPropertyShape} from '../shapes/nodeShapeData';
import {buildNodeShapeData, shapeSyncHash} from '../shapes/syncShapes';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import '../shapes/index';

/**
 * What a shape declares reaches the stored shape: prefixed names in paths, pattern flags,
 * `@disallowProperty`, `languageIn` and `uniqueLang` (backlog 121, findings 14, 23, 25, 43).
 */
const {linkedShape} = linkedPackage('shape-sync-constraints');
const X = 'https://example.org/ssc#';
const iri = (name: string) => ({id: `${X}${name}`});

@linkedShape
class Photo extends Shape {
  static targetClass = iri('Photo');
}

@linkedShape
class Base extends Shape {
  static targetClass = iri('Base');

  @literalProperty({path: 'ssc:name', maxCount: 1})
  get name(): string { return ''; }

  @objectProperty({path: 'ssc:next*/^ssc:parent'})
  get chain(): Base[] { return []; }

  @objectProperty({path: 'ssc:photo', shape: Photo, contains: true})
  get photos(): Photo[] { return []; }

  @literalProperty({path: iri('code'), pattern: new RegExp('^a.$', 'gis')})
  get code(): string[] { return []; }

  @literalProperty({path: iri('plain'), pattern: /^a$/g})
  get plain(): string[] { return []; }

  @literalProperty({path: iri('title'), languageIn: ['en', 'nl'], uniqueLang: true})
  get title(): string[] { return []; }

  @literalProperty({path: iri('stated'), maxCount: 3})
  get stated(): string[] { return []; }

  @literalProperty({path: iri('unlimited')})
  get unlimited(): string[] { return []; }

  @literalProperty({path: iri('listed'), list: true})
  get listed(): string[] { return []; }

  @objectProperty({path: iri('related'), shape: Photo})
  get related(): Photo[] { return []; }
}

@linkedShape
class Sealed extends Base {
  static targetClass = iri('Sealed');

  @disallowProperty
  get stated(): string[] { return []; }

  @disallowProperty
  get unlimited(): string[] { return []; }

  @disallowProperty
  get listed(): string[] { return []; }

  @disallowProperty
  get related(): Photo[] { return []; }
}

@linkedShape
class Unloaded extends Shape {
  static targetClass = iri('Unloaded');

  @literalProperty({path: 'ssc-unknown:name'})
  get name(): string[] { return []; }
}

const property = (shape: typeof Shape, label: string) =>
  ((buildNodeShapeData(shape.shape, shape.shape.id).properties as any[]).find((p) => p.label === label));

beforeAll(() => Prefix.load({ssc: X}));

describe('prefixed names in a path', () => {
  test('are written as the IRIs they name', () => {
    expect(property(Base, 'name').path).toEqual(iri('name'));
    const turtle = shapesToTurtle([Base]);
    expect(turtle).toContain(`sh:zeroOrMorePath <${X}next>`);
    expect(turtle).toContain(`sh:inversePath <${X}parent>`);
    expect(turtle).not.toContain('<ssc:');
  });

  test('also in the generated single-owner constraint', () => {
    const [constraint] = buildNodeShapeData(Base.shape, Base.shape.id).generatedShapes as any[];
    expect(constraint.targetObjectsOf).toEqual([iri('photo')]);
    expect(constraint.properties[0].path.inversePath).toEqual(iri('photo'));
  });

  test('an unknown prefix is refused, not written', () => {
    expect(() => buildNodeShapeData(Unloaded.shape, Unloaded.shape.id)).toThrow(UnknownPrefixError);
  });
});

test('pattern flags are written as sh:flags, those SHACL has', () => {
  expect(property(Base, 'code')).toMatchObject({pattern: '^a.$', flags: 'is'});
  expect(property(Base, 'plain').flags).toBeUndefined();
  expect(shapesToTurtle([Base])).toContain('sh:flags "is"');
});

test('languageIn and uniqueLang are kept and written', () => {
  expect(getPropertyShape(Base.shape, 'title')).toMatchObject({languageIn: ['en', 'nl'], uniqueLang: true});
  const turtle = shapesToTurtle([Base]);
  expect(turtle).toContain('sh:uniqueLang "true"^^xsd:boolean');
  expect(turtle).toContain('sh:languageIn');
});

describe('@disallowProperty', () => {
  test.each(['stated', 'unlimited', 'listed'])('allows no value of %s, whatever its maxCount was', (label) => {
    expect(getPropertyShape(Sealed.shape, label)?.maxCount).toBe(0);
    expect(property(Sealed, label).maxCount).toBe(0);
    expect(() => (Sealed as any).create({[label]: ['x']}).toJSON()).toThrow(/allows at most 0 value/);
  });

  test('refuses a value added to the set as well', () => {
    const add = (shape: any, id: string) => () => shape.update({related: {add: [{id}]}}).for({id: 'urn:x'}).toJSON();
    expect(add(Base, 'urn:y')).not.toThrow();
    expect(add(Sealed, 'urn:y')).toThrow(/allows at most 0 value/);
  });

  test('leaves the super shape as it was', () => {
    expect(getPropertyShape(Base.shape, 'unlimited')?.maxCount).toBeUndefined();
    expect(shapeSyncHash(buildNodeShapeData(Base.shape, 'urn:a'), 'urn:a')).toMatch(/^[0-9a-f]{64}$/);
  });
});
