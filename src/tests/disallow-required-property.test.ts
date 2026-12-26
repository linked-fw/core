import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {createPropertyShape, disallowProperty, literalProperty, objectProperty} from '../shapes/SHACL';
import {shacl} from '../ontologies/shacl';
import {getPropertyShape, getPropertyShapes, type NodeShapeData} from '../shapes/nodeShapeData';
import {checkShapeHierarchy} from '../shapes/checkShapeHierarchy';
import {validate} from '../shapes/validation';
import {registerRuntimeShape} from '../shapes/registerRuntimeShape';

/**
 * A sub-shape narrows what its parent allows, so it cannot take away a value the parent requires:
 * `@disallowProperty`, or a `maxCount` below the `minCount` of a parent, leaves no data that conforms to both.
 * The reverse does so too: a `minCount` above the `maxCount` of a parent.
 */
const {linkedShape} = linkedPackage('disallow-required-test');
const NS = 'http://example.org/disallow/';
const ex = (term: string) => ({id: `${NS}${term}`});

let warn: jest.SpiedFunction<typeof console.warn>;
const warnings = () => warn.mock.calls.map((c) => String(c[0]));
beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warn.mockRestore(); });

@linkedShape
class Item extends Shape {
  static targetClass = ex('Item');
  @literalProperty({path: ex('title'), required: true}) get title(): string { return ''; }
  @literalProperty({path: ex('tag'), minCount: 2}) get tags(): string[] { return []; }
  @literalProperty({path: ex('note')}) get notes(): string[] { return []; }
  @literalProperty({path: ex('zero'), minCount: 0}) get zero(): string[] { return []; }
  @literalProperty({path: ex('idle'), required: true, deactivated: true}) get idle(): string { return ''; }
}

/** Says nothing of `title`, restates `tags` without its count, and requires `notes`. */
@linkedShape
class Middle extends Item {
  static targetClass = ex('Middle');
  @literalProperty({path: ex('tag'), maxLength: 9}) get tags(): string[] { return []; }
  @literalProperty({path: ex('note'), minCount: 1}) get notes(): string[] { return []; }
}

describe('a value the parent requires cannot be disallowed', () => {
  test('required: true', () => {
    expect(() => {
      @linkedShape
      class Untitled extends Item {
        static targetClass = ex('Untitled');
        @disallowProperty get title(): string { return ''; }
      }
      return Untitled;
    }).toThrow(
      'Invalid override for Untitled.title: maxCount 0 is below the minCount 1 of Item, which requires the property. ' +
        'Make it optional in Item, or do not extend Item.',
    );
  });

  test('a minCount above 1', () => {
    expect(() => {
      @linkedShape
      class Untagged extends Item {
        static targetClass = ex('Untagged');
        @disallowProperty get tags(): string[] { return []; }
      }
      return Untagged;
    }).toThrow(/Invalid override for Untagged\.tags: maxCount 0 is below the minCount 2 of Item/);
  });

  test('required by a grandparent, with and without an override in between', () => {
    expect(() => {
      @linkedShape
      class UntitledMiddle extends Middle {
        static targetClass = ex('UntitledMiddle');
        @disallowProperty get title(): string { return ''; }
      }
      return UntitledMiddle;
    }).toThrow(/Invalid override for UntitledMiddle\.title: .*minCount 1 of Item,.*do not extend Item\./);
    expect(() => {
      @linkedShape
      class UntaggedMiddle extends Middle {
        static targetClass = ex('UntaggedMiddle');
        @disallowProperty get tags(): string[] { return []; }
      }
      return UntaggedMiddle;
    }).toThrow(/minCount 2 of Item,/);
  });

  test('required by the override in between only', () => {
    expect(() => {
      @linkedShape
      class Unnoted extends Middle {
        static targetClass = ex('Unnoted');
        @disallowProperty get notes(): string[] { return []; }
      }
      return Unnoted;
    }).toThrow(/Invalid override for Unnoted\.notes: maxCount 0 is below the minCount 1 of Middle,/);
  });

  test('a maxCount below the inherited minCount', () => {
    expect(() => {
      @linkedShape
      class NoTitle extends Item {
        static targetClass = ex('NoTitle');
        @literalProperty({path: ex('title'), maxCount: 0}) get title(): string { return ''; }
      }
      return NoTitle;
    }).toThrow(/Invalid override for NoTitle\.title: maxCount 0 is below the minCount 1 of Item.*Make it optional in Item/);
    expect(() => {
      @linkedShape
      class OneTag extends Item {
        static targetClass = ex('OneTag');
        @literalProperty({path: ex('tag'), maxCount: 1}) get tags(): string[] { return []; }
      }
      return OneTag;
    }).toThrow(/maxCount 1 is below the minCount 2 of Item, .*Lower its minCount in Item, or do not extend Item\./);
  });

  test('beside a property decorator on the same accessor', () => {
    expect(() => {
      @linkedShape
      class Twice extends Item {
        static targetClass = ex('Twice');
        @disallowProperty
        @literalProperty({path: ex('title')})
        get title(): string { return ''; }
      }
      return Twice;
    }).toThrow(/Invalid override for Twice\.title: maxCount 0/);
  });

  test('a parent that is set up after its sub-shape', () => {
    class LateParent extends Shape {
      static targetClass = ex('LateParent');
      @literalProperty({path: ex('late'), required: true}) get late(): string { return ''; }
    }
    @linkedShape
    class EarlyChild extends LateParent {
      static targetClass = ex('EarlyChild');
      @disallowProperty get late(): string { return ''; }
    }
    expect(EarlyChild).toBeDefined();
    expect(() => linkedShape(LateParent)).toThrow(/Invalid override for EarlyChild\.late: .*minCount 1 of LateParent,/);
  });
});

