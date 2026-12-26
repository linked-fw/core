import {beforeEach, describe, expect, test} from '@jest/globals';
import {Dog, Employee, Person} from '../test-helpers/query-fixtures';
import {OxigraphStore, type Value} from '../test-helpers/OxigraphStore';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {selectToSparql} from '../sparql/irToAlgebra';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';

/**
 * A path of an outer node in the callback of a quantifier, an inline filter or a sub-select is read
 * from that node, on an engine. It used to be written as a path of the member: a delete with
 * `p.friends.some((f) => f.name.equals(p.name))` matched every person with a named friend
 * (report 126, finding 15).
 */
const P = Person as any;
const PROP = 'https://example.org/props/';
const PERSON = 'https://example.org/types/Person';
const node = (name: string) => ({id: `linked://tmp/entities/${name}`});
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const where = (condition: (p: any) => unknown) => wire(P.select((p: any) => p.name).where(condition)).where;

type Row = {name?: string; hobby?: string; best?: string; friends?: string[]};
const PEOPLE: Record<string, Row> = {
  ann: {name: 'Moa', hobby: 'Chess', best: 'bob', friends: ['bob', 'moa']},
  bob: {name: 'Bob', hobby: 'Chess', best: 'moa', friends: ['ann', 'moa', 'cid']},
  cid: {name: 'Cid', friends: ['dee']},
  dee: {name: 'Cid', hobby: 'Go', best: 'cid', friends: ['cid', 'eve']},
  eve: {hobby: 'Go', friends: ['ann']},
  moa: {name: 'Moa', hobby: 'Go'},
};
const of = (id: string) => PEOPLE[id];
const friends = (id: string) => of(id).friends ?? [];
const name = (id: string) => of(id).name;
const best = (id: string) => of(id).best;
/** Two values are equal only when both are there. */
const same = (a?: unknown, b?: unknown) => a !== undefined && a === b;
const bestName = (id: string) => (best(id) ? name(best(id)!) : undefined);

let store: OxigraphStore;
beforeEach(() => {
  store = new OxigraphStore();
  for (const [id, {name, hobby, best, friends}] of Object.entries(PEOPLE)) {
    const values: Record<string, Value> = {};
    if (name) values[`${PROP}name`] = name;
    if (hobby) values[`${PROP}hobby`] = hobby;
    if (best) values[`${PROP}bestFriend`] = node(best);
    if (friends) values[`${PROP}hasFriend`] = friends.map(node) as Value;
    store.add(node(id).id, PERSON, values);
  }
});
const short = (value: unknown) => JSON.parse(JSON.stringify(value).replace(/linked:\/\/tmp\/entities\//g, ''));
const ids = async (query: any): Promise<string[]> => short(await query.exec(store)).map((row: {id: string}) => row.id).sort();

const conditions: [string, (p: any) => any, (id: string) => boolean][] = [
  ['in some', (p) => p.friends.some((f: any) => f.name.equals(p.name)), (p) => friends(p).some((f) => same(name(f), name(p)))],
  ['in every', (p) => p.friends.every((f: any) => f.name.equals(p.bestFriend.name)),
    (p) => friends(p).every((f) => same(name(f), bestName(p)))],
  ['in none, as the whole condition', (p) => p.friends.none(() => p.name.equals('Moa')),
    (p) => !friends(p).some(() => name(p) === 'Moa')],
  ['combined with a member condition', (p) => p.friends.some((f: any) => f.name.equals('Moa').and(p.hobby.equals('Chess'))),
    (p) => friends(p).some((f) => name(f) === 'Moa') && of(p).hobby === 'Chess'],
  ['or a member condition', (p) => p.friends.some((f: any) => f.name.equals('Cid').or(p.bestFriend.name.equals('Moa'))),
    (p) => friends(p).some((f) => name(f) === 'Cid' || bestName(p) === 'Moa')],
  ['negated', (p) => p.friends.some((f: any) => f.name.equals(p.name).not()), (p) => friends(p).some((f) => !same(name(f), name(p)))],
  ['negated, over several values', (p) => p.friends.some((f: any) => p.friends.name.equals(f.name).not()),
    (p) => friends(p).some((f) => !friends(p).some((g) => same(name(g), name(f))))],
  ['as an expression made outside', (p) => {
    const upper = p.name.ucase();
    return p.friends.some((f: any) => f.name.ucase().equals(upper));
  }, (p) => friends(p).some((f) => same(name(f), name(p)))],
  ['as the outer node itself', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.equals(p))),
    (p) => friends(p).some((f) => friends(f).includes(p))],
  ['through a cast of the outer node', (p) => p.friends.some((f: any) => f.name.equals(p.as(Employee).name)),
    (p) => friends(p).some((f) => same(name(f), name(p)))],
  ['as a count', (p) => p.friends.some((f: any) => f.friends.size().equals(p.friends.size())),
    (p) => friends(p).some((f) => friends(f).length === friends(p).length)],
  ['as a count two levels up', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.friends.size().equals(p.friends.size()))),
    (p) => friends(p).some((f) => friends(f).some((g) => friends(g).length === friends(p).length))],
  ['as a quantifier', (p) => p.friends.some((f: any) => p.friends.some((g: any) => g.bestFriend.equals(f))),
    (p) => friends(p).some((f) => friends(p).some((g) => best(g) === f))],
  ['chained to a quantifier', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals('X')).or(p.name.equals('Cid'))),
    (p) => friends(p).some(() => name(p) === 'Cid')],
  ['two levels up', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals(p.name))),
    (p) => friends(p).some((f) => friends(f).some((g) => same(name(g), name(p))))],
  ['one level up', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals(f.name))),
    (p) => friends(p).some((f) => friends(f).some((g) => same(name(g), name(f))))],
  ['as an expression instead of a callback', (p) => p.friends.some(p.name.equals('Moa')),
    (p) => friends(p).some(() => name(p) === 'Moa')],
  ['prebuilt, below another quantifier', (p) => {
    const chess = p.hobby.equals('Chess');
    return p.friends.some((f: any) => f.friends.some(chess));
  }, (p) => of(p).hobby === 'Chess' && friends(p).some((f) => friends(f).length > 0)],
  ['prebuilt as a quantifier', (p) => p.friends.some((f: any) => f.friends.none(p.friends.some((g: any) => g.name.equals('Cid')))),
    (p) => friends(p).some((f) => !(friends(f).length > 0 && friends(p).some((g) => name(g) === 'Cid')))],
  ['below a filter', (p) => p.friends.where((f: any) => f.hobby.equals(p.hobby)).some((f: any) => f.name.equals(p.name)),
    (p) => friends(p).some((f) => same(of(f).hobby, of(p).hobby) && same(name(f), name(p)))],
  ['below a filter on an earlier relation', (p) => p.friends.where((f: any) => f.hobby.equals('Go')).friends.some((g: any) => g.name.equals(p.name)),
    (p) => friends(p).filter((f) => of(f).hobby === 'Go').some((f) => friends(f).some((g) => same(name(g), name(p))))],
];

