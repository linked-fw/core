import {beforeEach, describe, expect, jest, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {fromJSON} from '../queries/fromJSON';
import {getQueryContext} from '../queries/QueryContext';
import {AskBuilder} from '../queries/AskBuilder';
import {LinkedStorage} from '../utils/LinkedStorage';
import {lower} from '../queries/lower';
import {Expr} from '../expressions/Expr';
import {resolveRead} from '../queries/queryDispatch';
import '../live';

/**
 * A read of nobody (`.for(null)`, `.forAll([])`), and one of a query context that is not set, as a server reads them:
 * decoded from JSON and handed to a dataset, without `exec()`.
 */
const P = Person as any;
const node = (id: string) => ({id: `linked://tmp/entities/${id}`});
const moa = (p: any) => p.name.equals('Moa');
const decoded = (query: any) => fromJSON(JSON.parse(JSON.stringify(query))) as any;

const reads: [string, () => any, null | [] | 0 | false][] = [
  ['a select', () => P.select((p: any) => p.name).for(null), null],
  ['a select with a condition', () => P.select((p: any) => p.name).for(null).where(moa), null],
  ['a count', () => P.select().for(null).toCount(), 0],
  ['a count with a condition', () => P.select().for(null).where(moa).toCount(), 0],
  ['an ask', () => P.select().for(null)._toAsk(), false],
  ['a select of an empty list', () => P.select((p: any) => p.name).forAll([]), []],
  ['a select of an empty list with a condition', () => P.select((p: any) => p.name).where(moa).forAll([]), []],
  ['a select of one of an empty list', () => P.select((p: any) => p.name).forAll([]).one(), null],
  ['a grouped select of an empty list', () => P.select((p: any) => ({hobby: p.hobby, n: Expr.count()})).forAll([]).groupBy('hobby'), []],
  ['a count of an empty list', () => P.select().forAll([]).toCount(), 0],
  ['an ask of an empty list', () => P.select().forAll([])._toAsk(), false],
  ['an ask without a shape', () => AskBuilder.forNode(null as any), false],
];

let sparql: OxigraphStore;
let memory: InMemoryDataset;
beforeEach(async () => {
  sparql = new OxigraphStore();
  memory = new InMemoryDataset();
  sparql.add(node('ann').id, 'https://example.org/types/Person', {'https://example.org/props/name': 'Moa'});
  await memory.createQuery(P.create({name: 'Moa'}));
});

describe.each(reads)('%s of nobody', (_name, query, answer) => {
  test('is answered by each dataset, and never sent', async () => {
    expect(await sparql.readQuery(decoded(query()))).toEqual(answer);
    expect(sparql.queries).toEqual([]);
    expect(await memory.readQuery(decoded(query()))).toEqual(answer);
    expect(await query().exec(sparql)).toEqual(answer);
    const asked: unknown[] = [];
    const store = {supports: ['ask'], readQuery: async (q: unknown) => asked.push(q)} as any;
    expect(await resolveRead(store, decoded(query()))).toEqual(answer);
    expect(asked).toEqual([]);
    LinkedStorage.setDefaultDataset(sparql);
    expect(await LinkedStorage.readQuery(decoded(query()))).toEqual(answer);
    expect(sparql.queries).toEqual([]);
  });

  test('is refused by the lowering, for a store that skips the answer', () => {
    expect(() => lower(decoded(query()))).toThrow(/no subject/);
  });
});

describe.each([
  ['a select', () => P.select((p: any) => p.name).for(getQueryContext('unset126')), null],
  ['a count', () => P.select().for(getQueryContext('unset126')).toCount(), 0],
  ['an ask', () => P.select().for(getQueryContext('unset126'))._toAsk(), false],
] as [string, () => any, null | 0 | false][])('%s of a query context that is not set', (_name, query, answer) => {
  test('is refused by a store, naming the context: the setup is wrong, and an empty answer would hide it', async () => {
    for (const store of [sparql, memory]) {
      await expect(store.readQuery(decoded(query()))).rejects.toThrow(/context.*unset126|unset126.*context/i);
      await expect(resolveRead(store, decoded(query()))).rejects.toThrow(/unset126/);
      LinkedStorage.setDefaultDataset(store);
      await expect(LinkedStorage.readQuery(decoded(query()))).rejects.toThrow(/unset126/);
    }
    expect(sparql.queries).toEqual([]);
  });

  test('is empty for the app that runs it, which may set the context later', async () => {
    expect(await query().exec(sparql)).toEqual(answer);
    expect(await query().exec(memory)).toEqual(answer);
    expect(sparql.queries).toEqual([]);
  });
});

test('a grouped select has no subject: neither the builder nor an envelope takes nobody', () => {
  const grouped = P.select((p: any) => ({hobby: p.hobby, n: p.friends.size()}));
  expect(() => grouped.for(null).groupBy('hobby')).toThrow(/groupBy/);
  expect(() => fromJSON({...JSON.parse(JSON.stringify(grouped.groupBy('hobby'))), nullSubject: true})).toThrow(/nullSubject/);
});

describe('an empty list of targets', () => {
  const all = () => P.select((p: any) => p.name);
  const store = () => ({supports: ['ask'], readQuery: async () => { throw new Error('asked'); }}) as any;

  test('is written so that a reader that skips an empty `subjects` reads nobody too', () => {
    for (const query of [all().forAll([]), all().forAll([]).toCount(), all().forAll([])._toAsk()]) {
      const json = JSON.parse(JSON.stringify(query));
      expect(json).toMatchObject({subjects: [], nullSubject: true});
      expect(json.one).toBeUndefined();
      expect(JSON.parse(JSON.stringify(fromJSON(json)))).toEqual(json);
      const {nullSubject, ...bare} = json;
      expect(JSON.parse(JSON.stringify(fromJSON(bare)))).toEqual(json);
    }
  });

  test('is replaced by a later target, and replaces an earlier one', async () => {
    const one = {name: 'Moa', ...node('ann')};
    expect(await all().forAll([]).forAll().exec(sparql)).toEqual([one]);
    expect(await all().forAll([]).forAll([node('ann')]).exec(sparql)).toEqual([one]);
    expect(await all().forAll([]).for(node('ann')).exec(sparql)).toEqual(one);
    expect(await all().for(node('ann')).forAll([]).exec(store())).toEqual([]);
    expect(await all().for(null).forAll([]).exec(store())).toEqual([]);
    expect(await all().forAll([]).for(null).exec(store())).toBeNull();
    expect(await all().forAll([]).count(store())).toBe(0);
    expect(await all().forAll([]).exists(store())).toBe(false);
  });

  test('reaches no store in a transaction', async () => {
    LinkedStorage.setDefaultDataset(sparql);
    const tx = LinkedStorage.begin();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await all().forAll([]).exec(tx)).toEqual([]);
    expect(await tx.readQuery(decoded(all().forAll([])))).toEqual([]);
    expect(await tx.readQuery(decoded(all().forAll([]).toCount()))).toBe(0);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    await tx.commit();
    await expect(tx.readQuery(all().forAll([]))).rejects.toThrow(/was committed/);
  });

  test('is a live query of its own, which a create does not refetch', async () => {
    LinkedStorage.setDefaultDataset(memory);
    for (const [query, nobody] of [[all().forAll([]), []], [all().forAll([]).toCount(), 0], [all().forAll([])._toAsk(), false], [P.select().for(null).toCount(), 0]] as const) {
      const live = (query as any).live();
      const everyone = all().live();
      try {
        expect(await live).toEqual(nobody);
        expect((await everyone).length).toBeGreaterThan(0);
        await P.create({name: 'New'});
        await new Promise((done) => setTimeout(done, 20));
        expect(live.state.data).toEqual(nobody);
      } finally {
        live.close();
        everyone.close();
      }
    }
  });
});
