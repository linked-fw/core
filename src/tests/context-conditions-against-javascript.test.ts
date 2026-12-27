import {afterAll, describe, expect, test} from '@jest/globals';
import {literal, namedNode, quad} from 'oxigraph';
import {graphs} from '../ontologies/graphs';
import {fillQueryContexts} from '../queries/ContextRef';
import {fromJSON} from '../queries/fromJSON';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {setShapeGraphs} from '../utils/graphRouting';
import {linkedPackage} from '../utils/Package';

/**
 * Generated conditions on query contexts, in reads and in writes, with every shape in one graph and with
 * a graph for each, compared with a plain JavaScript reading of them. A write that reaches a node too many
 * is what this looks for. Seeded, as `conditions-against-javascript.test.ts`.
 */
const {linkedShape} = linkedPackage('context-conditions-test');
const NS = 'http://example.org/cc/';
const ex = (term: string) => ({id: `${NS}${term}`});

@linkedShape
class Fan extends Shape {
  static targetClass = ex('Fan');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('note'), maxCount: 1}) get note(): string { return ''; }
  @literalProperty({path: ex('level'), maxCount: 1}) get level(): number { return 0; }
  @literalProperty({path: ex('tag')}) get tags(): string[] { return []; }
  @objectProperty({path: ex('best'), shape: Fan, maxCount: 1}) get best(): Fan { return null; }
  @objectProperty({path: ex('friend'), shape: Fan}) get friends(): Fan[] { return []; }
  @objectProperty({path: {seq: [ex('friend'), ex('friend')]}, shape: Fan}) get second(): Fan[] { return []; }
}

@linkedShape
class Star extends Shape {
  static targetClass = ex('Star');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @objectProperty({path: ex('lead'), shape: Fan, maxCount: 1}) get lead(): Fan { return null; }
  @objectProperty({path: ex('member'), shape: Fan}) get members(): Fan[] { return []; }
  /** Stored with the fans, in their graph. */
  @objectProperty({path: {inv: ex('likes')}, shape: Fan}) get fans(): Fan[] { return []; }
}

const F = Fan as any;
const context = (name: string) => getQueryContext(`cc-${name}`, (name === 'star' ? Star : Fan) as any) as any;
afterAll(() => ['a', 'b', 'star'].forEach((name) => setQueryContext(`cc-${name}`, null)));

interface FanNode {id: string; name?: string; level?: number; tags: string[]; best?: FanNode; friends: FanNode[]; likes: StarNode[]}
interface StarNode {id: string; name: string; lead?: FanNode; members: FanNode[]}
interface World {fans: FanNode[]; stars: StarNode[]; contexts: Record<string, FanNode | StarNode | undefined>}

/** Mulberry32: a small seeded generator of numbers in [0, 1). */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let next = random(0);
let current: World;
const pick = <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)];
const NAMES = ['Moa', 'Jinx', 'Quinn'];

function world(): World {
  const stars: StarNode[] = [0, 1].map((i) => ({id: ex(`s${i}`).id, name: pick(NAMES), members: []}));
  const fans: FanNode[] = Array.from({length: 6}, (_, i) => ({id: ex(`f${i}`).id, tags: [], friends: [], likes: []}));
  for (const fan of fans) {
    if (next() < 0.8) fan.name = pick(NAMES);
    if (next() < 0.8) fan.level = Math.floor(next() * 4);
    if (next() < 0.5) fan.best = pick(fans);
    fan.tags = NAMES.filter(() => next() < 0.4);
    fan.friends = fans.filter(() => next() < 0.3);
    fan.likes = stars.filter(() => next() < 0.3);
  }
  for (const star of stars) {
    if (next() < 0.7) star.lead = pick(fans);
    star.members = fans.filter(() => next() < 0.4);
  }
  // One that is no fan, and two contexts that can be the same node.
  const one = () => (next() < 0.15 ? undefined : pick(fans));
  return {fans, stars, contexts: {a: one(), b: one(), star: pick(stars)}};
}

const GRAPHS = {fan: ex('graph/fans').id, star: ex('graph/stars').id};