describe('a path of an outer node in a condition is that node\'s', () => {
  test.each(conditions)('%s', async (_name, condition, holds) => {
    const want = Object.keys(PEOPLE).filter(holds).sort();
    expect(await ids(P.select().where(condition))).toEqual(want);
    expect(await ids(fromJSON(wire(P.select().where(condition))))).toEqual(want);
    // A write reaches the same nodes.
    await DeleteBuilder.from(Person).where(condition as any).exec(store as any);
    expect(await ids(P.select())).toEqual(Object.keys(PEOPLE).filter((id) => !holds(id)).sort());
  });
});

describe('in an inline filter and a sub-select', () => {
  const rows = async (fields: (p: any) => any) => {
    const read = async (query: any) => Object.fromEntries(short(await query.exec(store)).map(({id, ...row}: any) => [id, row]));
    const answer = await read(P.select(fields));
    expect(await read(fromJSON(wire(P.select(fields))))).toEqual(answer);
    return answer;
  };
  const everyone = (value: (id: string) => unknown) => Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, value(id)]));
  const sorted = (list: any[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));

  test('a filter on a relation, and its size', async () => {
    const alike = (p: string) => friends(p).filter((f) => same(of(f).hobby, of(p).hobby)).sort();
    const filtered = (p: any) => p.friends.where((f: any) => f.hobby.equals(p.hobby));
    expect(await rows((p) => ({n: filtered(p).size()}))).toEqual(everyone((p) => ({n: alike(p).length})));
    expect(await rows((p) => ({n: filtered(p).size(), all: p.friends.size(), long: p.hobby.strlen()})))
      .toEqual(everyone((p) => ({n: alike(p).length, all: friends(p).length, long: of(p).hobby?.length ?? null})));
    const names = await rows((p) => filtered(p).select((f: any) => f.name));
    expect(Object.fromEntries(Object.entries<any>(names).map(([id, row]) => [id, row.friends.map((f: any) => f.id).sort()]))).toEqual(everyone(alike));
  });

  test('a size in a sub-select that is filtered by the outer node', async () => {
    const answer = await rows((p) => p.friends.select((f: any) => ({
      n: f.friends.where((g: any) => g.name.equals(p.name)).size(), all: f.friends.size(),
    })));
    for (const p of Object.keys(PEOPLE)) {
      expect(sorted(answer[p].friends)).toEqual([...friends(p)].sort().map((f) => ({
        id: f, n: friends(f).filter((g) => same(name(g), name(p))).length, all: friends(f).length,
      })));
    }
  });

  test('a filter on a literal', async () => {
    const answer = await rows((p) => ({own: p.hobby, best: p.name.where((n: any) => n.equals(p.bestFriend.name))}));
    for (const p of Object.keys(PEOPLE)) expect(answer[p].best ?? null).toEqual(same(name(p), bestName(p)) ? name(p) : null);
  });

  test('as fields of a sub-select', async () => {
    const answer = await rows((p) => p.friends.select((f: any) => ({n: f.name, outer: p.name, more: f.name.strlen().plus(p.friends.size()), both: f.name.concat(p.name)})));
    for (const p of Object.keys(PEOPLE)) {
      expect(sorted(answer[p].friends)).toEqual([...friends(p)].sort().map((f) => ({
        id: f, n: name(f) ?? null, outer: name(p) ?? null, more: name(f) ? name(f)!.length + friends(p).length : null, both: name(f) && name(p) ? `${name(f)}${name(p)}` : null,
      })));
    }
    // A set of the outer node has no place in a member.
    expect(() => wire(P.select((p: any) => p.friends.select(() => ({n: p.friends.size()}))))).toThrow(/next to the nested select/);
  });
});

