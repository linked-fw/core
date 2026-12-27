import {AsyncLocalStorage} from 'node:async_hooks';
import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {contextState, getQueryContext, scopeQueryContexts, setQueryContext, subscribeQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {
  defineServerContext, fillServerContexts, provideServerContext, refreshServerContexts, UnknownServerContextError,
} from '../queries/serverContext';
import {linkedPackage} from '../utils/Package';
import {graphs} from '../ontologies/graphs';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {LinkedStorage} from '../utils/LinkedStorage';
import {WIRE_VERSION} from '../queries/wireVersion';
import {fromJSON} from '../queries/fromJSON';
import {fillQueryContexts} from '../queries/ContextRef';
import {readKindOf} from '../queries/readQuery';
import {Expr} from '../expressions/Expr';
import {getLiveQueryStore, resetLiveQueryStore} from '../live/LiveQueryStore';
import {splitQuery} from '../live/keys';
import {mutationEffects, queryDependencies} from '../queries/queryDependencies';

/** Query contexts whose value the server knows, for each request. */
const {linkedShape} = linkedPackage('server-contexts-test');
const NS = 'http://example.org/sc/';
const ex = (term: string) => ({id: `${NS}${term}`});

@linkedShape
class Person extends Shape {
  static targetClass = ex('Person');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('note'), maxCount: 1}) get note(): string { return ''; }
  @objectProperty({path: ex('best'), shape: Person, maxCount: 1}) get best(): Person { return null; }
  @objectProperty({path: ex('friend'), shape: Person}) get friends(): Person[] { return []; }
}
@linkedShape
class Team extends Shape {
  static targetClass = ex('Team');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
}

const P = Person as any;
const me = defineServerContext('sc-user', Person) as any;
type Request = {user?: string};
const requests = new AsyncLocalStorage<Request | undefined>();
const as = <T>(user: string | undefined, run: () => Promise<T>): Promise<T> => requests.run({user}, run);
const outside = <T>(run: () => T): T => requests.run(undefined, run);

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

/** A process that serves requests, with a provider. */
const serving = (provider: any = ({user}: Request) => user && ex(user)) => {
  scopeQueryContexts(() => requests.getStore());
  cleanup.push(provideServerContext(me, provider));
};
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
  delete contextState.currentRequest;
  setQueryContext('sc-own', null);
});

/** This process as two: `provide` and the requests are seen only by what runs in `inServer`. */
const inServer = new AsyncLocalStorage<boolean>();
const split = (provide: any) => {
  const context = contextState.server.get('sc-user')!;
  Object.defineProperty(context, 'provide', {configurable: true, get: () => (inServer.getStore() ? provide : undefined)});
  Object.defineProperty(contextState, 'currentRequest', {configurable: true, get: () => (inServer.getStore() ? () => requests.getStore() : undefined)});
  cleanup.push(() => { delete context.provide; delete contextState.currentRequest; });
};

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