function storeOf({fans, stars, contexts}: World, routed: boolean): OxigraphStore {
  const store = new OxigraphStore({mapGraphName: (iri: string) => (iri === graphs.default ? 'urn:none' : null)} as never);
  const add = (graph: string, id: string, type: string, values: Record<string, unknown>) => {
    const put = (property: string, object: any) => store.store.add(
      quad(namedNode(id), namedNode(property), object, ...(routed ? [namedNode(graph)] : []) as [any]));
    put('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', namedNode(ex(type).id));
    for (const [key, value] of Object.entries(values)) for (const one of [value].flat() as any[]) {
      if (one === undefined) continue;
      put(ex(key).id, typeof one === 'object' ? namedNode(one.id)
        : typeof one === 'number' ? literal(String(one), namedNode('http://www.w3.org/2001/XMLSchema#integer')) : literal(one));
    }
  };
  for (const {id, name, level, tags, best, friends, likes} of fans) add(GRAPHS.fan, id, 'Fan', {name, level, tag: tags, best, friend: friends, likes});
  for (const {id, name, lead, members} of stars) add(GRAPHS.star, id, 'Star', {name, lead, member: members});
  // It has the values of a fan, not the type.
  add(GRAPHS.fan, ex('ghost').id, 'Ghost', {name: 'Moa', level: 1, tag: NAMES, best: fans[0], friend: fans});
  if (routed) setShapeGraphs(store as never, {[Fan.shape.id]: GRAPHS.fan, [Star.shape.id]: GRAPHS.star});
  for (const [name, node] of Object.entries(contexts)) setQueryContext(`cc-${name}`, node ? {id: node.id} : ex('ghost'), name === 'star' ? Star : Fan);
  return store;
}

const fansOf = (star: StarNode, {fans}: World) => fans.filter((fan) => fan.likes.includes(star));

/** A path of a context: how it reads, the nodes or values it has, and the first step with several values, if any. */
interface Path<T> {text: string; dsl: () => any; of: (world: World) => T[]; several?: string}

function nodes(routed: boolean): Path<FanNode> {
  const name = pick(['a', 'b', 'star']);
  const from = (w: World) => w.contexts[name];
  const at = (steps: string) => () => steps.split('.').reduce((node, step) => node[step], context(name));
  const make = (steps: string, of: (node: any, w: World) => (FanNode | undefined)[], several?: string): Path<FanNode> => ({
    text: `${name}.${steps}`, dsl: at(steps), several: several && `${current.contexts[name]?.id ?? 'ghost'}.${several}`,
    of: (w) => [...new Set(from(w) ? of(from(w), w).filter(Boolean) as FanNode[] : [])],
  });
  if (name === 'star') {
    return pick([
      make('fans', fansOf, 'fans'), make('members', (s) => s.members, 'members'), make('members.best', (s) => s.members.map((m: FanNode) => m.best), 'members'),
      make('lead', (s) => [s.lead]), make('lead.friends', (s) => s.lead?.friends ?? [], 'lead.friends'),
    ]);
  }
  return pick([
    make('best', (f) => [f.best]), make('best.best', (f) => [f.best?.best]),
    make('friends', (f) => f.friends, 'friends'), make('best.friends', (f) => f.best?.friends ?? [], 'best.friends'),
    make('friends.best', (f) => f.friends.map((x: FanNode) => x.best), 'friends'),
    // The middle of a path of its own has no graph to be read in when that differs from the subject's.
    ...(routed ? [] : [make('second', (f) => f.friends.flatMap((x: FanNode) => x.friends), 'second')]),
  ]);
}

function values(key: 'name' | 'level' | 'tags', routed: boolean): Path<string | number> {
  const own = next() < 0.3 ? pick(['a', 'b']) : undefined;
  const path = own ? {text: own, dsl: () => context(own), several: undefined, of: (w: World) => [w.contexts[own]].filter(Boolean) as FanNode[]} : nodes(routed);
  return {
    text: `${path.text}.${key}`, dsl: () => path.dsl()[key],
    several: path.several ?? (key === 'tags' ? `${path.of(current)[0]?.id}.tags` : undefined),
    of: (w) => path.of(w).flatMap((node) => node[key] ?? []),
  };
}

