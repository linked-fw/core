import {AsyncLocalStorage} from 'node:async_hooks';
import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {getQueryContext, scopeQueryContexts, setQueryContext, subscribeQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {fillKnownQueryContexts, fillQueryContexts, fillReceivedQueryContexts, InvalidQueryJSONError} from '../queries/ContextRef';
import {linkedPackage} from '../utils/Package';
import {graphs} from '../ontologies/graphs';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {LinkedStorage} from '../utils/LinkedStorage';
import {WIRE_VERSION} from '../queries/wireVersion';
import {fromJSON} from '../queries/fromJSON';
import {AskBuilder} from '../queries/AskBuilder';
import {TriplesBuilder} from '../queries/TriplesBuilder';
import {Expr} from '../expressions/Expr';
import {resetLiveQueryStore} from '../live/LiveQueryStore';
import {splitQuery} from '../live/keys';
import {mutationEffects, queryDependencies} from '../queries/queryDependencies';

/** Where a query context gets its value: in the process that knows it, before the store that runs the query. */
const {linkedShape} = linkedPackage('query-context-values-test');
const NS = 'http://example.org/qcv/';
const ex = (term: string) => ({id: `${NS}${term}`});

@linkedShape
class Person extends Shape {
  static targetClass = ex('Person');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('note'), maxCount: 1}) get note(): string { return ''; }
  @objectProperty({path: ex('best'), shape: Person, maxCount: 1}) get best(): Person { return null; }
  @objectProperty({path: ex('friend'), shape: Person}) get friends(): Person[] { return []; }
}

const P = Person as any;
/** A query keeps the reference, so one for the whole file is right. */
const me = getQueryContext('who', Person) as any;
type Request = {user?: string};
const requests = new AsyncLocalStorage<Request | undefined>();
const as = <T>(user: string | undefined, run: () => Promise<T>): Promise<T> => requests.run({user}, run);
const outside = <T>(run: () => T): T => requests.run(undefined, run);
const pause = (ms = 2) => new Promise((r) => setTimeout(r, ms));

const seeded = () => {
  const store = new OxigraphStore();
  const person = (id: string, values: Record<string, any>) => store.add(ex(id).id, ex('Person').id, Object.fromEntries(
    Object.entries({name: id, ...values}).map(([key, value]) => [ex(key).id, value])));
  person('ann', {best: ex('bob'), friend: [ex('bob'), ex('cat')]});
  person('bob', {best: ex('cat'), friend: [ex('cat')]});
  person('cat', {friend: [ex('ann')]});
  return store;
};
let store: OxigraphStore;
beforeEach(() => { store = seeded(); });
const names = (rows: any) => rows && rows.map((r: any) => r.name).sort();

const whoAsks = () => { const user = requests.getStore()?.user; return user && ex(user); };
/** This process works for several users, and says who each is with a function. */
const hosting = (ask: any = whoAsks) => {
  scopeQueryContexts(() => requests.getStore());
  setQueryContext('who', ask, Person);
};
afterEach(() => {
  scopeQueryContexts(() => undefined);
  for (const name of ['who', 'sc-own', 'sc-second', 'boot']) setQueryContext(name, undefined);
  scopeQueryContexts(undefined as any);
  jest.restoreAllMocks();
});

/** What a process does with a query it received. */
const answer = async (json: any): Promise<any> => {
  const query = fromJSON((await fillReceivedQueryContexts(json)) as any) as any;
  return query.exec(store);
};
/** A store that passes queries on, as JSON, to another process. */
class Remote {
  readonly supports = ['ask', 'groupBy', 'min', 'max'] as any;
  sent: any[] = [];
  constructor(private readonly receive: (json: any) => Promise<any>) {}
  private send = (query: any) => {
    const json = JSON.parse(JSON.stringify(query));
    this.sent.push(json);
    return this.receive(json);
  };
  readQuery = this.send;
  createQuery = this.send;
  updateQuery = this.send;
  deleteQuery = this.send;
}

const card = {query: P.select((p: any) => ({name: p.name, theirs: me.best.name})), fields: undefined as any};
card.fields = card.query.fields();

/** Every place a query can use one, and the answer for ann. */
const reads: [string, () => any, unknown][] = [
  ['as the subject', () => P.select((p: any) => p.name).for(me), {id: ex('ann').id, name: 'ann'}],
  ['among the subjects', () => P.select((p: any) => p.name).forAll([me, ex('cat')]), ['ann', 'cat']],
  ['in a condition', () => P.select((p: any) => p.name).where((p: any) => p.friends.some((f: any) => f.equals(me))), ['cat']],
  ['a path in a condition', () => P.select((p: any) => p.name).where((p: any) => p.name.equals(me.best.name)), ['bob']],
  ['a quantifier', () => P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p))), ['bob', 'cat']],
  ['the query of a preloaded component', () => P.select((p: any) => [p.name, p.best.preloadFor(card)]).for(ex('bob')),
    {id: ex('bob').id, name: 'bob', best: {id: ex('cat').id, name: 'cat', theirs: 'bob'}}],
  ['a field', () => P.select((p: any) => ({name: p.name, theirs: me.best.name})).for(ex('cat')), {id: ex('cat').id, name: 'cat', theirs: 'bob'}],
];