describe('defining one', () => {
  test('gives what getQueryContext gives, by reference, with the properties of its shape', () => {
    const found = getQueryContext('sc-user') as any;
    for (const [, build] of reads) expect(JSON.stringify(build())).toContain('{"@ctx":"sc-user"');
    expect(JSON.stringify(P.select().where((p: any) => p.name.equals(found.best.name)))).toBe(JSON.stringify(P.select().where((p: any) => p.name.equals(me.best.name))));
    expect(me.id).toBeUndefined();
  });

  test('is typed by its shape', () => {
    const user = defineServerContext('sc-user', Person);
    Person.select((p) => p.name).where((p) => p.name.equals(user.best.name));
    Person.select((p) => p.name).for(user);
    cleanup.push(provideServerContext(user, (request: {id?: string}) => request.id));
    cleanup.push(provideServerContext(user, async ({session}) => session?.user));
    // @ts-expect-error not a property of Person
    expect(() => user.salary).toThrow(/salary/);
    // @ts-expect-error a provider answers a node, an IRI or nothing
    cleanup.push(provideServerContext(user, () => 5));
  });

  test('twice is one, with another shape an error', () => {
    const takeBack = provideServerContext(me, () => ex('ann'));
    const again = defineServerContext('sc-user', Person) as any;
    expect(JSON.stringify(P.select().for(again))).toBe(JSON.stringify(P.select().for(me)));
    expect(contextState.server.get('sc-user')!.provide).toBeDefined();
    takeBack();
    expect(contextState.server.get('sc-user')!.provide).toBeUndefined();
    expect(() => defineServerContext('sc-user', Team)).toThrow(/defined with the shape/);
  });

  test('a name belongs to one side', () => {
    expect(() => setQueryContext('sc-user', ex('ann'), Person)).toThrow(/server context/);
    expect(() => setQueryContext('sc-user', null)).toThrow(/server context/);
    setQueryContext('sc-own', ex('ann'), Person);
    expect(() => defineServerContext('sc-own', Person)).toThrow(/one side/);
    expect(() => provideServerContext(getQueryContext('sc-own') as any, () => null)).toThrow(/defineServerContext/);
  });
});

/** The store of a client: it sends JSON, and the server below answers it. */
class Remote {
  readonly supports = ['ask', 'groupBy', 'min', 'max'] as any;
  sent: any[] = [];
  constructor(private readonly server: (json: any) => Promise<any>) {}
  private send(query: any) {
    const json = JSON.parse(JSON.stringify(fillQueryContexts(query.toJSON())));
    this.sent.push(json);
    return this.server(json);
  }
  readQuery(query: any) { return this.send(query); }
  createQuery(query: any) { return this.send(query); }
  updateQuery(query: any) { return this.send(query); }
  deleteQuery(query: any) { return this.send(query); }
}
/** What a data server does with a query it received. */
const answerAsServer = async (json: any): Promise<any> => {
  let query: any;
  try {
    query = fromJSON((await fillServerContexts(json)) as any);
  } catch (err) {
    if (err instanceof UnresolvedContextError && (json.op ?? 'select') === 'select') return null;
    throw err;
  }
  if (query.__queryKind === 'create') return store.createQuery(query);
  if (query.__queryKind === 'update') return store.updateQuery(query);
  if (query.__queryKind === 'delete') return store.deleteQuery(query);
  readKindOf(query);
  return store.readQuery(query);
};

