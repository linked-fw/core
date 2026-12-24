import {afterEach, beforeEach, describe, expect, test} from '@jest/globals';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {linkedPackage} from '../utils/Package';
import {Person} from '../test-helpers/query-fixtures';
import {entity} from '../test-helpers/test-utils';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {WIRE_VERSION} from '../queries/wireVersion';

/**
 * A property of a query context belongs to the context's shape, not to the shape the query reads
 * (backlog 121, finding 56). `Doc` has a `name` of its own, so reading the wrong one is silent.
 */
const {linkedShape} = linkedPackage('context-property-test');
const P = 'https://ctx.example/';

@linkedShape
class CtxDoc extends Shape {
  static targetClass = {id: `${P}Doc`};
  @literalProperty({path: {id: `${P}docName`}, maxCount: 1})
  get name(): string {
    return '';
  }
  @objectProperty({path: {id: `${P}author`}, maxCount: 1, shape: Person})
  get author(): Person {
    return null;
  }
}

const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const roundTrip = (q: any) => fromJSON(wire(q)) as any;

describe('a property of a query context', () => {
  let user: any;
  beforeEach(() => {
    setQueryContext('user', entity('p3'), Person);
    user = getQueryContext<Person>('user');
  });
  afterEach(() => setQueryContext('user', null));

  const byAuthor = () => CtxDoc.select((d) => d.name).where((d) => d.author.name.equals(user.name));

  test('keeps its own shape through the wire', () => {
    expect(wire(byAuthor()).where).toEqual({'author.name': {'@ctx': 'user', '@path': 'as(Person).name'}});
    expect(lower(roundTrip(byAuthor()))).toEqual(lower(byAuthor()));
    expect(wire(roundTrip(byAuthor()))).toEqual(wire(byAuthor()));
  });

  test('is read back without the context being set', () => {
    const json = wire(byAuthor());
    setQueryContext('user', null);
    expect(wire(fromJSON(json) as any)).toEqual(json);
  });

  test('is a bare label when the shape read has the same property', () => {
    const q = Person.select((p) => p.hobby).where((p) => p.friends.some((f) => f.name.equals(user.name)));
    expect(wire(q).where).toEqual({'friends.some': {name: {'@ctx': 'user', '@path': 'name'}}});
    expect(lower(roundTrip(q))).toEqual(lower(q));
  });

  test('of an older envelope reads as it did: on the shape the query reads', () => {
    const old = {v: '1.10', shape: Person.shape.id, fields: ['hobby'], where: {name: {'@ctx': 'user', '@path': 'name'}}};
    expect(wire(fromJSON(old as any) as any)).toEqual({...old, v: WIRE_VERSION});
  });
});