const COMPARE: Record<string, (a: any, b: any) => boolean> = {
  equals: (a, b) => a === b, neq: (a, b) => a !== b, gt: (a, b) => a > b, lte: (a, b) => a <= b,
};

interface Condition {
  text: string;
  quantifies?: boolean;
  /** What it reads several values of. Two on one path under an `and` ask for one value that fits both, so they are kept apart. */
  several: string[];
  dsl: (p: any) => any;
  holds: (node: FanNode, world: World) => boolean;
}

function leaf(routed: boolean): Condition {
  const op = pick(['equals', 'equals', 'neq', 'gt', 'lte']);
  const same = op === 'neq' ? 'neq' : 'equals';
  const several = (...paths: Path<any>[]) => paths.flatMap((path) => path.several ?? []);
  switch (pick(['value', 'value', 'level', 'computed', 'count', 'count constant', 'constant', 'node', 'quantifier', 'quantifier'] as const)) {
    case 'value': {
      const other = values(pick(['name', 'tags']), routed);
      return {text: `p.name.${same}(${other.text})`, several: several(other), dsl: (p) => p.name[same](other.dsl()),
        holds: (x, w) => x.name !== undefined && other.of(w).some((v) => COMPARE[same](x.name, v))};
    }
    case 'level': {
      const other = values('level', routed);
      return {text: `p.level.${op}(${other.text})`, several: several(other), dsl: (p) => p.level[op](other.dsl()),
        holds: (x, w) => x.level !== undefined && other.of(w).some((v) => COMPARE[op](x.level, v))};
    }
    case 'computed': {
      const other = values('level', routed);
      if (other.several) return leaf(routed);
      return {text: `p.level.${op}(${other.text}.plus(1))`, several: [], dsl: (p) => p.level[op](other.dsl().plus(1)),
        holds: (x, w) => x.level !== undefined && other.of(w).some((v) => COMPARE[op](x.level, (v as number) + 1))};
    }
    case 'count': {
      const other = nodes(routed);
      if (!other.several) return leaf(routed);
      return {text: `p.level.${op}(${other.text}.size())`, several: [], dsl: (p) => p.level[op](other.dsl().size()),
        holds: (x, w) => x.level !== undefined && COMPARE[op](x.level, other.of(w).length)};
    }
    case 'count constant': {
      const other = nodes(routed);
      if (!other.several) return leaf(routed);
      const n = Math.floor(next() * 3);
      return {text: `${other.text}.size().${op}(${n})`, several: [], dsl: () => other.dsl().size()[op](n), holds: (_, w) => COMPARE[op](other.of(w).length, n)};
    }
    case 'constant': {
      const other = values(pick(['name', 'tags']), routed);
      const value = pick(NAMES);
      return {text: `${other.text}.equals(${value})`, several: several(other), dsl: () => other.dsl().equals(value), holds: (_, w) => other.of(w).includes(value)};
    }
    case 'node': {
      const other = nodes(routed);
      if (other.several) return leaf(routed);
      return {text: `p.best.equals(${other.text})`, several: [], dsl: (p) => p.best.equals(other.dsl()), holds: (x, w) => !!x.best && other.of(w).includes(x.best)};
    }
    case 'quantifier': {
      const other = nodes(routed);
      if (!other.several) return leaf(routed);
      const kind = pick(['some', 'none', 'every'] as const);
      const value = pick([undefined, ...NAMES]);
      const fits = (member: FanNode, x: FanNode) => member.name !== undefined && member.name === (value ?? x.name);
      return {
        quantifies: true, several: [], text: `${other.text}.${kind}(f => f.name.equals(${value ?? 'p.name'}))`,
        dsl: (p) => other.dsl()[kind]((f: any) => f.name.equals(value ?? p.name)),
        holds: (x, w) => (kind === 'every' ? other.of(w).every((m) => fits(m, x)) : other.of(w).some((m) => fits(m, x)) === (kind === 'some')),
      };
    }
  }
}