const all = () => P.select((p: any) => [p.name, p.note, p.friends.size()]).exec(store);

describe.each([
  ['run where the value is known', (user: string | undefined, build: () => any) => as(user, () => build().exec(store))],
  ['sent on to where it is known', (user: string | undefined, build: () => any) => outside(() => {
    setQueryContext('who', undefined); // here nobody ever set it
    return build().exec(new Remote((json) => {
      expect(JSON.stringify(json)).toContain('{"@ctx":"who"');
      return as(user, () => { setQueryContext('who', whoAsks, Person); return answer(json); });
    }));
  })],
  ['sent on by who knows it', (user: string | undefined, build: () => any) =>
    as(user, () => build().exec(new Remote((json) => outside(() => {
      expect(JSON.stringify(json)).not.toContain('@ctx');
      return answer(json);
    }))))],
] as [string, (user: string | undefined, build: () => any) => Promise<any>][])('a query %s', (_name, run) => {
  beforeEach(() => hosting());
  const sorted = (rows: any) => (Array.isArray(rows) ? names(rows) : rows);

  test.each(reads)('%s', async (_where, build, expected) => {
    expect(sorted(await run('ann', build))).toEqual(expected);
  });

  test('two users at the same time', async () => {
    const mine = () => P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p)));
    expect((await Promise.all(['ann', 'bob', undefined].map((user) => run(user, mine)))).map(names)).toEqual([['bob', 'cat'], ['cat'], null]);
  });

  test('writes', async () => {
    const note = async (id: string) => (await P.select((p: any) => p.note).for(ex(id)).exec(store))?.note ?? null;
    await run('ann', () => P.update({note: 'x'}).for(me));
    expect([await note('ann'), await note('bob')]).toEqual(['x', null]);
    await run('ann', () => P.update({note: 'y'}).where((p: any) => p.name.equals(me.best.name)));
    expect([await note('ann'), await note('bob')]).toEqual(['x', 'y']);
    await run('ann', () => P.update({friends: {remove: [me]}}).for(ex('cat')));
    expect(await P.select().where((p: any) => p.friends.some((f: any) => f.equals(ex('ann')))).exec(store)).toEqual([]);
    await run('ann', () => P.update({friends: {add: [me]}, best: me}).for(ex('cat')));
    expect(await P.select((p: any) => ({best: p.best.name, n: p.friends.size()})).for(ex('cat')).exec(store)).toMatchObject({best: {id: ex('ann').id}, n: 1});
    await run('cat', () => P.delete(me));
    expect(names(await P.select((p: any) => p.name).exec(store))).toEqual(['ann', 'bob']);
  });

  test('that nobody has a value for: a select has no answer, a node nobody knows is not there, all else is refused', async () => {
    const before = await all();
    for (const [, build] of reads) expect(await run(undefined, build)).toBeNull();
    expect(await run(undefined, () => P.select((p: any) => ({name: p.name, n: Expr.count()})).where((p: any) => p.equals(me)).groupBy('name'))).toBeNull();
    expect(await run(undefined, () => P.select().for(me).toCount())).toBe(0);
    expect(await run(undefined, () => AskBuilder.forNode(me))).toBe(false);
    for (const refused of [
      () => P.select().forAll([me]).toCount(), () => P.select().where((p: any) => p.equals(me)).toCount(),
      () => P.update({note: 'x'}).for(me), () => P.update({note: 'x'}).where((p: any) => p.equals(me).not()),
      () => P.update({friends: {remove: [me]}}).for(ex('cat')), () => P.update({best: me}).for(ex('cat')),
      () => P.delete(me), () => P.delete().where((p: any) => p.equals(me).not()),
    ]) await expect(run(undefined, refused)).rejects.toThrow(UnresolvedContextError);
    expect(await all()).toEqual(before);
  });
});