describe.each([
  ['sent by a client that has no provider', () => {
    split(contextState.server.get('sc-user')!.provide);
    return new Remote((json) => inServer.run(true, () => answerAsServer(json)));
  }],
  ['run on a store of the server itself', () => store],
  ['sent by a server that has the provider, to another', () => new Remote((json) => {
    expect(JSON.stringify(json)).not.toContain('@ctx');
    const query = fromJSON(json) as any;
    return query.__queryKind === 'update' ? store.updateQuery(query) as any : query.__queryKind === 'delete' ? store.deleteQuery(query) as any : store.readQuery(query) as any;
  })],
] as [string, () => any][])('a query %s', (_name, target) => {
  let to: any;
  beforeEach(() => { serving(); to = target(); });
  const sorted = (answer: any) => (Array.isArray(answer) ? names(answer) : answer);

  test.each(reads)('%s', async (_where, build, expected) => {
    expect(sorted(await as('ann', () => build().exec(to)))).toEqual(expected);
  });

  test('two users at the same time', async () => {
    const mine = () => P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p)));
    const [ann, bob] = await Promise.all([as('ann', () => mine().exec(to)), as('bob', () => mine().exec(to))]);
    expect([names(ann), names(bob)]).toEqual([['bob', 'cat'], ['cat']]);
  });

  test('writes', async () => {
    const note = async (id: string) => (await P.select((p: any) => p.note).for(ex(id)).exec(store))?.note ?? null;
    await as('ann', () => P.update({note: 'x'}).for(me).exec(to));
    expect([await note('ann'), await note('bob')]).toEqual(['x', null]);
    await as('ann', () => P.update({note: 'y'}).where((p: any) => p.name.equals(me.best.name)).exec(to));
    expect([await note('ann'), await note('bob')]).toEqual(['x', 'y']);
    await as('ann', () => P.update({friends: {remove: [me]}}).for(ex('cat')).exec(to));
    expect(await P.select().where((p: any) => p.friends.some((f: any) => f.equals(ex('ann')))).exec(store)).toEqual([]);
    await as('ann', () => P.update({friends: {add: [me]}, best: me}).for(ex('cat')).exec(to));
    expect(await P.select((p: any) => ({best: p.best.name, n: p.friends.size()})).for(ex('cat')).exec(store)).toMatchObject({best: {id: ex('ann').id}, n: 1});
    await as('cat', () => P.delete(me).exec(to));
    expect(names(await P.select((p: any) => p.name).exec(store))).toEqual(['ann', 'bob']);
  });

  test('of nobody: a select has no answer, everything else is refused, and nothing is written', async () => {
    const before = await P.select((p: any) => [p.name, p.note, p.friends.size()]).exec(store);
    await as(undefined, async () => {
      for (const [, build] of reads) expect(await build().exec(to)).toBeNull();
      expect(await P.select((p: any) => ({name: p.name, n: Expr.count()})).where((p: any) => p.equals(me)).groupBy('name').exec(to)).toBeNull();
      for (const refused of [
        () => P.select().for(me).count(to), () => P.select().for(me).exists(to), () => P.select().forAll([me]).count(to),
        () => P.select().where((p: any) => p.equals(me)).count(to), () => P.select().where((p: any) => p.name.equals(me.name)).exists(to),
        () => P.update({note: 'x'}).for(me).exec(to), () => P.update({note: 'x'}).where((p: any) => p.equals(me).not()).exec(to),
        () => P.update({friends: {remove: [me]}}).for(ex('cat')).exec(to), () => P.update({best: me}).for(ex('cat')).exec(to),
        () => P.delete(me).exec(to), () => P.delete().where((p: any) => p.equals(me).not()).exec(to),
      ]) await expect(refused()).rejects.toThrow(UnresolvedContextError);
    });
    expect(await P.select((p: any) => [p.name, p.note, p.friends.size()]).exec(store)).toEqual(before);
  });
});

