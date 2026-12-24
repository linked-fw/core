import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {getPropertyShape} from '../shapes/nodeShapeData';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {UpdateBuilder} from '../queries/UpdateBuilder';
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

  test('plain links, joined or not, give the same write', () => {
    const plain = compile([link('left', 'a1')]);
    expect(plain).toContain('<http://example.org/wp/left>');
    expect(compile([{kind: 'join', patterns: [link('left', 'a1')]}])).toBe(plain);
  });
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
});