describe('a value cannot be required above what a parent allows', () => {
  @linkedShape
  class Bounded extends Shape {
    static targetClass = ex('Bounded');
    @literalProperty({path: ex('one'), maxCount: 1}) get one(): string { return ''; }
    @literalProperty({path: ex('three'), maxCount: 3}) get threes(): string[] { return []; }
    @literalProperty({path: ex('gone'), maxCount: 0}) get gone(): string { return ''; }
    @literalProperty({path: ex('off'), maxCount: 1, deactivated: true}) get off(): string { return ''; }
    @literalProperty({path: ex('list'), list: true}) get list(): string[] { return []; }
  }
  /** Restates `threes` without a count, and allows fewer of them. */
  @linkedShape
  class Between extends Bounded {
    static targetClass = ex('Between');
    @literalProperty({path: ex('one'), maxLength: 9}) get one(): string { return ''; }
    @literalProperty({path: ex('three'), maxCount: 2}) get threes(): string[] { return []; }
  }
  const declare = (Parent: typeof Shape, label: string, config: object) => {
    class Below extends (Parent as any) {
      static targetClass = ex('Below');
    }
    linkedShape(Below as any);
    createPropertyShape(config as never, label, shacl.Literal, Below as any);
    return getPropertyShape((Below as any).shape, label);
  };

  test.each<[string, typeof Shape, string, object, string]>([
    ['above the maxCount', Bounded, 'one', {path: ex('one'), minCount: 2},
      'minCount 2 is above the maxCount 1 of Bounded, which allows no more. Raise its maxCount in Bounded, or do not extend Bounded.'],
    ['above that of a grandparent', Between, 'one', {path: ex('one'), minCount: 2}, 'minCount 2 is above the maxCount 1 of Bounded,'],
    ['above that of the shape in between only', Between, 'threes', {path: ex('three'), minCount: 3}, 'minCount 3 is above the maxCount 2 of Between,'],
    ['of a property the parent disallows', Bounded, 'gone', {path: ex('gone'), required: true},
      'minCount 1 is above the maxCount 0 of Bounded, which disallows the property. Allow it in Bounded, or do not extend Bounded.'],
    ['of a list, which is one value', Bounded, 'list', {path: ex('list'), minCount: 2}, 'minCount 2 is above the maxCount 1 of Bounded,'],
  ])('%s', (_name, Parent, label, config, reason) => {
    expect(() => declare(Parent, label, config)).toThrow(`Invalid override for Below.${label}: ${reason}`);
  });

  test('a minCount up to the maxCount is a narrowing, and so is one above that of a deactivated property', () => {
    expect(declare(Bounded, 'one', {path: ex('one'), required: true})).toMatchObject({minCount: 1, maxCount: 1});
    expect(declare(Between, 'threes', {path: ex('three'), minCount: 2})).toMatchObject({minCount: 2, maxCount: 2});
    expect(declare(Bounded, 'gone', {path: ex('gone'), minCount: 0})).toMatchObject({minCount: 0, maxCount: 0});
    expect(declare(Bounded, 'off', {path: ex('off'), minCount: 2})).toMatchObject({minCount: 2, deactivated: true});
  });

  test('a shape known only as data is registered with a warning, and the shape check reports it', async () => {
    const id = `${NS}shape/DataAbove`;
    expect(registerRuntimeShape({
      id, label: 'DataAbove', extends: {id: Between.shape.id}, targetClass: ex('DataAbove'),
      propertyShapes: [
        {id: `${id}/one`, label: 'one', path: ex('one'), minCount: 2},
        {id: `${id}/threes`, label: 'threes', path: ex('three'), minCount: 1},
      ],
    } as unknown as NodeShapeData)).toBe(true);
    const reason = 'minCount 2 is above the maxCount 1 of Bounded, which allows no more. Raise its maxCount in Bounded, or do not extend Bounded.';
    expect(warnings()).toEqual([expect.stringContaining(`Override DataAbove.one widens the inherited property: ${reason}`)]);
    const findings = await checkShapeHierarchy({hierarchy: []});
    expect(findings.filter((f) => f.shape === id && f.kind === 'override-not-tightened')).toEqual([
      expect.objectContaining({severity: 'warning', iri: `${id}/one`, message: expect.stringContaining(reason)}),
    ]);
  });
});

