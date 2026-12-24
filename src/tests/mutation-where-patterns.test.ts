import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {getPropertyShape} from '../shapes/nodeShapeData';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {UpdateBuilder} from '../queries/UpdateBuilder';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {deleteWhereToSparql, selectToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import type {IRDeleteWhereMutation, IRGraphPattern, IRMinusPattern, IRSelectQuery, IRUpdateWhereMutation} from '../queries/IntermediateRepresentation';

/**
 * The `wherePatterns` of a write are the links its condition reads. Core lowers a condition to plain
 * traversals; anything else in hand-written IR would narrow the write, so it is refused, not dropped.
 */
const {linkedShape} = linkedPackage('where-patterns-test');
const ex = (term: string) => ({id: `http://example.org/wp/${term}`});

@linkedShape
class Node extends Shape {
  static targetClass = ex('Node');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @objectProperty({path: ex('left'), shape: Node, maxCount: 1}) get left(): Node { return null; }
  @objectProperty({path: ex('right'), shape: Node, maxCount: 1}) get right(): Node { return null; }
  @objectProperty({path: ex('link'), shape: Node}) get links(): Node[] { return []; }
}

@linkedShape
class Below extends Node {
  static targetClass = ex('Below');
}

const link = (label: string, to: string, extra = {}): IRGraphPattern =>
  ({kind: 'traverse', from: 'a0', to, property: getPropertyShape(Node.shape, label).id, ...extra});
const remove = () => lower(DeleteBuilder.from(Node).where((n) => n.left.name.equals('x'))) as IRDeleteWhereMutation;
const update = () => lower(UpdateBuilder.from(Node).set({name: 'y'}).where((n) => n.left.name.equals('x'))) as IRUpdateWhereMutation;
const writes = [
  ['delete_where', (patterns: IRGraphPattern[]) => deleteWhereToSparql({...remove(), wherePatterns: patterns})],
  ['update_where', (patterns: IRGraphPattern[]) => updateWhereToSparql({...update(), wherePatterns: patterns})],
] as const;

describe.each(writes)('the wherePatterns of a hand-written %s', (kind, compile) => {
  const either: IRGraphPattern = {kind: 'union', branches: [link('left', 'l'), link('right', 'r')]};
  test.each<[string, IRGraphPattern]>([
    ['union', either],
    ['union', {kind: 'join', patterns: [link('left', 'a1'), either]}],
    ['optional', {kind: 'optional', pattern: link('left', 'l')}],
    ['minus', {kind: 'minus', pattern: link('left', 'l')}],
    ['exists', {kind: 'exists', pattern: link('left', 'l')}],
    ['shape_scan', {kind: 'shape_scan', shape: Node.shape.id, alias: 'a1'}],
    ['filter', link('left', 'l', {filter: {kind: 'literal_expr', value: true}})],
  ])('a %s is refused', (name, pattern) => {
    expect(() => compile([link('left', 'a1'), pattern])).toThrow(
      new RegExp(`${kind}.*wherePatterns.*'${name}'.*Put it in \`where\``),
    );
  });

  test('a link the condition does not read is refused', () => {
    const unread = new RegExp(`${kind}.*wherePatterns.*link to 'l'.*Put it in \`where\``);
    expect(() => compile([link('left', 'a1'), link('right', 'l')])).toThrow(unread);
    expect(() => compile([{kind: 'join', patterns: [link('left', 'a1'), link('right', 'l', {from: 'a1'})]}])).toThrow(unread);
  });

  test('a link on the way to what the condition reads is kept', () => {
    const steps = [link('right', 'r'), link('left', 'a1', {from: 'r'})];
    expect(compile(steps)).toContain('?a0 <http://example.org/wp/right> ?r');
  });

  test('plain links, joined or not, give the same write', () => {
    const plain = compile([link('left', 'a1')]);
    expect(plain).toContain('<http://example.org/wp/left>');
    expect(compile([{kind: 'join', patterns: [link('left', 'a1')]}])).toBe(plain);
  });
});

test('the condition forms of the DSL read every link they are lowered to', () => {
  const forms: ((n: any) => any)[] = [
    (n) => n.left.equals(ex('x')),
    (n) => n.left.right.isDefined(),
    (n) => n.left.name.isDefined().not(),
    (n) => n.left.name.equals('x').or(n.right.name.equals('y')),
    (n) => n.left.name.equals(n.right.left.name),
    (n) => n.left.name.equals('x').equals(n.right.name.equals('x')),
    (n) => n.left.name.strlen().gt(1),
    (n) => n.left.name.oneOf(['x']),
    (n) => n.left.links.some((l: any) => l.right.name.equals('x')),
    (n) => n.links.every((l: any) => l.right.name.equals('x')),
    (n) => n.links.name.equals('x').not(),
    (n) => n.left.links.size().gt(1),
    (n) => n.left.as(Below).name.equals('x'),
  ];
  for (const form of forms) {
    const query = lower(fromJSON(JSON.parse(JSON.stringify(DeleteBuilder.from(Node).where(form)))) as never) as unknown as IRDeleteWhereMutation;
    expect(() => deleteWhereToSparql(query)).not.toThrow();
    expect(() => selectToSparql(lower((Node as any).select().minus(form)) as IRSelectQuery)).not.toThrow();
  }
});

test('an update with wherePatterns and no condition is refused, not run on every instance', () => {
  const {where, ...rest} = update();
  expect(where).toBeDefined();
  expect(() => updateWhereToSparql(rest as IRUpdateWhereMutation)).toThrow(/update_where.*wherePatterns.*no `where`/);
  expect(() => updateWhereToSparql({...rest, wherePatterns: []} as IRUpdateWhereMutation)).not.toThrow();
});

test('an update with a condition and no wherePatterns keeps the condition', () => {
  const {wherePatterns, ...own} = lower(UpdateBuilder.from(Node).set({name: 'y'}).where((n) => n.name.equals('x'))) as IRUpdateWhereMutation;
  expect(wherePatterns).toEqual([]);
  expect(updateWhereToSparql(own)).toBe(updateWhereToSparql({...own, wherePatterns}));
  expect(updateWhereToSparql(own)).toContain('FILTER');
});

test('a filtered minus with a link takes nothing else in its pattern', () => {
  const query = lower((Node as any).select().minus((n: any) => n.left.name.equals('x'))) as IRSelectQuery;
  const minus = query.patterns.find((p): p is IRMinusPattern => p.kind === 'minus');
  const compile = (pattern: IRGraphPattern) =>
    selectToSparql({...query, patterns: query.patterns.map((p) => (p === minus ? {...minus, pattern} : p))});
  expect(compile({kind: 'join', patterns: [minus.pattern]})).toBe(selectToSparql(query));
  const others: [string, IRGraphPattern][] = [
    ['shape_scan', {kind: 'shape_scan', shape: Node.shape.id, alias: 'a0'}],
    ['optional', {kind: 'optional', pattern: link('right', 'r')}],
    ['filter', link('right', 'r', {filter: {kind: 'literal_expr', value: true}})],
  ];
  for (const [kind, pattern] of others) {
    expect(() => compile({kind: 'join', patterns: [minus.pattern, pattern]})).toThrow(new RegExp(`minus.*'${kind}' would be left out`));
  }
  expect(() => compile({kind: 'join', patterns: [minus.pattern, link('right', 'r')]})).toThrow(/minus.*link to 'r' would be left out/);
});
