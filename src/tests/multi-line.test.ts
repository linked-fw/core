/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * `multiLine` in a property decorator: the property shape carries it as `singleLine`
 * (`dash:singleLine`, stated the other way round), the shape's Turtle states it, a select of the
 * stored shape reads it back, and the wire carries it.
 */
import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {getPropertyShape, literalProperty, NodeShape, PropertyShape} from '../shapes/SHACL';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import {buildNodeShapeData} from '../shapes/syncShapes';
import {getPropertyShapeTerm} from '../shapes/propertyShapeTerms';
import {toWire} from '../shapes/nodeShapeWire';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {dash} from '../ontologies/dash';
import '../shapes/index';

const {linkedShape} = linkedPackage('multi-line-fixture');
const X = 'https://example.org/ml#';
const S = 'https://linked.cm/shape/multi-line-fixture/';
const SINGLE_LINE = '<http://datashapes.org/dash#singleLine>';

@linkedShape
class Note extends Shape {
  static targetClass = {id: `${X}Note`};

  @literalProperty({path: {id: `${X}body`}, multiLine: true})
  get body(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}title`}, multiLine: false})
  get title(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}tag`}})
  get tag(): string {
    return null;
  }
}

describe('multiLine (dash:singleLine)', () => {
  test('the decorator records it as singleLine, the other way round', () => {
    expect(getPropertyShape(Note.shape, 'body', false).singleLine).toBe(false);
    expect(getPropertyShape(Note.shape, 'title', false).singleLine).toBe(true);
    expect(getPropertyShape(Note.shape, 'tag', false).singleLine).toBeUndefined();
  });

  test('the metamodel declares dash:singleLine as a boolean', () => {
    expect(getPropertyShapeTerm('singleLine')).toEqual({
      label: 'singleLine',
      predicate: dash.singleLine.id,
      datatype: 'http://www.w3.org/2001/XMLSchema#boolean',
      nodeKind: 'http://www.w3.org/ns/shacl#Literal',
    });
  });

  test('the Turtle states dash:singleLine', () => {
    const ttl = shapesToTurtle([Note], {prefixes: {ml: X}});
    const block = (subject: string) => {
      const start = ttl.indexOf(`${subject}\n`);
      expect(start).toBeGreaterThanOrEqual(0);
      return ttl.slice(start, ttl.indexOf(' .\n', start));
    };
    expect(block(`<${S}Note.body>`)).toContain(`${SINGLE_LINE} "false"^^xsd:boolean`);
    expect(block(`<${S}Note.title>`)).toContain(`${SINGLE_LINE} "true"^^xsd:boolean`);
    expect(block(`<${S}Note.tag>`)).not.toContain(SINGLE_LINE);
  });

  test('a select of the stored shape reads it back', async () => {
    const store = new InMemoryDataset();
    await NodeShape.create(buildNodeShapeData(Note.shape, Note.shape.id, {generated: false}) as never)
      .withId(Note.shape.id)
      .exec(store);
    const read = (await PropertyShape.select((p) => [p.singleLine])
      .for(`${S}Note.body`)
      .exec(store)) as {singleLine: boolean};
    expect(read.singleLine).toBe(false);
  });

  test('the wire carries it', () => {
    const body = toWire(Note.shape).propertyShapes.find((p) => p.label === 'body');
    expect(body?.singleLine).toBe(false);
  });
});