/** Two decorators on one accessor are one property: the second is merged into the first, or refused. */
describe('two declarations on one accessor', () => {
  const declare = (first: Record<string, unknown>, second: Record<string, unknown>) => {
    class Both extends Item {
      static targetClass = ex('Both');
    }
    linkedShape(Both);
    const own = () => getPropertyShapes(Both.shape).filter((ps) => ps.label === 'title');
    createPropertyShape({path: ex('title'), ...first} as never, 'title', shacl.Literal, Both);
    const before = {...own()[0]};
    let error: Error | undefined;
    try {
      createPropertyShape({path: ex('title'), ...second} as never, 'title', shacl.Literal, Both);
    } catch (err) {
      error = err as Error;
    }
    return {before, after: own(), error};
  };

  test.each([
    ['maxCount', {maxCount: 0}, /maxCount 0 is below the minCount 1 of Item/],
    ['minCount', {minCount: 0}, /minCount/],
    ['nodeKind', {nodeKind: shacl.IRI}, /nodeKind/],
    ['path', {path: ex('elsewhere')}, /path/],
  ])('a refused second %s leaves the first declaration as it was', (_name, second, reason) => {
    const {before, after, error} = declare({maxCount: 1}, second);
    expect(error?.message).toMatch(/Invalid override for Both\.title/);
    expect(error?.message).toMatch(reason);
    expect(after).toHaveLength(1);
    expect({...after[0]}).toEqual(before);
  });

  test('a second one that narrows is merged with the first', () => {
    const {before, after, error} = declare({maxCount: 3, name: 'Title'}, {maxCount: 1});
    expect(error).toBeUndefined();
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({id: before.id, name: 'Title', minCount: 1, maxCount: 1});
  });

  test('the kind a second decorator defaults to does not replace what the first stated', () => {
    @linkedShape
    class Kinds extends Shape {
      static targetClass = ex('Kinds');
      @objectProperty({path: ex('part'), nodeKind: shacl.BlankNodeOrIRI}) get part(): Shape { return null; }
      @objectProperty({path: ex('other')}) get other(): Shape { return null; }
      @literalProperty({path: ex('steps'), list: true}) get steps(): string[] { return []; }
    }
    @linkedShape
    class KindsBelow extends Kinds {
      static targetClass = ex('KindsBelow');
    }
    const twice = (Class: typeof Shape, label: string, path: string, first: object, second: object) => {
      createPropertyShape({path: ex(path), ...first} as never, label, shacl.IRI, Class);
      createPropertyShape({path: ex(path), description: 'More', ...second} as never, label, shacl.IRI, Class);
      return getPropertyShapes(Class.shape).find((ps) => ps.label === label);
    };
    expect(twice(KindsBelow, 'part', 'part', {nodeKind: shacl.BlankNode}, {})).toMatchObject({nodeKind: shacl.BlankNode, description: 'More'});
    expect(twice(KindsBelow, 'free', 'free', {nodeKind: shacl.BlankNode}, {})).toMatchObject({nodeKind: shacl.BlankNode});
    expect(twice(KindsBelow, 'both', 'both', {nodeKind: shacl.BlankNode}, {nodeKind: shacl.IRI})).toMatchObject({nodeKind: shacl.IRI});
    const list = twice(KindsBelow, 'names', 'names', {list: true}, {});
    expect(list).toMatchObject({list: true, listMemberKind: shacl.IRI, maxCount: 1, contains: true});
    expect(list.nodeKind).toBeUndefined();
  });

  test('a disallowed optional property keeps its own IRI', () => {
    @linkedShape
    class OwnIri extends Item {
      static targetClass = ex('OwnIri');
      @disallowProperty
      @literalProperty({path: ex('note')})
      get notes(): string[] { return []; }
    }
    const notes = getPropertyShapes(OwnIri.shape).find((ps) => ps.label === 'notes');
    expect(notes).toMatchObject({id: `${OwnIri.shape.id}.notes`, maxCount: 0});
    expect(notes.parentNodeShape).toBe(OwnIri.shape);
  });
});