describe('a store that runs the query', () => {
  test('asks its database nothing while a context has no value', async () => {
    const asked = [jest.spyOn(store as any, 'executeSparqlSelect'), jest.spyOn(store as any, 'executeSparqlUpdate')];
    for (const target of [store, new InMemoryDataset()]) {
      for (const [, build] of reads) expect(await build().exec(target)).toBeNull();
      await expect(P.update({note: 'x'}).for(me).exec(target)).rejects.toThrow(UnresolvedContextError);
      await expect(P.create({name: 'x', best: me}).exec(target)).rejects.toThrow(UnresolvedContextError);
      await expect(P.delete(me).exec(target)).rejects.toThrow(UnresolvedContextError);
    }
    for (const spy of asked) expect(spy).not.toHaveBeenCalled();
  });
});

describe('a function', () => {
  test('is asked when a query runs, once for each, and not for a query without it', async () => {
    let user = 'ann';
    const ask = jest.fn(async () => { await pause(); return ex(user); });
    setQueryContext('who', ask, Person);
    const query = P.select((p: any) => p.name).where((p: any) => p.equals(me).or(p.name.equals(me.best.name)));
    expect(ask).not.toHaveBeenCalled();
    expect(names(await query.exec(store))).toEqual(['ann', 'bob']);
    expect(ask).toHaveBeenCalledTimes(1);
    user = 'bob';
    expect(names(await query.exec(store))).toEqual(['bob', 'cat']);
    expect(ask).toHaveBeenCalledTimes(2);
    await P.select().exec(store);
    expect(ask).toHaveBeenCalledTimes(2);
    // Also when it knows none, and the query goes through a router.
    const none = jest.fn(() => null);
    setQueryContext('who', none, Person);
    LinkedStorage.setDefaultDataset(store as any);
    await query;
    expect(none).toHaveBeenCalledTimes(1);
  });

  test('is typed, and gives its shape to the paths', () => {
    setQueryContext('who', (): string | undefined => undefined, Person);
    const user = getQueryContext<Person>('who');
    Person.select((p) => p.name).where((p) => p.name.equals(user.best.name));
    expect(() => user.id).toThrow(/given by a function.*no id to read/);
    // @ts-expect-error not a property of Person
    expect(() => user.salary).toThrow(/salary/);
  });

  test('that fails, fails the query with its own error', async () => {
    const cause = new Error('auth is down');
    setQueryContext('who', async () => { throw cause; }, Person);
    expect(await P.select().for(me).exec(store).catch((error: any) => error.cause)).toBe(cause);
    for (const run of [() => P.select().for(me).count(store), () => P.update({note: 'x'}).for(me).exec(store)]) await expect(run()).rejects.toBe(cause);
  });

  test.each([[{name: 'ann'}, /without an id/], ['ann', /absolute IRI/], ['http://x/a> ?p ?o', /absolute IRI/], [{id: 'ann b'}, /absolute IRI/], [5, /without an id/]])(
    'that answers %j is an error, before the store is asked', async (value, message) => {
      setQueryContext('who', () => value, Person);
      const run = jest.spyOn(store, 'readQuery');
      await expect(P.select().for(me).count(store)).rejects.toThrow(message);
      expect(run).not.toHaveBeenCalled();
    });

  test.each([[null], [undefined], [''], [{id: ''}]])('that answers %j knows none', async (value) => {
    setQueryContext('who', () => value, Person);
    expect(await P.select().for(me).exec(store)).toBeNull();
    await expect(P.update({note: 'x'}).for(me).exec(store)).rejects.toThrow(UnresolvedContextError);
  });

  test('may answer another context, given by a function too, and query with one', async () => {
    setQueryContext('who', () => getQueryContext('sc-own') as any, Person);
    expect(await P.select().for(me).exec(store)).toBeNull();
    for (const value of [ex('cat'), async () => ex('cat')]) {
      setQueryContext('sc-own', value, Person);
      expect(await P.select((p: any) => p.name).for(me).exec(store)).toMatchObject({name: 'cat'});
    }
    setQueryContext('sc-second', async () => (await P.select((p: any) => p.friends).for(me).exec(store)).friends[0], Person);
    expect(await P.select((p: any) => p.name).for(getQueryContext('sc-second')).exec(store)).toMatchObject({name: 'ann'});
    setQueryContext('sc-own', () => getQueryContext('who') as any, Person);
    await expect(P.select().for(me).count(store)).rejects.toThrow(/"who", "sc-own", "who" answer each other/);
  });

  test('is given to another name with its context', async () => {
    setQueryContext('who', async () => ex('ann'), Person);
    setQueryContext('sc-own', me);
    setQueryContext('who', null);
    expect(await P.select((p: any) => ({name: p.name, best: (getQueryContext('sc-own') as any).best.name})).for(getQueryContext('sc-own')).exec(store)).toMatchObject({name: 'ann', best: 'bob'});
    setQueryContext('sc-own', me);
    await expect(P.delete(getQueryContext('sc-own')).exec(new Remote(async () => null))).rejects.toThrow(UnresolvedContextError);
    expect(() => setQueryContext('sc-own', getQueryContext('boot'))).toThrow(/"boot" is not set, so there is nothing to give "sc-own"/);
  });

  test.each([[null], [undefined], ['no']])('that throws %j, which is no error, fails with one', async (thrown) => {
    setQueryContext('who', () => { throw thrown; }, Person);
    for (const run of [() => P.select().for(me).exec(store), () => P.update({note: 'x'}).for(me).exec(store)]) await expect(run()).rejects.toThrow(/function of the query context "who" threw/);
  });

  test('that is slow fails nobody, however many wait: it is said once', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    setQueryContext('who', async () => { await pause(300); return ex('ann'); }, Person);
    const remote = new Remote(async () => 1);
    const answers = await Promise.all(Array.from({length: 10_050}, () => P.select().for(me).count(remote)));
    expect(answers.every((count) => count === 1)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/slow, or it waits for a query that uses this context itself/);
  }, 60_000);

  test('is asked for a write that names its graph, and for one in a transaction', async () => {
    const ask = jest.fn(whoAsks);
    hosting(ask);
    await as('ann', () => P.update({note: 'x'}).for(me).into(graphs.default).exec(store));
    expect(await P.select((p: any) => p.note).for(ex('ann')).exec(store)).toMatchObject({note: 'x'});
    LinkedStorage.setDefaultDataset(store as any);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await as('ann', () => LinkedStorage.transaction(async (tx) => {
      expect(await P.select((p: any) => p.name).for(me).exec(tx)).toMatchObject({name: 'ann'});
      await P.update({note: 'tx'}).for(me).exec(tx);
    }));
    expect(ask).toHaveBeenCalledTimes(3);
    expect(await P.select((p: any) => p.note).for(ex('ann')).exec(store)).toMatchObject({note: 'tx'});
  });
});