describe('the provider', () => {
  const all = () => reads.map(([, build]) => build().exec(store));

  test('runs once for each request, also when it takes a while and queries run at the same time', async () => {
    const provider = jest.fn(async ({user}: Request) => { await new Promise((r) => setTimeout(r, 5)); return user ? ex(user).id : null; });
    serving(provider);
    await as('ann', async () => { await Promise.all(all()); await Promise.all(all()); });
    expect(provider).toHaveBeenCalledTimes(1);
    await as(undefined, async () => { await Promise.all(all()); await Promise.all(all()); });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  test('does not run for a query without it, nor outside a request', async () => {
    const provider = jest.fn(() => ex('ann'));
    serving(provider);
    await as('ann', () => P.select().where((p: any) => p.name.equals('x')).exec(store));
    await outside(async () => {
      expect(await P.select().for(me).exec(store)).toBeNull();
      await expect(P.update({note: 'x'}).for(me).exec(store)).rejects.toThrow(UnresolvedContextError);
    });
    expect(provider).not.toHaveBeenCalled();
  });

  test('may query itself, with another context too', async () => {
    const other = defineServerContext('sc-best', Person) as any;
    serving();
    cleanup.push(provideServerContext(other, async () => (await P.select((p: any) => p.best).for(me).exec(store)).best));
    expect(await as('ann', () => P.select((p: any) => p.name).for(other).exec(store))).toMatchObject({name: 'bob'});
  });

  test('that fails, fails the query and is not asked again', async () => {
    const provider = jest.fn(async () => { throw new Error('auth is down'); });
    serving(provider);
    await as('ann', async () => {
      for (const run of [() => P.select().for(me).exec(store), () => P.select().for(me).count(store), () => P.update({note: 'x'}).for(me).exec(store)]) {
        await expect(run()).rejects.toThrow(/auth is down/);
      }
    });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  test('that answers no node is an error', async () => {
    serving(() => ({name: 'ann'}));
    await expect(as('ann', () => P.select().for(me).count(store))).rejects.toThrow(/without an id/);
  });

  test('is asked again in a request whose login changed', async () => {
    const provider = jest.fn((request: Request) => request.user && ex(request.user));
    serving(provider);
    await as(undefined, async () => {
      expect(await P.select().for(me).exec(store)).toBeNull();
      requests.getStore()!.user = 'bob';
      refreshServerContexts();
      expect(await P.select((p: any) => p.name).for(me).exec(store)).toMatchObject({name: 'bob'});
    });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  test('is asked before a write that names its graph, and one in a transaction', async () => {
    serving();
    const graphed = new OxigraphStore();
    graphed.add(ex('ann').id, ex('Person').id, {[ex('name').id]: 'ann'});
    await as('ann', () => P.update({note: 'x'}).for(me).into(graphs.default).exec(graphed));
    expect(me.id).toBeUndefined();
    LinkedStorage.setDefaultDataset(store as any);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await as('ann', () => LinkedStorage.transaction(async (tx) => {
      expect(await P.select((p: any) => p.name).for(me).exec(tx)).toMatchObject({name: 'ann'});
      await P.update({note: 'tx'}).for(me).exec(tx);
    }));
    expect(await P.select((p: any) => p.note).for(ex('ann')).exec(store)).toMatchObject({note: 'tx'});
  });
});

describe('a server that receives a query', () => {
  test('fills in what it provides, and refuses every other name before it asks anyone', async () => {
    const provider = jest.fn(() => ex('ann'));
    serving(provider);
    setQueryContext('sc-own', ex('bob'), Person);
    const where = (names: string[]) => ({v: WIRE_VERSION, shape: Person.shape.id, where: {and: names.map((name) => ({best: {'@ctx': name}}))}});
    await as('ann', async () => {
      for (const unknown of ['sc-own', 'toString']) await expect(fillServerContexts(where(['sc-user', unknown]))).rejects.toThrow(UnknownServerContextError);
      expect(provider).not.toHaveBeenCalled();
      expect(await fillServerContexts(where(['sc-user']))).toEqual({...where([]), where: {and: [{best: {'@id': ex('ann').id}}]}});
    });
    const plain = where([]);
    expect(await fillServerContexts(plain)).toBe(plain);
  });

  test('gives every place of a query the form it has', async () => {
    serving();
    const json = (query: any) => as('ann', () => fillServerContexts(JSON.parse(JSON.stringify(query))));
    const ann = ex('ann').id;
    expect(await json(P.select().for(me))).toMatchObject({subject: ann});
    expect(await json(P.select().forAll([me, ex('cat')]))).toMatchObject({subjects: [ann, ex('cat').id]});
    expect(await json(P.select().forAll([me]).toCount())).toMatchObject({subjects: [ann]});
    expect(await json(P.update({friends: {add: [me], remove: [me, ex('cat')]}}).for(me)))
      .toMatchObject({targetId: ann, data: {friends: {'@add': [{'@id': ann}], '@remove': [ann, ex('cat').id]}}});
    expect(await json(P.select().where((p: any) => p.name.equals(me.best.name)))).toMatchObject({where: {name: {'@id': ann, '@path': 'best.name'}}});
  });

  test('a reference among subjects and removed nodes is read back', () => {
    for (const query of [P.select().forAll([me, ex('cat')]), P.select().forAll([me]).toCount(), P.update({friends: {remove: [me]}}).for(ex('cat'))]) {
      const json = JSON.parse(JSON.stringify(query));
      expect(JSON.stringify(json)).toContain('[{"@ctx":"sc-user"}');
      expect(JSON.parse(JSON.stringify(fromJSON(json)))).toEqual(json);
    }
  });
});

describe('setQueryContext in a request', () => {
  const own = () => getQueryContext('sc-own').id;

  test('holds for that request alone, and what was set at boot is seen by all', async () => {
    serving();
    const heard: string[] = [];
    cleanup.push(subscribeQueryContext((name) => heard.push(name)));
    setQueryContext('sc-own', ex('cat'), Person);
    const query = P.select((p: any) => p.name).where((p: any) => p.equals(getQueryContext('sc-own')));
    const run = (user: string) => as(user, async () => {
      expect(own()).toBe(ex('cat').id);
      setQueryContext('sc-own', ex(user), Person);
      await new Promise((r) => setTimeout(r, 2));
      expect(own()).toBe(ex(user).id);
      return names(await query.exec(store));
    });
    expect(await Promise.all([run('ann'), run('bob')])).toEqual([['ann'], ['bob']]);
    await as('ann', async () => { setQueryContext('sc-own', null); expect(own()).toBeUndefined(); expect(await query.exec(store)).toBeNull(); });
    expect(own()).toBe(ex('cat').id);
    expect(heard).toEqual(['sc-own']);
  });

  test('without requests is as it was', () => {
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
  // The browser: no provider. The server knows its user by the cookie.
  beforeEach(() => {
    user = 'ann';
    split((request: Request) => request.user && ex(request.user));
    remote = new Remote((json) => requests.run({user}, () => inServer.run(true, () => answerAsServer(json))));
    LinkedStorage.setDefaultDataset(remote as any);
    resetLiveQueryStore();
  });

  test('drop what they have when the login changes, and run again', async () => {
    const seen: any[] = [];
    const live = P.select((p: any) => p.name).for(me).live((s: any) => seen.push([s.status, s.data?.name]));
    await settle();
    expect(seen).toEqual([['loading', undefined], ['success', 'ann']]);
    seen.length = 0;
    user = 'bob';
    refreshServerContexts();
    expect(live.state.data).toBeUndefined();
    await settle();
    expect(seen).toEqual([['pending', undefined], ['loading', undefined], ['success', 'bob']]);
    user = undefined;
    refreshServerContexts();
    await settle();
    expect(live.state).toMatchObject({status: 'success', data: null, notFound: true});
  });

  test('do not hand the answer of one user to the next, also one that nobody watches or that comes late', async () => {
    const list = () => P.select((p: any) => p.name).where((p: any) => me.friends.some((f: any) => f.equals(p)));
    const first = list().live(() => undefined);
    await settle();
    expect(names(first.state.data)).toEqual(['bob', 'cat']);
    first.close();
    const late = list().limit(5).live(() => undefined); // asked as ann, answered after the login
    user = 'bob';
    refreshServerContexts();
    expect(list().live(() => undefined).state.data).toBeUndefined();
    await settle();
    expect(names(late.state.data)).toEqual(['cat']);
    expect(names(list().live(() => undefined).state.data)).toEqual(['cat']);
  });

  test('that use none are left alone', async () => {
    const live = P.select((p: any) => p.name).live(() => undefined);
    await settle();
    const {data} = live.state;
    const sent = remote.sent.length;
    refreshServerContexts();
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
    expect(splitQuery(P.select().forAll([me])).params.contextNames).toEqual(['sc-user']);
    expect(me.id).toBeUndefined();
  });

  test('are refused in a server, where the answer would be that of one request', async () => {
    for (const undo of cleanup.splice(0)) undo();
    scopeQueryContexts(() => requests.getStore());
    LinkedStorage.setDefaultDataset(store as any);
    setQueryContext('sc-own', ex('cat'), Person);
    const own = P.select((p: any) => p.name).for(getQueryContext('sc-own')).live(() => undefined);
    const mine = P.select().for(me).live(() => undefined);
    await settle();
    expect(own.state).toMatchObject({status: 'success', data: {name: 'cat'}});
    expect(mine.state.error?.message).toMatch(/belongs to one request/);
    expect(getLiveQueryStore()).toBeDefined();
  });
});
