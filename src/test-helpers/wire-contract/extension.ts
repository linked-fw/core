/**
 * The query extension of the wire contract, `span`: whole numbers from one to another, `"1..5"`. It
 * stands for any package that adds functions, aggregates and a value type to the query language.
 */
import {type AggregateExpression, type ExpressionInput, extensionCall, ExpressionNode, ValueExpression} from '../../expressions/ExpressionNode';
import {type QueryExtension, registerQueryExtension} from '../../extensions/queryExtensions';
import {TypedLiteral} from '../../extensions/TypedLiteral';

const FIELD = 'https://example.org/field/';
/** The datatype of the extension. */
export const SPAN = `${FIELD}span`;
/** A datatype no extension knows. */
export const CODE = `${FIELD}code`;

export class Span extends TypedLiteral {
  declare readonly __span: true;
  constructor(lexical: string) {
    super(lexical, SPAN);
    if (!/^-?\d+\.\.-?\d+$/.test(lexical)) throw new Error(`Not a span: ${lexical}`);
  }
}

class SpanExpression extends ValueExpression<Span> {
  overlaps(other: ExpressionInput): ValueExpression<boolean> {
    return extensionCall(ValueExpression<boolean>, 'span.overlaps', this, other);
  }
  measure(): ValueExpression<number> {
    return extensionCall(ValueExpression<number>, 'span.measure', this);
  }
  widen(by: ExpressionInput): SpanExpression {
    return extensionCall(SpanExpression, 'span.widen', this, by);
  }
  hull(): AggregateExpression<Span> {
    return extensionCall(ValueExpression, 'span.hull', this) as unknown as AggregateExpression<Span>;
  }
  override equals(other: ExpressionInput): ExpressionNode {
    return extensionCall(ExpressionNode, 'span.same', this, other);
  }
}

type SpanMethods = Pick<SpanExpression, 'overlaps' | 'measure' | 'widen' | 'hull'>;

declare module '../../extensions/queryExtensions' {
  interface LinkedExtensions {
    span: {value: Span; methods: SpanMethods};
  }
}

export const SPAN_EXTENSION: QueryExtension = {
  name: 'span',
  functions: {
    overlaps: {iri: `${FIELD}overlaps`},
    measure: {iri: `${FIELD}measure`, trailing: [`${FIELD}whole`]},
    widen: {iri: `${FIELD}widen`},
    same: {iri: `${FIELD}same`},
  },
  aggregates: {hull: {iri: `${FIELD}hull`}},
  datatypes: [{datatype: SPAN, parse: (lexical) => new Span(lexical), expression: SpanExpression, aggregateMethods: ['hull']}],
};
registerQueryExtension(SPAN_EXTENSION);

/** What a library needs to have the extension, as data: the methods are in the table of SPEC.md. */
export const extensionDocument = () => {
  const {name, functions, aggregates, datatypes} = SPAN_EXTENSION;
  return {name, functions, aggregates, datatypes: datatypes.map(({datatype, aggregateMethods}) => ({datatype, aggregateMethods}))};
};