describe('what a name can be', () => {
  const queries: [string, () => any, unknown][] = [
    ['a select', () => P.select((p: any) => p.name).for(me), null],
    ['a list', () => P.select((p: any) => p.name).where((p: any) => p.best.equals(me)), null],
    ['a count', () => P.select().for(me).toCount(), 0],
    ['an exists', () => AskBuilder.forNode(me), false],
    ['an update', () => P.update({note: 'x'}).for(me), 'refused'],
    ['a value', () => P.update({best: me}).for(ex('cat')), 'refused'],
    ['a delete', () => P.delete(me), 'refused'],
  ];
  const run = (query: any, to?: any) => query.exec(to).catch((error: any) => { expect(error).toBeInstanceOf(UnresolvedContextError); return 'refused'; });

  test.each([
    ['null', () => setQueryContext('who', null)],
    ['a function that answers null', () => setQueryContext('who', async () => null, Person)],
    ['a function that answers undefined', () => setQueryContext('who', () => undefined, Person)],
    ['a plain node of the process, in work for one of several users', () => { hosting(ex('cat')); requests.enterWith({}); }],
  ] as [string, () => void][])('nobody: %s. Nothing is sent on', async (_name, set) => {
    await outside(async () => {
      set();
      const remote = new Remote(async () => 'an answer about the account of the sender');
      for (const [, build, expected] of queries) expect(await run(build(), remote)).toEqual(expected);
      expect(remote.sent).toEqual([]);
    });
  });

  test.each([
    ['never set', () => undefined],
    ['undefined', () => { setQueryContext('who', ex('ann'), Person); setQueryContext('who', undefined); }],
    ['undefined in a piece of work, whatever the process has', () => { hosting(); requests.enterWith({user: 'ann'}); setQueryContext('who', undefined); }],
  ] as [string, () => void][])('not known here: %s. It travels on', async (_name, set) => {
    await outside(async () => {
      set();
      const remote = new Remote(async () => null);
      for (const build of [queries[0][1], queries[4][1], queries[6][1]]) await build().exec(remote);
      for (const json of remote.sent) expect(JSON.stringify(json)).toContain('{"@ctx":"who"}');
      expect(remote.sent.length).toBe(3);
    });
  });

  test('a store that is called directly fills in what is known here', async () => {
    const json = P.select((p: any) => p.name).where((p: any) => p.equals(me).or(p.equals(getQueryContext('boot')))).toJSON();
    setQueryContext('who', async () => ex('ann'), Person);
    expect(JSON.stringify(await fillKnownQueryContexts(json))).toBe(JSON.stringify(json).replace('{"@ctx":"who"}', JSON.stringify({'@id': ex('ann').id})));
    setQueryContext('boot', ex('cat'), Person);
    expect(JSON.stringify(await fillKnownQueryContexts(json))).not.toContain('@ctx');
    for (const nobody of [null, () => undefined]) {
      setQueryContext('who', nobody, Person);
      await expect(fillKnownQueryContexts(json)).rejects.toThrow(UnresolvedContextError);
    }
  });

  test('while there is no store at all, a read of it has the answer of nobody', async () => {
    const holder = (globalThis as any).__linkedQueryDispatch;
    const {current} = holder;
    holder.current = null;
    try {
      for (const value of [undefined, null]) {
        setQueryContext('who', value);
        for (const [, build, expected] of queries.slice(0, 4)) expect(await run(build())).toEqual(expected);
      }
      setQueryContext('who', () => ex('ann'), Person);
      for (const [, build] of queries.slice(0, 4)) await expect(build().exec()).rejects.toThrow(/^No query dispatch configured/);
    } finally {
      holder.current = current;
    }
  });
});

