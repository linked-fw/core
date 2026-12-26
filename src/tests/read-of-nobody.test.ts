import {beforeEach, describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {fromJSON} from '../queries/fromJSON';
import {getQueryContext} from '../queries/QueryContext';
import {AskBuilder} from '../queries/AskBuilder';
import {LinkedStorage} from '../utils/LinkedStorage';
import {lower} from '../queries/lower';
import {resolveRead} from '../queries/queryDispatch';

/**
 * A read of nobody (`.for(null)`), and one of a query context that is not set, as a server reads them:
 * decoded from JSON and handed to a dataset, without `exec()`.
 */
const P = Person as any;
const node = (id: string) => ({id: `linked://tmp/entities/${id}`});
const moa = (p: any) => p.name.equals('Moa');
const decoded = (query: any) => fromJSON(JSON.parse(JSON.stringify(query))) as any;

const reads: [string, () => any, null | 0 | false][] = [
  ['a select', () => P.select((p: any) => p.name).for(null), null],
  ['a select with a condition', () => P.select((p: any) => p.name).for(null).where(moa), null],
  ['a count', () => P.select().for(null).toCount(), 0],
  ['a count with a condition', () => P.select().for(null).where(moa).toCount(), 0],
  ['an ask', () => P.select().for(null)._toAsk(), false],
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
    expect(await sparql.readQuery(decoded(query()))).toBe(answer);
    expect(sparql.queries).toEqual([]);
    expect(await memory.readQuery(decoded(query()))).toBe(answer);
    expect(await query().exec(sparql)).toBe(answer);
    const asked: unknown[] = [];
    const store = {supports: ['ask'], readQuery: async (q: unknown) => asked.push(q)} as any;
    expect(await resolveRead(store, decoded(query()))).toBe(answer);
    expect(asked).toEqual([]);
    LinkedStorage.setDefaultDataset(sparql);
    expect(await LinkedStorage.readQuery(decoded(query()))).toBe(answer);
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
    expect(await query().exec(sparql)).toBe(answer);
    expect(await query().exec(memory)).toBe(answer);
    expect(sparql.queries).toEqual([]);
  });
});

test('a grouped select has no subject: neither the builder nor an envelope takes nobody', () => {
  const grouped = P.select((p: any) => ({hobby: p.hobby, n: p.friends.size()}));
  expect(() => grouped.for(null).groupBy('hobby')).toThrow(/groupBy/);
  expect(() => fromJSON({...JSON.parse(JSON.stringify(grouped.groupBy('hobby'))), nullSubject: true})).toThrow(/nullSubject/);
});
