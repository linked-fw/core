import {describe, expect, test} from '@jest/globals';
import {linkedShape} from '../package';
import {literalProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {TypedLiteral, isTypedLiteral} from '../extensions/TypedLiteral';
import {lower} from '../queries/lower';
import type {IRSelectQuery} from '../queries/IntermediateRepresentation';
import {mapSparqlSelectResult} from '../sparql/resultMapping';
import {updateToSparql} from '../sparql/irToAlgebra';

const NS = 'http://example.org/custom#';
const productCode = `${NS}productCode`;
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';

@linkedShape
class CustomProduct extends Shape {
  static targetClass = {id: `${NS}Product`};
  @literalProperty({path: {id: `${NS}code`}, datatype: {id: productCode}, maxCount: 1})
  get code(): TypedLiteral {
    return undefined as never;
  }
  @literalProperty({path: {id: `${NS}codes`}, datatype: {id: productCode}})
  get codes(): TypedLiteral[] {
    return [];
  }
  @literalProperty({path: {id: `${NS}title`}, maxCount: 1})
  get title(): string {
    return '';
  }
}

const read = (property: 'code' | 'codes' | 'title', ...values: {value: string; datatype?: string; 'xml:lang'?: string}[]) => {
  const ir = lower(CustomProduct.select((p) => [p[property]] as never)) as IRSelectQuery;
  const bindings = values.map((value) => ({
    a0: {type: 'uri' as const, value: `${NS}p1`},
    [`a0_${property}`]: {type: 'literal' as const, ...value},
  }));
  const [row] = mapSparqlSelectResult({head: {vars: ['a0', `a0_${property}`]}, results: {bindings}}, ir) as Record<string, any>[];
  return row[property];
};

describe('a literal of a datatype no extension registered', () => {
  test('is read as a TypedLiteral', () => {
    const code = read('code', {value: 'A-1', datatype: productCode});
    expect(isTypedLiteral(code)).toBe(true);
    expect([code.lexical, code.datatype, `${code}`]).toEqual(['A-1', productCode, 'A-1']);
    expect(code.sameTerm(new TypedLiteral('A-1', productCode))).toBe(true);
  });

  test('also where the property declares no datatype, and for each of several values', () => {
    expect(read('title', {value: 'A-1', datatype: productCode})).toEqual(new TypedLiteral('A-1', productCode));
    expect(read('codes', {value: 'A-1', datatype: productCode}, {value: 'B-2', datatype: productCode})).toEqual([
      new TypedLiteral('A-1', productCode),
      new TypedLiteral('B-2', productCode),
    ]);
  });

  test('is written back with its datatype', () => {
    const code = read('code', {value: 'A-1', datatype: productCode});
    const update = CustomProduct.update({code}).for({id: `${NS}p2`});
    expect(updateToSparql(lower(update) as never)).toMatch(/"A-1"\^\^(<http:\/\/example\.org\/custom#productCode>|\w+:productCode)/);
  });
});

test.each([
  'string', 'time', 'anyURI', 'duration', 'dayTimeDuration', 'gYear', 'int', 'short', 'nonNegativeInteger', 'normalizedString', 'base64Binary',
])('a literal of xsd:%s is read as text', (name) => {
  expect(read('title', {value: 'v', datatype: `${XSD}${name}`})).toBe('v');
});

test.each(['HTML', 'XMLLiteral', 'JSON', 'langString'])('a literal of rdf:%s is read as text', (name) => {
  expect(read('title', {value: 'v', datatype: `${RDF}${name}`})).toBe('v');
});

test('plain, language-tagged, numeric, boolean and date literals are read as before', () => {
  expect(read('title', {value: 'v'})).toBe('v');
  expect(read('title', {value: 'v', 'xml:lang': 'en'})).toBe('v');
  expect(read('title', {value: '5', datatype: `${XSD}integer`})).toBe(5);
  expect(read('title', {value: '2.5', datatype: `${XSD}decimal`})).toBe(2.5);
  expect(read('title', {value: 'true', datatype: `${XSD}boolean`})).toBe(true);
  expect(read('title', {value: '2026-01-02', datatype: `${XSD}date`})).toEqual(new Date('2026-01-02'));
  expect(read('title', {value: '2026-01-02T03:04:05Z', datatype: `${XSD}dateTime`})).toEqual(new Date('2026-01-02T03:04:05Z'));
});