describe('a query that was received', () => {
  const nameOf = (context: string) => JSON.parse(JSON.stringify(P.select((p: any) => p.name).for(getQueryContext(context, Person))));
  const outcome = (run: Promise<any>) => run.then((value) => value?.name, (error) => `${error.name}: ${error.message}`);
  const refused = (context: string) => `UnresolvedContextError: Query context "${context}" is not set and could not be resolved at lowering time.`;

  test.each([
    ['a function', () => setQueryContext('who', async () => { await pause(); return whoAsks(); }, Person), () => undefined],
    ['what was set for the request, over a plain node of the process', () => setQueryContext('who', ex('cat'), Person), (user?: string) => user && setQueryContext('who', ex(user), Person)],
  ] as [string, () => void, (user?: string) => void][])('gets %s: two users and a signed-out one at the same time', async (_name, boot, begin) => {
    scopeQueryContexts(() => requests.getStore());
    boot();
    const handle = (user?: string) => as(user, async () => {
      begin(user);
      await pause();
      return outcome(answer(nameOf('who')));
    });
    expect(await Promise.all([handle('ann'), handle(), handle('bob'), handle()])).toEqual(['ann', refused('who'), 'bob', refused('who')]);
  });

  test('never gets a plain node of the process: as if the name was not set, with or without a scope', async () => {
    const boot = () => { for (const name of ['boot', 'who']) setQueryContext(name, ex('cat'), Person); setQueryContext('sc-own', () => null, Person); };
    boot();
    for (const context of ['boot', 'sc-own', 'sc-second', 'toString']) expect(await outcome(fillReceivedQueryContexts(nameOf(context)))).toBe(refused(context));
    hosting();
    await as(undefined, async () => {
      for (const context of ['boot', 'who', 'sc-own', 'sc-second']) expect(await outcome(fillReceivedQueryContexts(nameOf(context)))).toBe(refused(context));
      // Nor does the store fall back to it, for a receiver that forgot to fill the query in.
      expect(await (fromJSON(nameOf('boot')) as any).exec(store)).toBeNull();
      for (const run of [() => store.readQuery(fromJSON(nameOf('boot')) as any), () => P.delete(getQueryContext('boot')).exec(store)]) expect(await outcome(run() as any)).toBe(refused('boot'));
      expect(() => fillQueryContexts(nameOf('boot'))).toThrow(refused('boot').slice(24));
    });
    // The queries of the process itself do use it.
    expect(await P.select((p: any) => p.name).for(getQueryContext('boot')).exec(store)).toMatchObject({name: 'cat'});
  });

  test('gets the form of each place, and a malformed reference is an error of its own', async () => {
    hosting();
    const json = (query: any) => as('ann', () => fillReceivedQueryContexts(JSON.parse(JSON.stringify(query))));
    const ann = ex('ann').id;
    expect(await json(P.select().for(me))).toMatchObject({subject: ann});
    expect(await json(P.select().forAll([me, ex('cat')]))).toMatchObject({subjects: [ann, ex('cat').id]});
    expect(await json(P.select().forAll([me]).toCount())).toMatchObject({subjects: [ann]});
    expect(await json(P.update({friends: {add: [me], remove: [me, ex('cat')]}}).for(me)))
      .toMatchObject({targetId: ann, data: {friends: {'@add': [{'@id': ann}], '@remove': [ann, ex('cat').id]}}});
    expect(await json(P.select().where((p: any) => p.name.equals(me.best.name)))).toMatchObject({where: {name: {'@id': ann, '@path': 'best.name'}}});
    const plain = {v: WIRE_VERSION, shape: Person.shape.id};
    expect(await fillReceivedQueryContexts(plain)).toBe(plain);
    const malformed = [5, null, ['me'], {}, ''].map((name) => ({'@ctx': name}));
    for (const node of [...malformed, {'@ctx': 'who', more: 1}, {'@ctx': 'who', '@id': ex('cat').id, '@path': 'name'}] as any[]) {
      for (const query of [{...plain, subject: node}, {...plain, subjects: [node]}, {...plain, where: {name: node}}]) {
        await expect(json(query)).rejects.toThrow(InvalidQueryJSONError);
        expect(() => fromJSON(query)).toThrow();
      }
    }
    await expect(json({...plain, subject: {'@ctx': 'who', '@path': 'best'}})).rejects.toThrow(InvalidQueryJSONError);
    expect(() => fromJSON({...plain, subject: 5} as any)).toThrow(InvalidQueryJSONError);
  });

  test('a reference among subjects and removed nodes is read back', () => {
    for (const query of [P.select().forAll([me, ex('cat')]), P.select().forAll([me]).toCount(), P.update({friends: {remove: [me]}}).for(ex('cat'))]) {
      const json = JSON.parse(JSON.stringify(query));
      expect(JSON.stringify(json)).toContain('[{"@ctx":"who"}');
      expect(JSON.parse(JSON.stringify(fromJSON(json)))).toEqual(json);
    }
  });
});

