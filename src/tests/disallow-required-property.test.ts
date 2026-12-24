import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {disallowProperty, literalProperty} from '../shapes/SHACL';
import {getPropertyShape, type NodeShapeData} from '../shapes/nodeShapeData';
import {checkShapeHierarchy} from '../shapes/checkShapeHierarchy';
import {registerRuntimeShape} from '../shapes/registerRuntimeShape';

/**
 * A sub-shape narrows what its parent allows, so it cannot take away a value the parent requires:
 * `@disallowProperty`, or a `maxCount` below the `minCount` of a parent, leaves no data that conforms to both.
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
