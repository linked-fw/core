/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * `languageIn` and `uniqueLang` in a property decorator: the property shape carries them, the
 * shape's Turtle states `sh:languageIn` as an `rdf:List` (a list property, as `sh:in`) and
 * `sh:uniqueLang`, and a select of the stored shape reads them back.
 */
import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {getPropertyShape, literalProperty, NodeShape, PropertyShape} from '../shapes/SHACL';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import {buildNodeShapeData} from '../shapes/syncShapes';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import '../shapes/index';

const {linkedShape} = linkedPackage('language-constraints-fixture');
const X = 'https://example.org/lc#';
const S = 'https://linked.cm/shape/language-constraints-fixture/';

@linkedShape
class Label extends Shape {
  static targetClass = {id: `${X}Label`};

  @literalProperty({path: {id: `${X}text`}, languageIn: ['en', 'nl-BE'], uniqueLang: true})
  get text(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}note`}, uniqueLang: false})
  get note(): string {
    return null;
  }
}

describe('sh:languageIn and sh:uniqueLang', () => {
  test('the decorator records them', () => {
    const text = getPropertyShape(Label.shape, 'text', false);
    expect(text.languageIn).toEqual(['en', 'nl-BE']);
    expect(text.uniqueLang).toBe(true);
    const note = getPropertyShape(Label.shape, 'note', false);
    expect(note.languageIn).toBeUndefined();
    expect(note.uniqueLang).toBe(false);
  });

  test('sh:languageIn is a list property of the metamodel', () => {
    expect(getPropertyShape(PropertyShape.shape, 'languageIn', false).list).toBe(true);
  });

  test('the Turtle states sh:languageIn as an rdf:List with IRI cells, and sh:uniqueLang', () => {
    const ttl = shapesToTurtle([Label], {prefixes: {lc: X}});
    const block = (subject: string) => {
      const start = ttl.indexOf(`${subject}\n`);
      expect(start).toBeGreaterThanOrEqual(0);
      return ttl.slice(start, ttl.indexOf(' .\n', start));
    };
    expect(block(`<${S}Label.text>`)).toContain(`sh:languageIn <${S}Label.text.languageIn.0>`);
    expect(block(`<${S}Label.text>`)).toContain('sh:uniqueLang "true"^^xsd:boolean');
    expect(block(`<${S}Label.text.languageIn.0>`)).toContain('rdf:first "en"');
    expect(block(`<${S}Label.text.languageIn.0>`)).toContain(`rdf:rest <${S}Label.text.languageIn.1>`);
    expect(block(`<${S}Label.text.languageIn.1>`)).toContain('rdf:first "nl-BE"');
    expect(block(`<${S}Label.text.languageIn.1>`)).toContain('rdf:rest rdf:nil');
    expect(block(`<${S}Label.note>`)).toContain('sh:uniqueLang "false"^^xsd:boolean');
    expect(block(`<${S}Label.note>`)).not.toContain('sh:languageIn');
  });

  test('a select of the stored shape reads them back', async () => {
    const store = new InMemoryDataset();
    await NodeShape.create(buildNodeShapeData(Label.shape, Label.shape.id, {generated: false}) as never)
      .withId(Label.shape.id)
      .exec(store);
    const read = (await PropertyShape.select((p) => [p.languageIn, p.uniqueLang])
      .for(`${S}Label.text`)
      .exec(store)) as {languageIn: string[]; uniqueLang: boolean};
    expect(read.languageIn).toEqual(['en', 'nl-BE']);
    expect(read.uniqueLang).toBe(true);
  });
});