describe('setQueryContext in one piece of work of several', () => {
  const own = () => getQueryContext('sc-own').id;

  test('holds for that one alone, which does not see a plain node of the process either', async () => {
    hosting();
    const heard: string[] = [];
    const stop = subscribeQueryContext((name) => heard.push(name));
    setQueryContext('sc-own', ex('cat'), Person);
    const query = P.select((p: any) => p.name).where((p: any) => p.equals(getQueryContext('sc-own')));
    const run = (user: string) => as(user, async () => {
      expect(own()).toBeUndefined();
      setQueryContext('sc-own', ex(user), Person);
      await new Promise((r) => setTimeout(r, 2));
      expect(own()).toBe(ex(user).id);
      return names(await query.exec(store));
    });
    expect(await Promise.all([run('ann'), run('bob')])).toEqual([['ann'], ['bob']]);
    await as('ann', async () => { setQueryContext('sc-own', null); expect(own()).toBeUndefined(); expect(await query.exec(store)).toBeNull(); });
    expect(own()).toBe(ex('cat').id);
    stop();
    expect(heard).toEqual(['sc-own']);
  });

  test('counts for a query that earlier work made', async () => {
    hosting();
    const own = () => getQueryContext('sc-own', Person) as any;
    const made = await as('ann', async () => {
      setQueryContext('sc-own', ex('ann'), Person);
      return {
        one: P.select((p: any) => p.name).for(own()), several: P.select((p: any) => p.name).forAll([own()]), cast: P.select((p: any) => p.name).for(own().as(Person)),
        count: P.select().for(own()).toCount(), ask: AskBuilder.forNode(own()),
        update: P.update({note: 'x'}).for(own()), upsert: P.upsert({note: 'z'}).for(own()), remove: P.update({friends: {remove: [own()]}}).for(ex('cat')), delete: P.delete(own()),
      };
    });
    const notes = () => P.select((p: any) => ({name: p.name, note: p.note})).exec(store);
    await as('bob', async () => {
      setQueryContext('sc-own', ex('bob'), Person);
      expect(await made.one.exec(store)).toMatchObject({name: 'bob'});
      expect(await made.cast.exec(store)).toMatchObject({name: 'bob'});
      expect(names(await made.several.exec(store))).toEqual(['bob']);
      await made.update.exec(store);
      expect((await notes()).filter((p: any) => p.note).map((p: any) => p.name)).toEqual(['bob']);
      await made.remove.exec(store);
      expect(await P.select((p: any) => p.friends.size()).for(ex('cat')).exec(store)).toMatchObject({friends: 1});
      await made.upsert.exec(store);
      await made.delete.exec(store);
      expect(names(await P.select((p: any) => p.name).exec(store))).toEqual(['ann', 'cat']);
      expect([await made.count.exec(store), await made.ask.exec(store)]).toEqual([0, false]);
    });
    await as(undefined, async () => {
      expect([await made.one.exec(store), await made.several.exec(store), await made.count.exec(store)]).toEqual([null, null, 0]);
      for (const write of [made.update, made.upsert, made.remove, made.delete]) await expect(write.exec(store)).rejects.toThrow(UnresolvedContextError);
    });
  });

  test('a read of triples takes no context, whose value it would keep', () => {
    setQueryContext('sc-own', ex('ann'), Person);
    const own = getQueryContext('sc-own') as any;
    for (const read of [() => TriplesBuilder.forNode(own), () => TriplesBuilder.toNode(own), () => TriplesBuilder.toNode([own])]) expect(read).toThrow(/query context/);
    expect(() => TriplesBuilder.forNode({id: own.id})).not.toThrow();
  });

  test('takes the value of another context, and leaves that one its name', () => {
    setQueryContext('sc-own', ex('cat'), Person);
    const node = {...ex('bob')};
    const shaped = new (Person as any)(ex('ann').id);
    for (const value of [getQueryContext('sc-own'), shaped, node]) {
      setQueryContext('sc-second', value, Person);
      expect(getQueryContext('sc-second').id).toBe((value as any).id);
      expect(JSON.stringify(P.select().for(getQueryContext('sc-own')))).toContain('{"@ctx":"sc-own"}');
      expect(JSON.stringify(P.select().for(getQueryContext('sc-second')))).toContain('{"@ctx":"sc-second"}');
    }
    expect(Object.keys(shaped)).toEqual(['id']);
    expect(getQueryContext('sc-own').id).toBe(ex('cat').id);
    setQueryContext('sc-second', null);
  });

  test('without a scope is as it was', () => {
    setQueryContext('sc-own', ex('cat'), Person);
    expect(own()).toBe(ex('cat').id);
    setQueryContext('sc-own', null);
    expect(own()).toBeUndefined();
  });
});

