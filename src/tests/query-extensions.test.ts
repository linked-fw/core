import {afterAll, beforeAll, describe, expect, test} from '@jest/globals';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {linkedShape} from '../package';
import {ShapeSet} from '../collections/ShapeSet';
import {
  registerQueryExtension,
  typedLiteralValue,
} from '../extensions/queryExtensions';
import {TypedLiteral} from '../extensions/TypedLiteral';
import {extensionCall, ExpressionNode, ValueExpression, type AggregateExpression, type ExpressionInput} from '../expressions/ExpressionNode';
import {getQueryContext, setQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {lower} from '../queries/lower';
import {fromJSON} from '../queries/fromJSON';
import {createToSparql, deleteWhereToSparql, selectToSparql, updateToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult} from '../sparql/resultMapping';
import {ALL_QUERY_FEATURES} from '../queries/queryFeatures';
import {assertQuerySupported} from '../queries/queryDispatch';
import {assertSafeCallName} from '../sparql/sparqlUtils';
import {LinkedStorage} from '../utils/LinkedStorage';
import type {IDataset} from '../interfaces/IDataset';

/** A toy extension: `1..5` interval literals, as `geo` is of geometries. */
const NS = 'http://example.org/interval#';
const interval = `${NS}interval`;

class Interval extends TypedLiteral {
  declare readonly __interval: true;
  private bounds?: [number, number];
  constructor(lexical: string) {
    super(lexical, interval);
    if (!/^-?\d+\.\.-?\d+$/.test(lexical)) throw new Error(`Not an interval: ${lexical}`);
  }
  get length(): number {
    this.bounds ??= this.lexical.split('..').map(Number) as [number, number];
    return this.bounds[1] - this.bounds[0];
  }
}

class IntervalExpression extends ValueExpression<Interval> {
  overlaps(other: ExpressionInput): ValueExpression<boolean> {
    return extensionCall(ValueExpression<boolean>, 'demo.overlaps', this, other);
  }
  measure(): ValueExpression<number> {
    return extensionCall(ValueExpression<number>, 'demo.measure', this);
  }
  widen(by: ExpressionInput): IntervalExpression {
    return extensionCall(IntervalExpression, 'demo.widen', this, by);
  }
  hullAll(): AggregateExpression<Interval> {
    return extensionCall(ValueExpression, 'demo.hull', this) as unknown as AggregateExpression<Interval>;
  }
  override equals(other: ExpressionInput): ExpressionNode {
    return extensionCall(ExpressionNode, 'demo.same', this, other);
  }
}

type IntervalMethods = Pick<IntervalExpression, 'overlaps' | 'measure' | 'widen' | 'hullAll'>;

declare module '../extensions/queryExtensions' {
  interface LinkedExtensions {
    demo: {value: Interval; methods: IntervalMethods};
  }
}

registerQueryExtension({
  name: 'demo',
  functions: {
    overlaps: {iri: `${NS}overlaps`},
    measure: {iri: `${NS}measure`, trailing: [`${NS}unit`]},
    widen: {iri: `${NS}widen`},
    same: {iri: `${NS}same`},
  },
  aggregates: {hull: {iri: `${NS}hull`}},
  datatypes: [
    {datatype: interval, parse: (lexical) => new Interval(lexical), expression: IntervalExpression, aggregateMethods: ['hullAll']},
  ],
});

@linkedShape
class Room extends Shape {
  static targetClass = {id: `${NS}Room`};
  @literalProperty({path: {id: `${NS}open`}, datatype: {id: interval}, maxCount: 1})
  get open(): Interval {
    return undefined as never;
  }
  @objectProperty({path: {id: `${NS}booking`}, shape: ['@_linked/core', 'Booking']})
  get bookings(): ShapeSet<Booking> {
    return undefined as never;
  }
}

@linkedShape
class Booking extends Shape {
  static targetClass = {id: `${NS}Booking`};
  @literalProperty({path: {id: `${NS}span`}, datatype: {id: interval}, maxCount: 1})
  get span(): Interval {
    return undefined as never;
  }
  @literalProperty({path: {id: `${NS}extra`}, datatype: {id: interval}})
  get extras(): Interval[] {
    return [];
  }
  @literalProperty({path: {id: `${NS}code`}, datatype: {id: `${NS}code`}, maxCount: 1})
  get code(): TypedLiteral {
    return undefined as never;
  }
  @literalProperty({path: {id: `${NS}name`}, maxCount: 1})
  get name(): string {
    return '';
  }
  @objectProperty({path: {id: `${NS}room`}, shape: Room, maxCount: 1})
  get room(): Room {
    return undefined as never;
  }
}

const sparql = (query: any) => selectToSparql(lower(query) as any).replace(/\s+/g, ' ');
const span = new Interval('1..5');

describe('query extensions: functions', () => {
  test('a filter calls the function by its IRI, the literal typed', () => {
    const text = sparql(Booking.select((b) => b.name).where((b) => b.span.overlaps(span)));
    expect(text).toContain(`<${NS}overlaps>(?a0_span, "1..5"^^<${interval}>)`);
  });

  test('a value, its trailing argument, and a comparison of it', () => {
    const query = Booking.select((b) => ({long: b.span.widen(2).measure().round()})).where((b) => b.span.measure().gt(3));
    const text = sparql(query);
    expect(text).toContain(`ROUND(<${NS}measure>(<${NS}widen>(?a0_span, "2"^^`);
    expect(text).toContain(`<${NS}measure>(?a0_span, <${NS}unit>) > "3"`);
    // Typed: `long` is a number, not what an untyped expression says.
    const typed = async () => {
      const [row] = await query;
      const n: number = row.long;
      return n;
    };
    expect(typeof typed).toBe('function');
  });

  test('a path is an argument, of the value itself and of a computed one', () => {
    const text = sparql(Booking.select((b) => b.name).where((b) => b.span.widen(1).overlaps(b.room.open)));
    expect(text).toContain(`<${NS}overlaps>(<${NS}widen>(?a0_span, "1"^^`);
    expect(text).toMatch(/\?a0 <[^>]*room> \?a1/);
    expect(text).toContain('?a1_open');
  });

  test('an extension method replaces the built-in one of its name', () => {
    expect(sparql(Booking.select((b) => b.name).where((b) => b.span.equals(span)))).toContain(`<${NS}same>(`);
  });

  test('orderBy a computed value', () => {
    expect(sparql(Booking.select((b) => b.name).orderBy((b) => b.span.measure(), 'DESC'))).toMatch(/BIND\(<[^>]*measure>\(.* AS \?order_0\) } ORDER BY DESC/);
  });

  test('an aggregate over a multi-valued path, and any other method refused there', () => {
    expect(sparql(Booking.select((b) => ({all: b.extras.hullAll()})))).toContain(`(<${NS}hull>(?a0_extras) AS ?`);
    expect(sparql(Room.select((r) => ({all: r.bookings.span.hullAll()})))).toContain(`<${NS}hull>(`);
    expect(() => Booking.select((b) => ({x: (b.extras as any).measure()})).toJSON()).toThrow(/multi-valued.*hullAll/);
  });
});

describe('query extensions: values', () => {
  test('a value is written typed; so is a plain string for its datatype', () => {
    for (const value of [span, '1..5' as unknown as Interval]) {
      const text = createToSparql(lower(Booking.create({name: 'a', span: value})) as any);
      expect(text).toContain(`"1..5"^^<${interval}>`);
    }
    expect(updateToSparql(lower(Booking.update({span}).for({id: 'http://x/1'})) as any)).toContain(`"1..5"^^<${interval}>`);
  });

  test('a datatype no extension knows is written with TypedLiteral', () => {
    const code = new TypedLiteral('A-1', `${NS}code`);
    expect(createToSparql(lower(Booking.create({code})) as any)).toContain(`"A-1"^^<${NS}code>`);
    expect(sparql(Booking.select((b) => b.name).where((b) => b.code.equals(code)))).toContain(`= "A-1"^^<${NS}code>`);
  });

  test('a read answers the extension value; a malformed one is a plain TypedLiteral', () => {
    const query = lower(Booking.select((b) => [b.span, b.extras]));
    const lit = (value: string) => ({type: 'literal' as const, value, datatype: interval});
    const [row] = mapSparqlSelectResult(
      {
        head: {vars: []},
        results: {
          bindings: [
            {a0: {type: 'uri', value: 'http://x/1'}, a0_span: lit('1..5'), a0_extras: lit('2..3')},
            {a0: {type: 'uri', value: 'http://x/1'}, a0_span: lit('1..5'), a0_extras: lit('nonsense')},
          ],
        },
      },
      query as any,
    ) as any[];
    expect(row.span).toBeInstanceOf(Interval);
    expect(row.span.length).toBe(4);
    expect(row.extras[0].length).toBe(1);
    expect(row.extras[1]).not.toBeInstanceOf(Interval);
    expect(row.extras[1].lexical).toBe('nonsense');
    const typed = Booking.select((b) => b.span);
    type Row = Awaited<typeof typed>[number];
    const check = (r: Row): number => r.span.length;
    expect(check).toBeDefined();
  });

  test('computed in an update', () => {
    const text = updateWhereToSparql(
      lower(Booking.update((b) => ({span: b.span.widen(1)})).where((b) => b.span.measure().lt(2))) as any,
    );
    expect(text).toContain(`<${NS}widen>(`);
    expect(text).toContain(`<${NS}measure>(`);
  });
});

describe('query extensions: the wire', () => {
  const wire = (query: any) => JSON.parse(JSON.stringify(query));

  test('a select round-trips, its call named by the extension and its literal typed', () => {
    const query = Booking.select((b) => ({name: b.name, long: b.span.measure()})).where((b) => b.span.overlaps(span));
    const json = wire(query);
    expect(json.where).toEqual(['demo.overlaps', {'@path': 'span'}, {'@value': '1..5', '@type': interval}]);
    expect(json.requires).toEqual(['demo']);
    expect(sparql(fromJSON(json))).toBe(sparql(query));
  });

  test('a comparison and a mutation round-trip', () => {
    const query = Booking.select((b) => b.name).where((b) => b.code.equals(new TypedLiteral('x', `${NS}code`)));
    expect(wire(query).where).toEqual({code: {'@value': 'x', '@type': `${NS}code`}});
    expect(sparql(fromJSON(wire(query)))).toBe(sparql(query));
    const create = Booking.create({span, extras: [span]});
    expect(wire(create).data.span).toEqual({'@value': '1..5', '@type': interval});
    const back = fromJSON(wire(create)) as any;
    expect(createToSparql(lower(back) as any).match(/"1\.\.5"\^\^/g)).toHaveLength(2);
    const update = Booking.update((b) => ({span: b.span.widen(1)})).where((b) => b.span.overlaps(span));
    expect(updateWhereToSparql(lower(fromJSON(wire(update)) as any) as any)).toBe(updateWhereToSparql(lower(update) as any));
  });

  test('a count, an ask and a write name the extension they call, and nothing when they call none', () => {
    const calls = (b: any) => b.span.overlaps(span);
    const read = (op: string, where: unknown) => wire(fromJSON({v: '1.11', op, shape: Booking.shape.id, where} as any));
    const called = wire(Booking.select((b) => b.name).where(calls)).where;
    const written = [
      read('count', called), read('ask', called), wire(Booking.update({name: 'x'}).where(calls)), wire((Booking as any).delete().where(calls)),
      wire(Booking.update((b) => ({span: b.span.widen(1)})).for({id: `${NS}1`})),
    ];
    for (const json of written) {
      expect(json.requires).toEqual(['demo']);
      expect(wire(fromJSON(json))).toEqual(json);
      expect(() => fromJSON({...json, requires: ['other']})).toThrow(/did not import/);
    }
    const plain = [read('count', {name: 'x'}), read('ask', {name: 'x'}), wire(Booking.update({name: 'x'}).forAll()), wire(Booking.delete({id: `${NS}1`}))];
    for (const json of plain) expect(json).not.toHaveProperty('requires');
  });

  describe('the data of a write is searched for calls, whatever values it holds', () => {
    const id = {id: `${NS}1`};
    const other = {id: `${NS}2`};
    const FORMS: [string, (value: any) => any][] = [
      ['a value', (value) => Booking.update({room: value})],
      ['a value beside a callback', (value) => Booking.update((b: any) => ({room: value, name: b.name.ucase()}) as any)],
      ['a list', (value) => Room.update({bookings: [value, other]} as any)],
      ['{add}', (value) => Room.update({bookings: {add: [value]}} as any)],
      ['{remove}', (value) => Room.update({bookings: {remove: [value]}} as any)],
      ['a nested create', (value) => Room.update({bookings: [{name: 'y', room: value}]} as any)],
      ['a nested create in {add}', (value) => Room.update({bookings: {add: [{name: 'y', room: value}]}} as any)],
      ['an upsert', (value) => (Booking as any).upsert({room: value})],
      ['a value beside a typed literal', (value) => Booking.update({room: value, span, extras: [span]} as any)],
    ];
    describe.each<[string, () => unknown]>([
      ['a context that is set', () => getQueryContext('ext-room')],
      ['a context that is not set', () => getQueryContext('ext-unset')],
      ['a node', () => other],
    ])('%s', (value, make) => {
      beforeAll(() => setQueryContext('ext-room', other, Room as any));
      afterAll(() => setQueryContext('ext-room', null));
      test.each(FORMS)('as %s', (form, build) => {
        const query = build(make()).for(id);
        expect(query.requiredFeatures()).toEqual([]);
        // A set needs the ids it removes, so without the context it has no wire form.
        if (form === '{remove}' && value === 'a context that is not set') expect(() => query.toJSON()).toThrow(UnresolvedContextError);
        else expect(wire(query)).not.toHaveProperty('requires');
      });
    });
    test('a call beside a context is found, and a path of a context too', () => {
      setQueryContext('ext-room', other, Room as any);
      const room = getQueryContext('ext-room') as any;
      expect(wire(Booking.update((b: any) => ({room, span: b.span.widen(1)}) as any).for(id)).requires).toEqual(['demo']);
      expect(Booking.update(() => ({span: room.open.widen(1)}) as any).for(id).requiredFeatures()).toEqual(['demo']);
      setQueryContext('ext-room', null);
    });
  });

  test('a name no extension has is refused, as is a malformed literal', () => {
    const json = (where: unknown) => ({v: '1.11', op: 'select', shape: Booking.shape.id, fields: ['name'], where});
    expect(() => fromJSON(json(['other.f', {'@path': 'span'}]) as any)).toThrow(/not loaded: import/);
    expect(() => fromJSON(json(['demo.nope', {'@path': 'span'}]) as any)).toThrow(/no function 'demo.nope'/);
    expect(() => fromJSON(json({span: {'@value': 'x'}}) as any)).toThrow(/typed literal/);
    expect(() => assertSafeCallName('demo.overlaps')).toThrow();
    expect(() => fromJSON({...json(undefined), where: undefined, requires: ['other']} as any)).toThrow(/did not import/);
  });
});

describe('query extensions: what a dataset declares', () => {
  test('a name of core is refused: a dataset that lists the feature would be sent the functions', () => {
    for (const name of [...ALL_QUERY_FEATURES, 'transactions']) {
      expect(() => registerQueryExtension({name})).toThrow('is a query feature of @_linked/core');
    }
  });

  test('the lowered query names an extension wherever it is called', () => {
    const overlaps = (b: any) => b.span.overlaps(span);
    for (const query of [
      Booking.select((b) => b.name).orderBy((b) => b.span.measure()),
      Booking.select((b) => b.name).minus(overlaps),
      Booking.select((b) => ({others: Booking.match(overlaps).select((o) => o.name)})),
    ]) {
      expect((lower(query as any) as any).requires).toContain('demo');
    }
  });

  const target = (supports: readonly string[]) => ({supports} as unknown as IDataset);
  test('a query, an update and a delete that call the extension need it', () => {
    const queries = [
      Booking.select((b) => b.name).where((b) => b.span.overlaps(span)),
      Booking.select((b) => ({m: b.span.measure()})),
      Room.select((r) => r.bookings.select((b) => ({m: b.span.measure()}))),
      Room.select((r) => r.open).where((r) => r.bookings.some((b) => b.span.overlaps(span))),
      Booking.select((b) => b.name).orderBy((b) => b.span.measure()),
      Room.select((r) => r.bookings.where((b) => b.span.overlaps(span)).select((b) => b.name)),
      Booking.select((b) => b.name).minus((b) => b.span.overlaps(span)),
      Booking.select((b) => b.name).where((b) => b.span.overlaps(span)).toCount(),
      Booking.update((b) => ({span: b.span.widen(1)})).for({id: 'http://x/1'}),
      Booking.update({name: 'x'}).where((b) => b.span.overlaps(span)),
      Booking.deleteWhere((b) => b.span.overlaps(span)),
    ];
    for (const query of queries) {
      expect(() => assertQuerySupported(target(ALL_QUERY_FEATURES), query as any)).toThrow(/demo/);
      expect(() => assertQuerySupported(target([...ALL_QUERY_FEATURES, 'demo']), query as any)).not.toThrow();
    }
    expect(() => assertQuerySupported(target([]), Booking.select((b) => b.span) as any)).not.toThrow();
    expect(deleteWhereToSparql(lower(queries[queries.length - 1] as any) as any)).toContain(`<${NS}overlaps>(`);
  });
});

describe('query extensions: through LinkedStorage', () => {
  test('a query reaches a default dataset that declares the extension, and no other', async () => {
    const seen: unknown[] = [];
    const dataset = (supports: readonly string[]) =>
      ({
        supports,
        readQuery: async (q: unknown) => (seen.push(q), []),
        updateQuery: async (q: unknown) => (seen.push(q), {count: 0}),
        createQuery: async () => ({}),
        deleteQuery: async () => ({deleted: [], count: 0}),
      }) as unknown as IDataset;
    const before = LinkedStorage.getDefaultDataset();
    const read = () => Booking.select((b) => b.name).where((b) => b.span.overlaps(span));
    const update = () => Booking.update({name: 'x'}).where((b) => b.span.overlaps(span));
    try {
      LinkedStorage.setDefaultDataset(dataset([...ALL_QUERY_FEATURES, 'demo']));
      expect(await read()).toEqual([]);
      await update();
      expect(seen).toHaveLength(2);
      LinkedStorage.setDefaultDataset(dataset(ALL_QUERY_FEATURES));
      await expect(read().exec()).rejects.toThrow(/extension 'demo'.*supports = \[/);
      await expect(update().exec()).rejects.toThrow(/extension 'demo'/);
      expect(seen).toHaveLength(2);
    } finally {
      if (before) LinkedStorage.setDefaultDataset(before);
    }
  });
});

describe('registerQueryExtension', () => {
  test('refuses a bad name, IRI, or another extension\'s datatype', () => {
    expect(() => registerQueryExtension({name: 'Bad name'})).toThrow(/name/);
    expect(() => registerQueryExtension({name: 'x', functions: {f: {iri: 'not an iri'}}})).toThrow(/absolute IRI/);
    expect(() => registerQueryExtension({name: 'x', functions: {f: {iri: 'http://a/b>(?x) . #'}}})).toThrow(/absolute IRI/);
    expect(() =>
      registerQueryExtension({name: 'x', datatypes: [{datatype: interval, parse: typedLiteralValue, expression: ExpressionNode}]}),
    ).toThrow(/belongs to the extension 'demo'/);
  });
});
