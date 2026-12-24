import {describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {entity} from '../test-helpers/test-utils';
import {fromJSON} from '../queries/fromJSON';
import {SelectBuilder} from '../queries/QueryBuilder';
import {UpdateBuilder} from '../queries/UpdateBuilder';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {lower} from '../queries/lower';
import {updateWhereToSparql, deleteWhereToSparql} from '../sparql/irToAlgebra';

/**
 * Every `.where()` on a builder must hold; a write takes a target or a filter, never one that
 * silently replaces the other (backlog 121, finding 46).
 */
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const roundTrip = (q: {toJSON(): unknown}) => wire(fromJSON(wire(q)) as any);

const Moa = (p: any) => p.name.equals('Moa');
const chess = (p: any) => p.hobby.equals('Chess');
const both = {name: 'Moa', hobby: 'Chess'};

describe('several .where() calls', () => {
  test('all hold on a select, as one .and() would', () => {
    const q = Person.select((p) => p.name).where(Moa).where(chess);
    expect(wire(q).where).toEqual(both);
    expect(lower(q)).toEqual(lower(Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Chess')))));
    expect(roundTrip(q)).toEqual(wire(q));
  });

  test('hold on count, ask, update and delete', () => {
    const select = Person.select((p) => p.name).where(Moa).where(chess);
    expect(wire(select.toCount()).where).toEqual(both);
    expect(wire((select as any)._toAsk()).where).toEqual(both);
    expect(wire(Person.update({hobby: 'Go'}).where(Moa).where(chess)).where).toEqual(both);
    expect(wire(DeleteBuilder.from(Person).where(Moa).where(chess)).where).toEqual(both);
  });

  test('an earlier `or` keeps its own grouping', () => {
    const q = Person.select((p) => p.name)
      .where((p) => p.name.equals('Moa').or(p.name.equals('Jinx')))
      .where(chess);
    expect(wire(q).where).toEqual({and: [{or: [{name: 'Moa'}, {name: 'Jinx'}]}, {hobby: 'Chess'}]});
  });

  test('a quantifier combines in either order, with its own chain intact', () => {
    const some = (p: any) => p.friends.some((f: any) => f.name.equals('Jinx')).or(p.name.equals('X'));
    const first = Person.select((p) => p.name).where(some).where(chess);
    const second = Person.select((p) => p.name).where(chess).where(some);
    expect(wire(second).where).toEqual(wire(first).where);
    expect(wire(first).where).toEqual({
      and: [{or: [{'friends.some': {name: 'Jinx'}}, {name: 'X'}]}, {hobby: 'Chess'}],
    });
    const two = Person.select((p) => p.name).where(some).where(some).where(Moa);
    expect(roundTrip(two)).toEqual(wire(two));
    expect(lower(fromJSON(wire(two)) as any)).toEqual(lower(two));
  });

  test('a .where() after fromJSON narrows what the envelope holds', () => {
    const select = SelectBuilder.fromJSON(wire(Person.select((p) => p.name).where(Moa))) as SelectBuilder<any>;
    expect(wire(select.where(chess)).where).toEqual(both);
    const update = UpdateBuilder.fromJSON(wire(Person.update({hobby: 'Go'}).where(Moa)));
    expect(wire(update.where(chess)).where).toEqual(both);
    const del = DeleteBuilder.fromJSON(wire(DeleteBuilder.from(Person).where(Moa)));
    expect(wire(del.where(chess)).where).toEqual(both);
  });
});

describe('a target and a filter on a write', () => {
  const update = () => Person.update({hobby: 'Go'});
  test('is refused in either order on an update', () => {
    expect(() => (update().where(Moa) as any).for(entity('p1'))).toThrow(/\.for\(id\) cannot follow \.where\(\) on this update/);
    expect(() => (update().where(Moa) as any).forAll()).toThrow(/\.forAll\(\) cannot follow \.where\(\)/);
    expect(() => (update().for(entity('p1')) as any).where(Moa)).toThrow(/\.where\(\) cannot follow \.for\(id\)/);
  });

  test('is refused in either order on a delete', () => {
    expect(() => (Person.delete(entity('p1')) as any).where(Moa)).toThrow(/\.where\(\) cannot follow ids on this delete/);
    expect(() => DeleteBuilder.from(Person).where(Moa).all()).toThrow(/\.all\(\) cannot follow \.where\(\)/);
  });

  test('all, then a filter, is that filter', () => {
    expect(wire(update().forAll().where(Moa))).toEqual(wire(update().where(Moa)));
    expect(wire(DeleteBuilder.from(Person).all().where(Moa))).toEqual(wire(DeleteBuilder.from(Person).where(Moa)));
  });

  test('the condition the error names selects that node only', () => {
    const one = (p: any) => p.equals(entity('p1')).and(p.name.equals('Moa'));
    expect(updateWhereToSparql(lower(update().where(one)) as any)).toContain(`= <${entity('p1').id}>`);
    expect(deleteWhereToSparql(lower(DeleteBuilder.from(Person).where(one)) as any)).toContain(`= <${entity('p1').id}>`);
  });
});