describe('what the member callback may still use', () => {
  test('its own paths, casts and nested quantifiers', () => {
    expect(where((p) => p.friends.some((f: any) => f.name.equals(f.hobby)))).toEqual({
      'friends.some': {name: {'@path': 'hobby'}},
    });
    expect(where((p) => p.friends.some((f: any) => f.as(Employee).name.equals(f.hobby)))).toBeDefined();
    expect(where((p) => p.pets.as(Dog).some((d: any) => d.guardDogLevel.gt(2)))).toEqual({
      'pets.as(Dog).some': {guardDogLevel: {'>': 2}},
    });
    expect(where((p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals('X')).and(f.name.equals('Y')))))
      .toEqual({'friends.some': {and: [{'friends.some': {name: 'X'}}, {name: 'Y'}]}});
  });

  test('the query context, and the outer node beside the quantifier', () => {
    setQueryContext('outerPathUser', {id: 'urn:u'}, Person);
    const user = getQueryContext('outerPathUser') as any;
    expect(where((p) => p.friends.some((f: any) => f.name.equals(user.name)))).toBeDefined();
    expect(where((p) => p.friends.some((f: any) => f.equals(user)).and(p.name.equals('Moa')))).toBeDefined();
  });

  test('a callback that failed leaves nothing behind for the next query', () => {
    expect(() => where((p) => p.friends.some(() => { throw new Error('no'); }))).toThrow('no');
    expect(where((p) => p.friends.some((f: any) => f.name.equals('Moa')))).toEqual({'friends.some': {name: 'Moa'}});
  });
});

describe('a filtered size that is computed apart from the rows', () => {
  const beside = (filter: (g: any, p: any) => any) => selectToSparql(lower(P.select((p: any) => ({
    n: p.friends.where((f: any) => filter(f, p)).size(), long: p.name.strlen(),
  }))) as any).replace(/\s+/g, ' ');

  test('joins what its filter compares, and leaves no row for each member behind', () => {
    for (const filter of [
      (f: any, p: any) => f.hobby.equals(p.hobby),
      (f: any, p: any) => f.bestFriend.hobby.equals(p.hobby),
      (f: any, p: any) => f.bestFriend.hobby.equals(p.bestFriend.hobby),
    ]) {
      const text = beside(filter);
      expect(text.match(/hasFriend>/g)).toHaveLength(1);
      const [, counted] = /WHERE \{ (.*?) \} GROUP BY/.exec(text.slice(text.indexOf('{ SELECT')))!;
      expect(counted).not.toContain('OPTIONAL');
      expect(counted).not.toContain('EXISTS');
      expect(counted.match(/hobby>/g)).toHaveLength(2);
    }
  });

  test('and is right', async () => {
    const count = async (filter: (f: any, p: any) => any) => Object.fromEntries(short(await P.select((p: any) => ({
      n: p.friends.where((f: any) => filter(f, p)).size(), long: p.name.strlen(),
    })).exec(store)).map((row: any) => [row.id, row.n]));
    const want = (holds: (f: string, p: string) => boolean) =>
      Object.fromEntries(Object.keys(PEOPLE).map((p) => [p, friends(p).filter((f) => holds(f, p)).length]));
    const hobbyOfBest = (id: string) => (best(id) ? of(best(id)!).hobby : undefined);
    expect(await count((f, p) => f.hobby.equals(p.hobby))).toEqual(want((f, p) => same(of(f).hobby, of(p).hobby)));
    expect(await count((f, p) => f.bestFriend.hobby.equals(p.hobby))).toEqual(want((f, p) => same(hobbyOfBest(f), of(p).hobby)));
    expect(await count((f, p) => f.bestFriend.hobby.equals(p.bestFriend.hobby).not())).toEqual(want((f, p) => !same(hobbyOfBest(f), hobbyOfBest(p))));
    expect(await count((f, p) => f.bestFriend.name.equals('Moa').or(f.name.equals(p.name))))
      .toEqual(want((f, p) => bestName(f) === 'Moa' || same(name(f), name(p))));
    expect(await count((f, p) => p.friends.some((g: any) => g.bestFriend.equals(f)))).toEqual(want((f, p) => friends(p).some((g) => best(g) === f)));
  });
});