test('an optional property, or a required one that is deactivated, is still disallowed', () => {
  @linkedShape
  class Bare extends Item {
    static targetClass = ex('Bare');
    @disallowProperty get notes(): string[] { return []; }
    @disallowProperty get zero(): string[] { return []; }
    @disallowProperty get idle(): string { return ''; }
    @literalProperty({path: ex('tag'), maxCount: 2}) get tags(): string[] { return []; }
  }
  expect(['notes', 'zero', 'idle', 'tags'].map((label) => getPropertyShape(Bare.shape, label)?.maxCount)).toEqual([0, 0, 0, 2]);
});

test('disallowing a property that is deactivated in the parent forbids a value, and asks for none', () => {
  @linkedShape
  class Off extends Shape {
    static targetClass = ex('Off');
    @literalProperty({path: ex('off'), minCount: 1, hasValue: 'x', equals: ex('note'), deactivated: true}) get off(): string { return ''; }
  }
  @linkedShape
  class Never extends Off {
    static targetClass = ex('Never');
    @disallowProperty get off(): string { return ''; }
  }
  const property = getPropertyShape(Never.shape, 'off');
  expect(property).toMatchObject({maxCount: 0, deactivated: false});
  expect([property.minCount, property.hasValueConstraint, property.equalsConstraint]).toEqual([undefined, undefined, undefined]);
  expect(validate(Never, {}).conforms).toBe(true);
  expect(validate(Never, {off: 'x'}).conforms).toBe(false);
  expect(validate(Off, {off: 'x'}).conforms).toBe(true);
  expect(getPropertyShape(Off.shape, 'off')).toMatchObject({minCount: 1, deactivated: true});
});

test('a shape known only as data is registered with a warning, and the shape check reports it', async () => {
  const id = `${NS}shape/DataOnly`;
  expect(registerRuntimeShape({
    id, label: 'DataOnly', extends: {id: Middle.shape.id}, targetClass: ex('DataOnly'),
    // Neither states a minCount, nor does the data in between have to.
    propertyShapes: [
      {id: `${id}/title`, label: 'title', path: ex('title'), maxCount: 0},
      {id: `${id}/notes`, label: 'notes', path: ex('note'), maxCount: 3},
    ],
  } as unknown as NodeShapeData)).toBe(true);
  const reason = 'maxCount 0 is below the minCount 1 of Item, which requires the property. Make it optional in Item, or do not extend Item.';
  expect(warnings()).toEqual([expect.stringContaining(`Override DataOnly.title widens the inherited property: ${reason}`)]);
  const findings = await checkShapeHierarchy({hierarchy: []});
  expect(findings.filter((f) => f.shape === id && f.kind === 'override-not-tightened')).toEqual([
    expect.objectContaining({severity: 'warning', iri: `${id}/title`, message: expect.stringContaining(reason)}),
  ]);
});