describe('live queries', () => {
  let user: string | undefined;
  let remote: Remote;
  const settle = () => new Promise((r) => setTimeout(r, 10));
  // This process does not know who asks. The other one does.
  beforeEach(() => {
    user = 'ann';
    remote = new Remote(async (json) => {
      const now = user;
      await pause(1);
      const query = fromJSON(fillQueryContexts(json, () => now && ex(now).id)) as any;
      return query.__queryKind === 'update' ? store.updateQuery(query) : query.__queryKind === 'create' ? store.createQuery(query) : store.readQuery(query);
    });
    LinkedStorage.setDefaultDataset(remote as any);
    resetLiveQueryStore();
  });

  test('drop what they have when they are told, about a name that was never set here, and run again', async () => {
    const seen: any[] = [];
    const live = P.select((p: any) => p.name).for(me).live((s: any) => seen.push([s.status, s.data?.name]));
    await settle();
    expect(seen).toEqual([['success', 'ann']]);
    seen.length = 0;
    user = 'bob';
    setQueryContext('who', undefined);
    expect(live.state.data).toBeUndefined();
    await settle();
    expect(seen).toEqual([['pending', undefined], ['success', 'bob']]);
    user = undefined;
    setQueryContext('who', undefined);
    await settle();
    expect([live.state.status, live.state.data]).toEqual(['pending', undefined]);
    user = 'cat';
    setQueryContext('who', undefined);
    await settle();
    expect(live.state).toMatchObject({status: 'success', data: {name: 'cat'}});
  });

  test('do not hand the answer of one user to the next, also one that nobody watches or that comes late', async () => {
    const list = () => P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p)));
    const first = list().live(() => undefined);
    await settle();
    expect(names(first.state.data)).toEqual(['bob', 'cat']);
    first.close();
    const late = list().limit(5).live(() => undefined); // asked as ann, answered after the login
    user = 'bob';
    setQueryContext('who', undefined);
    expect(list().live(() => undefined).state.data).toBeUndefined();
    await settle();
    expect(names(late.state.data)).toEqual(['cat']);
    expect(names(list().live(() => undefined).state.data)).toEqual(['cat']);
  });

  test('drop what they have when a refetch finds that nobody is known any more', async () => {
    const live = P.select((p: any) => p.note).for(me).live(() => undefined);
    await settle();
    user = undefined; // and this process is not told
    await P.update({note: 'x'}).for(ex('ann'));
    await settle();
    expect([live.state.status, live.state.data]).toEqual(['pending', undefined]);
  });

  test('of nobody ask nothing, and ask again once the name is not known here', async () => {
    const live = P.select((p: any) => p.name).for(me).live(() => undefined);
    const list = P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p))).live(() => undefined);
    await settle();
    const sent = remote.sent.length;
    setQueryContext('who', null);
    await settle();
    expect([live.state.status, live.state.data, list.state.data]).toEqual(['pending', undefined, null]);
    expect(remote.sent.length).toBe(sent);
    user = 'bob';
    setQueryContext('who', undefined);
    await settle();
    expect([live.state.data.name, names(list.state.data)]).toEqual(['bob', ['cat']]);
  });

  test('that use none are left alone', async () => {
    const live = P.select((p: any) => p.name).live(() => undefined);
    await settle();
    const {data} = live.state;
    const sent = remote.sent.length;
    setQueryContext('who', undefined);
    await settle();
    expect(live.state.data).toBe(data);
    expect(remote.sent.length).toBe(sent);
  });

  test('run again after a write to what they read, also one to the same context', async () => {
    const mine = P.select((p: any) => p.note).for(me).live(() => undefined);
    const friends = P.select((p: any) => p.name).where((p: any) => p.note.equals(me.best.note)).live(() => undefined);
    await settle();
    await P.update({note: 'new'}).for(me);
    await settle();
    expect(mine.state.data).toMatchObject({note: 'new'});
    await P.update({note: 'new'}).for(ex('bob'));
    await settle();
    expect(names(friends.state.data)).toEqual(['ann', 'bob']);
  });

  test('match a write by the node, whichever of the two names it', async () => {
    const byId = P.select((p: any) => p.note).for(ex('ann')).live(() => undefined);
    const mine = P.select((p: any) => p.note).for(me).live(() => undefined);
    const listed = P.select((p: any) => p.note).forAll([me]).live(() => undefined);
    await settle();
    await P.update({note: 'a'}).for(me);
    await settle();
    expect([byId.state.data.note, mine.state.data.note, listed.state.data[0].note]).toEqual(['a', 'a', 'a']);
    await P.update({note: 'b'}).for(ex('ann'));
    await settle();
    expect([byId.state.data.note, mine.state.data.note, listed.state.data[0].note]).toEqual(['b', 'b', 'b']);
    const sent = remote.sent.length;
    await P.update({note: 'c'}).for(ex('cat'));
    await settle();
    // The write itself, and the list: the client knows of the other two that they are about ann.
    expect(remote.sent.length).toBe(sent + 2);
  });

  test('of a user that is not in the store yet, run again once it is', async () => {
    user = 'dan';
    const mine = P.select((p: any) => p.note).for(me).live(() => undefined);
    await settle();
    expect(mine.state.data).toBeNull();
    await P.create({name: 'dan', note: 'hi'}).withId(ex('dan').id);
    await settle();
    expect(mine.state.data).toMatchObject({note: 'hi'});
  });

  test('know what they read without the value', () => {
    const deps = queryDependencies(P.select((p: any) => p.name).where((p: any) => p.note.equals(me.best.note)));
    expect([...deps.filter]).toEqual(expect.arrayContaining([ex('best').id, ex('note').id]));
    expect(queryDependencies(P.select().for(me)).unbound).toBe(false);
    expect(mutationEffects(P.update({note: 'x'}).for(me)).ids).toBeUndefined();
    expect([...mutationEffects(P.update({note: 'x'}).for(ex('bob'))).ids!]).toEqual([ex('bob').id]);
    expect(splitQuery(P.select().forAll([me])).params.contextNames).toEqual(['who']);
    expect(me.id).toBeUndefined();
  });

  test('of a context of the client in a list follow its value', async () => {
    setQueryContext('sc-own', ex('ann'), Person);
    const listed = P.select((p: any) => [p.name, p.note]).forAll([getQueryContext('sc-own')]).live(() => undefined);
    await settle();
    expect(names(listed.state.data)).toEqual(['ann']);
    setQueryContext('sc-own', ex('dan'), Person);
    await settle();
    expect(listed.state.data).toEqual([]);
    await P.create({name: 'dan', note: 'hi'}).withId(ex('dan').id);
    await settle();
    expect(listed.state.data).toMatchObject([{name: 'dan', note: 'hi'}]);
  });

  test('ask a function again when it is set again, and show nothing of the value before', async () => {
    LinkedStorage.setDefaultDataset(store as any);
    setQueryContext('who', async () => ex('ann'), Person);
    const mine = P.select((p: any) => p.name).for(me).live(() => undefined);
    const list = P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p))).live(() => undefined);
    await settle();
    expect([mine.state.data.name, names(list.state.data)]).toEqual(['ann', ['bob', 'cat']]);
    setQueryContext('who', async () => ex('bob'), Person);
    expect([mine.state.data, list.state.data]).toEqual([undefined, undefined]);
    await settle();
    expect([mine.state.data.name, names(list.state.data)]).toEqual(['bob', ['cat']]);
    setQueryContext('who', ex('cat'), Person);
    expect([mine.state.data, list.state.data]).toEqual([undefined, undefined]);
    await settle();
    expect([mine.state.data.name, names(list.state.data)]).toEqual(['cat', ['ann']]);
  });

  test('take no context in a process that works for several users', async () => {
    hosting();
    LinkedStorage.setDefaultDataset(store as any);
    setQueryContext('sc-own', ex('cat'), Person);
    for (const context of [me, getQueryContext('sc-own')]) {
      const live = P.select((p: any) => p.name).for(context).live(() => undefined);
      await settle();
      expect(live.state.error?.message).toMatch(/works for several users/);
    }
  });
});
