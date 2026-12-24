import {describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {OxigraphStore, type Value} from '../test-helpers/OxigraphStore';

/**
 * Generated conditions, run on an in-process SPARQL engine and compared with a plain JavaScript
 * reading of them. Seeded: a failure names the condition, and comes back on the next run.
 */
const P = Person as any;
const PROP = 'https://example.org/props/';
const NAMES = ['Moa', 'Jinx', 'Quinn'];
const HOBBIES = ['Chess', 'Jogging'];
const NICK_NAMES = ['n1', 'n2', 'n3'];

interface Node {id: string; name?: string; hobby?: string; bestFriend?: Node; friends: Node[]; nickNames: string[]}

/** Mulberry32: a small seeded generator of numbers in [0, 1). */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const next = random(126);
const pick = <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)];

function people(): Node[] {
  const nodes: Node[] = Array.from({length: 7}, (_, i) => ({id: `linked://tmp/entities/p${i}`, friends: [], nickNames: []}));
  for (const node of nodes) {
    if (next() < 0.8) node.name = pick(NAMES);
    if (next() < 0.6) node.hobby = pick(HOBBIES);
    if (next() < 0.5) node.bestFriend = pick(nodes);
    node.friends = nodes.filter(() => next() < 0.3);
    node.nickNames = NICK_NAMES.filter(() => next() < 0.4);
  }
  return nodes;
}

function storeOf(nodes: Node[]): OxigraphStore {
  const store = new OxigraphStore();
  for (const {id, name, hobby, bestFriend, friends, nickNames} of nodes) {
    const values: Record<string, Value | undefined> = {name, hobby, bestFriend: bestFriend && {id: bestFriend.id}, hasFriend: friends.map((f) => ({id: f.id})), nickName: nickNames};
    store.add(id, 'https://example.org/types/Person', Object.fromEntries(
      Object.entries(values).flatMap(([key, value]) => (value === undefined ? [] : [[PROP + key, value]])),
    ));
  }
  return store;
}

/** A condition: how it reads, how a query writes it, and what it says of a node. A comparison with a missing value is false. */
interface Condition {
  text: string;
  /** Holds a quantifier, which `and`/`or` take on their left only. */
  quantifies?: boolean;
  /** Reads a path with several values, outside a quantifier. */
  several?: boolean;
  dsl: (p: any) => any;
  holds: (node: Node) => boolean;
}

const COMPARE = {
  equals: (a: number, b: number) => a === b,
  gt: (a: number, b: number) => a > b,
  lte: (a: number, b: number) => a <= b,
};

function leaf(counts: boolean): Condition {
  if (counts && next() < 0.6) {
    const op = pick(Object.keys(COMPARE) as (keyof typeof COMPARE)[]);
    const n = Math.floor(next() * 4);
    const [path, count] = pick([
      ['friends', (x: Node) => x.friends.length],
      ['friends.friends', (x: Node) => new Set(x.friends.flatMap((f) => f.friends)).size],
      ['bestFriend.friends', (x: Node) => x.bestFriend?.friends.length ?? 0],
    ] as [string, (x: Node) => number][]);
    const read = (p: any) => path.split('.').reduce((at, key) => at[key], p).size();
    if (next() < 0.2) {
      return {text: `${path}.size().${op}(friends.size())`, dsl: (p) => read(p)[op](p.friends.size()), holds: (x) => COMPARE[op](count(x), x.friends.length)};
    }
    return {text: `${path}.size().${op}(${n})`, dsl: (p) => read(p)[op](n), holds: (x) => COMPARE[op](count(x), n)};
  }
  if (next() < 0.2) {
    // Of several values, one that fits is enough; negated, none may. Two of them on one path under an
    // `and` ask for one value that fits both (see the README), so only one path of this kind is used at a time.
    const value = pick(NICK_NAMES);
    return {text: `nickNames.equals(${value})`, several: true, dsl: (p) => p.nickNames.equals(value), holds: (x) => x.nickNames.includes(value)};
  }
  const [path, value, read] = pick([
    ['name', pick(NAMES), (x: Node) => x.name],
    ['hobby', pick(HOBBIES), (x: Node) => x.hobby],
    ['bestFriend.name', pick(NAMES), (x: Node) => x.bestFriend?.name],
  ] as [string, string, (x: Node) => string | undefined][]);
  const op = next() < 0.7 ? 'equals' : 'neq';
  return {
    text: `${path}.${op}(${value})`,
    dsl: (p) => path.split('.').reduce((at, key) => at[key], p)[op](value),
    holds: (x) => read(x) !== undefined && (read(x) === value) === (op === 'equals'),
  };
}

function condition(depth: number, counts: boolean): Condition {
  const kind = depth === 0 ? 'leaf' : pick(['leaf', 'and', 'or', 'not', 'some', 'every', 'none'] as const);
  if (kind === 'leaf') return leaf(counts);
  const a = condition(depth - 1, counts);
  if (kind === 'not') {
    return {quantifies: a.quantifies, several: a.several, text: `not(${a.text})`, dsl: (p) => a.dsl(p).not(), holds: (x) => !a.holds(x)};
  }
  if (kind === 'and' || kind === 'or') {
    let b = condition(depth - 1, counts);
    while (a.several && b.several) b = condition(depth - 1, counts);
    const [left, right] = b.quantifies ? [b, a] : [a, b];
    return {
      quantifies: left.quantifies,
      several: a.several || b.several,
      text: `(${left.text} ${kind} ${right.text})`,
      dsl: (p) => left.dsl(p)[kind](right.dsl(p)),
      holds: (x) => (kind === 'or' ? left.holds(x) || right.holds(x) : left.holds(x) && right.holds(x)),
    };
  }
  return {
    quantifies: true,
    text: `friends.${kind}(${a.text})`,
    dsl: (p) => p.friends[kind]((f: any) => a.dsl(f)),
    holds: ({friends}) =>
      kind === 'every' ? friends.every(a.holds) : friends.some(a.holds) === (kind === 'some'),
  };
}

describe.each([['without counts', false], ['with counts', true]] as const)('generated conditions %s', (_name, counts) => {
  test('select, count and ask the same nodes as JavaScript', async () => {
    const wrong: string[] = [];
    for (let round = 0; round < 8; round++) {
      const nodes = people();
      const store = storeOf(nodes);
      for (let i = 0; i < 25; i++) {
        const {text, dsl, holds} = condition(2, counts);
        const expected = nodes.filter((x) => holds(x)).map((x) => x.id).sort();
        try {
          const rows: {id: string}[] = await P.select().where(dsl).exec(store);
          const paged: {id: string}[] = await P.select().where(dsl).orderBy((p: any) => p.name).limit(3).exec(store);
          const answers = [rows.map((r) => r.id).sort(), paged.length, await P.select().where(dsl).count(store), await P.select().where(dsl).exists(store)];
          const right = [expected, Math.min(3, expected.length), expected.length, expected.length > 0];
          if (JSON.stringify(answers) !== JSON.stringify(right)) wrong.push(`${text}\n  got  ${JSON.stringify(answers)}\n  want ${JSON.stringify(right)}\n${store.queries.at(-4)}`);
        } catch (error) {
          wrong.push(`${text}\n  ${error}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
