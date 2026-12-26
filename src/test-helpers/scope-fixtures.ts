/**
 * Districts, shops and owners for the tests of queries whose scopes use each other: a shop lies in
 * a district when its position is between the district's borders (no link says so), and districts
 * have shops of their own by a link.
 */
import {linkedShape} from '../package';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {ShapeSet} from '../collections/ShapeSet';
import {xsd} from '../ontologies/xsd';

export const SCOPE_NS = 'https://example.org/scopes/';
const iri = (name: string) => ({id: `${SCOPE_NS}${name}`});

@linkedShape
export class ScopeOwner extends Shape {
  static targetClass = iri('Owner');
  @literalProperty({path: iri('name'), maxCount: 1})
  get name(): string {
    return '';
  }
  @literalProperty({path: iri('city'), maxCount: 1})
  get city(): string {
    return '';
  }
}

@linkedShape
export class ScopeShop extends Shape {
  static targetClass = iri('Shop');
  @literalProperty({path: iri('name'), maxCount: 1})
  get name(): string {
    return '';
  }
  @literalProperty({path: iri('at'), datatype: xsd.integer, maxCount: 1})
  get at(): number {
    return 0;
  }
  @literalProperty({path: iri('tag')})
  get tags(): string[] {
    return [];
  }
  @objectProperty({path: iri('staff'), shape: ScopeOwner})
  get staff(): ShapeSet<ScopeOwner> {
    return null;
  }
  @objectProperty({path: iri('owner'), maxCount: 1, shape: ScopeOwner})
  get owner(): ScopeOwner {
    return null;
  }
}

@linkedShape
export class ScopeDistrict extends Shape {
  static targetClass = iri('District');
  @literalProperty({path: iri('name'), maxCount: 1})
  get name(): string {
    return '';
  }
  @literalProperty({path: iri('from'), datatype: xsd.integer, maxCount: 1})
  get from(): number {
    return 0;
  }
  @literalProperty({path: iri('to'), datatype: xsd.integer, maxCount: 1})
  get to(): number {
    return 0;
  }
  @objectProperty({path: iri('shop'), shape: ScopeShop})
  get shops(): ShapeSet<ScopeShop> {
    return null;
  }
  @objectProperty({path: iri('patron'), maxCount: 1, shape: ScopeOwner})
  get patron(): ScopeOwner {
    return null;
  }
}

const districts = [
  {id: 'north', name: 'North', from: 0, to: 10, shops: ['bakery', 'books'], patron: 'ann'},
  {id: 'south', name: 'South', from: 11, to: 20, shops: ['cheese'], patron: 'bob'},
  {id: 'empty', name: 'Empty', from: 50, to: 60, shops: []},
];
const shops = [
  {id: 'bakery', name: 'Bakery', at: 3, tags: ['food', 'bread'], owner: 'ann', staff: ['ann', 'bob']},
  {id: 'books', name: 'Books', at: 12, tags: [], owner: 'bob', staff: ['ann']},
  {id: 'cheese', name: 'Cheese', at: 15, tags: ['food'], owner: 'ann'},
  {id: 'nowhere', name: 'North', tags: ['food'], at: undefined},
];
const owners = [
  {id: 'ann', name: 'Ann', city: 'North'},
  {id: 'bob', name: 'Bob'},
];

/** The data as N-Triples. */
export const SCOPE_DATA = (() => {
  const lines: string[] = [];
  const add = (s: string, p: string, o: string) => lines.push(`<${SCOPE_NS}${s}> <${p}> ${o} .`);
  const type = (s: string, cls: string) => add(s, 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', `<${SCOPE_NS}${cls}>`);
  const int = (n: number) => `"${n}"^^<${xsd.integer.id}>`;
  for (const d of districts) {
    type(d.id, 'District');
    add(d.id, `${SCOPE_NS}name`, `"${d.name}"`);
    add(d.id, `${SCOPE_NS}from`, int(d.from));
    add(d.id, `${SCOPE_NS}to`, int(d.to));
    if (d.patron) add(d.id, `${SCOPE_NS}patron`, `<${SCOPE_NS}${d.patron}>`);
    for (const s of d.shops) add(d.id, `${SCOPE_NS}shop`, `<${SCOPE_NS}${s}>`);
  }
  for (const s of shops) {
    type(s.id, 'Shop');
    add(s.id, `${SCOPE_NS}name`, `"${s.name}"`);
    if (s.at !== undefined) add(s.id, `${SCOPE_NS}at`, int(s.at));
    for (const tag of s.tags) add(s.id, `${SCOPE_NS}tag`, `"${tag}"`);
    for (const o of s.staff ?? []) add(s.id, `${SCOPE_NS}staff`, `<${SCOPE_NS}${o}>`);
    if (s.owner) add(s.id, `${SCOPE_NS}owner`, `<${SCOPE_NS}${s.owner}>`);
  }
  for (const o of owners) {
    type(o.id, 'Owner');
    add(o.id, `${SCOPE_NS}name`, `"${o.name}"`);
    if (o.city) add(o.id, `${SCOPE_NS}city`, `"${o.city}"`);
  }
  return lines.join('\n');
})();