function condition(depth: number, routed: boolean): Condition {
  const kind = depth === 0 ? 'leaf' : pick(['leaf', 'and', 'or', 'not', 'friends'] as const);
  if (kind === 'leaf') return leaf(routed);
  const a = condition(depth - 1, routed);
  if (kind === 'not') return {...a, text: `not(${a.text})`, dsl: (p) => a.dsl(p).not(), holds: (x, w) => !a.holds(x, w)};
  if (kind === 'friends') {
    return {quantifies: true, several: a.several, text: `p.friends.some(p => ${a.text})`, dsl: (p) => p.friends.some((f: any) => a.dsl(f)), holds: (x, w) => x.friends.some((f) => a.holds(f, w))};
  }
  let b = condition(depth - 1, routed);
  while (b.several.some((path) => a.several.includes(path))) b = condition(depth - 1, routed);
  const [left, right] = b.quantifies ? [b, a] : [a, b];
  return {
    quantifies: left.quantifies, several: [...a.several, ...b.several], text: `(${left.text} ${kind} ${right.text})`,
    dsl: (p) => left.dsl(p)[kind](right.dsl(p)),
    holds: (x, w) => (kind === 'or' ? left.holds(x, w) || right.holds(x, w) : left.holds(x, w) && right.holds(x, w)),
  };
}

const ROUNDS = Number(process.env.CONTEXT_CONDITION_ROUNDS ?? 4);
const SEED = Number(process.env.CONTEXT_CONDITION_SEED ?? 461);

describe.each([['in one graph', false], ['in a graph for each shape', true]] as const)('generated conditions on contexts %s', (_name, routed) => {
  test('read and write the same nodes as JavaScript', async () => {
    next = random(SEED);
    const wrong: string[] = [];
    let some = 0;
    for (let round = 0; round < ROUNDS; round++) {
      const w = current = world();
      for (let i = 0; i < 25; i++) {
        const {text, dsl, holds} = condition(2, routed);
        const expected = w.fans.filter((x) => holds(x, w)).map(({id}) => id).sort();
        if (expected.length > 0 && expected.length < w.fans.length) some++;
        const others = w.fans.map(({id}) => id).filter((id) => !expected.includes(id)).sort();
        const store = storeOf(w, routed);
        let used = store;
        const left = async (on: OxigraphStore) => (await F.select().exec(on)).map((r: any) => r.id).sort();
        const run = async (name: string, want: unknown, got: () => Promise<unknown>) => {
          let answer: unknown;
          try { answer = await got(); } catch (error) { answer = String(error); }
          if (JSON.stringify(answer) !== JSON.stringify(want)) {
            wrong.push(`${name}: ${text}  (${Object.entries(w.contexts).map(([key, node]) => `${key}=${node?.id ?? 'ghost'}`)})\n  got  ${JSON.stringify(answer)}\n  want ${JSON.stringify(want)}\n${used.queries.find((q) => /DELETE|INSERT/.test(q)) ?? used.queries.at(-1)}`);
          }
        };
        await run('select', expected, async () => (await F.select().where(dsl).exec(store)).map((r: any) => r.id).sort());
        await run('page', Math.min(2, expected.length), async () => (await F.select().where(dsl).orderBy((p: any) => p.name).limit(2).exec(store)).length);
        await run('count', expected.length, () => F.select().where(dsl).count(store));
        await run('ask', expected.length > 0, () => F.select().where(dsl).exists(store));
        for (const filled of [false, true]) {
          const sent = (query: any) => (filled ? fromJSON(fillQueryContexts(JSON.parse(JSON.stringify(query)))) as any : query);
          await run('update', expected, async () => {
            const on = used = storeOf(w, routed);
            await sent(F.update({note: 'x'}).where(dsl)).exec(on);
            return on.store.match(null, namedNode(ex('note').id), null, null).map((q) => q.subject.value).sort();
          });
          await run('delete', others, async () => {
            const on = used = storeOf(w, routed);
            await sent(F.delete().where(dsl)).exec(on);
            return left(on);
          });
        }
      }
    }
    expect(wrong.slice(0, 5).join('\n\n')).toBe('');
    // The conditions tell nodes apart.
    expect(some).toBeGreaterThan(ROUNDS * 5);
  }, 10_000 + ROUNDS * 10_000);
});
