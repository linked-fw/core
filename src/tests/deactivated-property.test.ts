/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * `deactivated` in a property decorator: the property shape carries `sh:deactivated true`, its
 * accessor and its other constraints stay, and the shape's Turtle states it. `defaultValue` is
 * written as `sh:defaultValue` alongside. Validation checks none of a deactivated property's
 * constraints.
 */
import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {getPropertyShape, literalProperty, objectProperty} from '../shapes/SHACL';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import {validate} from '../shapes/validation';
import '../shapes/index';

const {linkedShape} = linkedPackage('deactivated-fixture');
const X = 'https://example.org/dx#';
const S = 'https://linked.cm/shape/deactivated-fixture/';

@linkedShape
class Book extends Shape {
  static targetClass = {id: `${X}Book`};

  @literalProperty({path: {id: `${X}title`}, minCount: 1, maxCount: 1, minLength: 3, deactivated: true})
  get title(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}status`}, maxCount: 1, defaultValue: 'draft'})
  get status(): string {
    return null;
  }

  @objectProperty({path: {id: `${X}author`}, deactivated: false})
  get author(): unknown {
    return null;
  }
}

describe('deactivated property shapes', () => {
  test('the decorator records deactivated and keeps the other constraints', () => {
    const title = getPropertyShape(Book.shape, 'title', false);
    expect(title.deactivated).toBe(true);
    expect(title.minCount).toBe(1);
    expect(title.minLength).toBe(3);
    expect(getPropertyShape(Book.shape, 'author', false).deactivated).toBe(false);
    expect(getPropertyShape(Book.shape, 'status', false).deactivated).toBeUndefined();
  });

  test('the Turtle states sh:deactivated and sh:defaultValue', () => {
    const ttl = shapesToTurtle([Book], {prefixes: {dx: X}});
    const block = (name: string) => {
      const start = ttl.indexOf(`<${S}Book.${name}>\n`);
      expect(start).toBeGreaterThanOrEqual(0);
      return ttl.slice(start, ttl.indexOf(' .\n', start));
    };
    expect(block('title')).toContain('sh:deactivated "true"^^xsd:boolean');
    expect(block('title')).toContain('sh:minLength');
    expect(block('author')).toContain('sh:deactivated "false"^^xsd:boolean');
    expect(block('status')).not.toContain('sh:deactivated');
    expect(block('status')).toContain('sh:defaultValue "draft"');
  });

  test('validation checks none of its constraints, and its value is not undeclared', () => {
    expect(validate(Book, {}, {mode: 'complete'}).conforms).toBe(true);
    expect(validate(Book, {title: 'ab'}).conforms).toBe(true);
    expect(validate(Book, {title: ['a', 'b']}).conforms).toBe(true);
    expect(validate(Book, {title: null}).conforms).toBe(true);
    // An active property next to it is still checked.
    expect(validate(Book, {status: ['a', 'b']}).conforms).toBe(false);
  });
});

describe('overriding a deactivated or active property', () => {
  test('an override that does not restate deactivated keeps it', () => {
    @linkedShape
    class Novel extends Book {
      static targetClass = {id: `${X}Novel`};
      @literalProperty({path: {id: `${X}title`}, maxCount: 1})
      get title(): string {
        return null;
      }
    }
    expect(getPropertyShape(Novel.shape, 'title', false).deactivated).toBe(true);
    expect(validate(Novel, {title: 'ab'}).conforms).toBe(true);
  });

  test('an override cannot deactivate an inherited active property, and may reactivate one', () => {
    expect(() => {
      @linkedShape
      class Anonymous extends Book {
        static targetClass = {id: `${X}Anonymous`};
        @objectProperty({path: {id: `${X}author`}, deactivated: true})
        get author(): unknown {
          return null;
        }
      }
      return Anonymous;
    }).toThrow(/Invalid override for Anonymous\.author: an inherited active property cannot be deactivated/);
    @linkedShape
    class Checked extends Book {
      static targetClass = {id: `${X}Checked`};
      @literalProperty({path: {id: `${X}title`}, maxCount: 1, deactivated: false})
      get title(): string {
        return null;
      }
    }
    expect(getPropertyShape(Checked.shape, 'title', false).deactivated).toBe(false);
    expect(validate(Checked, {}, {mode: 'complete'}).conforms).toBe(false);
  });
});
