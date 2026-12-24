import {beforeEach, describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {lowerMutationJSON} from '../queries/lowerMutationJSON';
import {getQueryContext, setQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {validate} from '../shapes/validation';
import {disallowProperty, literalProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {Expr} from '../expressions/Expr';
import {linkedPackage} from '../utils/Package';

/** What a query says of the nodes it reads or writes is kept, or refused: never dropped. */
const P = Person as any;
const id = 'linked://tmp/entities/p1';
const named = (p: any) => p.name.equals('Moa');
const json = (query: any) => JSON.parse(JSON.stringify(query));

describe('a decoded write that says more than its mode uses', () => {
  const update = json(P.update({hobby: 'x'}).where(named));
  const remove = json(P.delete().where(named));
  const {where, ...updateAll} = json(P.update({hobby: 'x'}).forAll()) as any;
  const cases: [string, object][] = [
    ['an update of all with a filter', {...update, mode: 'forAll'}],
    ['an update of one with a filter', {...update, mode: 'for', targetId: id}],
    ['a filtered update with a target', {...update, targetId: id}],
    ['an update of all with a target', {...updateAll, targetId: id}],
    ['an update of an unknown mode', {...updateAll, mode: 'all'}],
    ['an update without a mode', {...updateAll, mode: undefined}],
    ['a filtered update without its filter', {...updateAll, mode: 'where'}],
    ['an upsert with a filter', {...update, op: 'upsert', mode: 'for', targetId: id}],
    ['a delete of all with a filter', {...remove, mode: 'all'}],
    ['a delete of all with ids', {...json(P.delete().all()), ids: [id]}],
    ['a delete by ids with a filter', {...remove, mode: 'ids', ids: [id]}],
    ['a filtered delete with ids', {...remove, ids: [id]}],
    ['a delete of an unknown mode', {...remove, mode: 'forAll'}],
    ['a filtered delete without its filter', {...remove, where: undefined}],
    ['a shapeless delete with a filter', {op: 'delete', mode: 'shapeless', ids: [id], where: remove.where}],
  ];
  test.each(cases)('%s is refused', (_name, envelope) => {
    expect(() => fromJSON(envelope as any)).toThrow(/mode/);
    expect(() => lowerMutationJSON(envelope as any)).toThrow(/mode/);
  });

  test('every envelope the builders write is taken', () => {
    for (const query of [
      P.update({hobby: 'x'}).for({id}), P.update({hobby: 'x'}).forAll(), P.update({hobby: 'x'}).where(named),
      P.upsert({hobby: 'x'}).for({id}), P.delete({id}), P.delete().all(), P.delete().where(named), (Shape as any).delete([id]),
    ]) {
      expect(json(fromJSON(json(query)))).toEqual(json(query));
      expect(lowerMutationJSON(json(query)).kind).toBe((lower(query) as any).kind);
    }
  });
});

describe('a context that is not set among the nodes of a read', () => {
  const sparql = new OxigraphStore();
  const memory = new InMemoryDataset();
  test.each([
    ['ask', (q: any) => q._toAsk()],
    ['count', (q: any) => q.toCount()],
    ['select', (q: any) => q],
  ] as [string, (q: any) => any][])('%s: refused by each dataset, not read without it', async (_name, form) => {
    const query = () => form(P.select().forAll([{id}, getQueryContext('unset450')]));
    await expect(sparql.readQuery(query())).rejects.toThrow(UnresolvedContextError);
    await expect(memory.readQuery(query())).rejects.toThrow(UnresolvedContextError);
    expect(sparql.queries).toEqual([]);
  });
});

test('a node with a field of its own named property is a target', () => {
  const node = {id, property: {label: 'Name'}} as any;
  expect(lower(P.select().for(node))).toMatchObject({subjectId: id});
  expect(lower(P.update({hobby: 'x'}).for(node))).toMatchObject({id});
  setQueryContext('reader450', {id}, Person);
  expect(() => P.select().for((getQueryContext('reader450') as any).bestFriend)).toThrow(/is no target/);
});

const {linkedShape} = linkedPackage('decoded-targets-test');
@linkedShape
class Titled extends Shape {
  static targetClass = {id: 'https://example.org/targets/Titled'};
  @literalProperty({path: {id: 'https://example.org/targets/title'}, maxCount: 1}) get title(): string { return ''; }
}
@linkedShape
class Untitled extends Titled {
  static targetClass = {id: 'https://example.org/targets/Untitled'};
  @disallowProperty get title(): string { return ''; }
}

describe('a property that takes no value', () => {
  beforeEach(() => setQueryContext('reader450', {id}, Person));
  test('takes none that is computed or resolved later', () => {
    for (const title of [Expr.now(), getQueryContext('reader450'), getQueryContext('unset450'), 'x']) {
      expect(validate(Untitled.shape, {title} as any, {mode: 'partial'}).conforms).toBe(false);
      expect(validate(Titled.shape, {title: Expr.now()} as any, {mode: 'partial'}).conforms).toBe(true);
    }
    expect(() => lower((Untitled as any).update((t: any) => ({title: t.title.ucase()})).for({id}))).toThrow(/title/);
  });
  test('can still be unset, and removed from', () => {
    for (const title of [undefined, null, {remove: [{id}]}]) {
      expect(validate(Untitled.shape, {title} as any, {mode: 'partial'}).conforms).toBe(true);
    }
  });
});
