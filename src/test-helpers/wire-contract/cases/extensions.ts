import {Expr} from '../../../expressions/Expr';
import {inTransaction} from '../../../queries/transactionQuery';
import {registerQueryExtension} from '../../../extensions/queryExtensions';
import {feature, refused, sent, wire} from '../define';
import {Booking, entity, Span} from './common';

export const extensionFeatures = [
  feature('extensions.calls', 'Functions and aggregates of a query extension', [
    wire('field', 'a function as a field', () => Booking.select((b) => ({long: b.during.measure()}))),
    wire('chain', 'chained, and with a method of core after it', () => Booking.select((b) => ({long: b.during.widen(2).measure().round()}))),
    wire('condition', 'as a condition', () => Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5')))),
    wire('comparison', 'compared', () => Booking.select((b) => b.name).where((b) => b.during.measure().gt(3))),
    wire('equals', '`equals` may be a function of the extension', () => Booking.select((b) => b.name).where((b) => b.during.equals(new Span('1..5')))),
    wire('path-argument', 'a path as an argument', () => Booking.select((b) => b.name).where((b) => b.during.overlaps(b.during))),
    wire('aggregate', 'an aggregate', () => Booking.select((b) => ({all: b.breaks.hull()}))),
    refused('set-method', 'a set has the aggregates of the extension only', () => Booking.select((b) => ({x: (b.breaks as any).measure()}))),
    wire('grouped', 'in a group', () => Booking.select((b) => ({name: b.name, all: b.during.hull(), n: Expr.count()})).groupBy('name')),
    wire('sort', 'as a sort key: `requires` names it', () => Booking.select((b) => b.name).orderBy((b) => b.during.measure() as any)),
    wire('minus', 'in `minus`', () => Booking.select((b) => b.name).minus((b) => b.during.overlaps(new Span('1..5')))),
    wire('match', 'in the condition of `match`, with an outer path', () =>
      Booking.select((b) => ({others: Booking.match((o) => o.during.overlaps(b.during)).select((o) => [o.name])})),
    ),
    wire('with-min', 'beside `min`: after the names of core', () => Booking.select((b) => ({first: b.name.min(), long: b.during.measure()}))),
    wire('value-only', 'a value of its datatype alone is a literal: nothing is required', () => Booking.select((b) => [b.name, b.during])),
    sent('count', 'a count names it as well', () => Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5'))).count()),
    sent('ask', 'an ask too', () => Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5'))).exists()),
    wire('create', 'a value that is written: nothing is required', () => Booking.create({name: 'Hall', during: new Span('1..5'), breaks: [new Span('2..3')]} as any)),
    wire('update', 'an update that computes', () => Booking.update((b: any) => ({during: b.during.widen(1)})).for(entity('b1'))),
    wire('update-where', 'the filter of an update', () => Booking.update({name: 'Hall'}).where((b: any) => b.during.measure().gt(3))),
    wire('upsert', 'an upsert', () => Booking.upsert(((b: any) => ({during: b.during.widen(1)})) as any).for(entity('b1'))),
    wire('transaction', 'the name stands before the `txId`', () => inTransaction(Booking.deleteWhere((b) => b.during.measure().gt(3)), 'tx-1')),
    wire('delete', 'the filter of a delete', () => Booking.deleteWhere((b) => b.during.measure().gt(3))),
  ]),
  feature('extensions.register', 'What an extension may be called', [
    refused('name', 'a name that does not start with a lower-case letter', () => registerQueryExtension({name: 'Span2'})),
    refused('name-dash', 'or has another character', () => registerQueryExtension({name: 'time-span'})),
    refused('name-of-core', 'the name of a feature of core', () => registerQueryExtension({name: 'min'})),
    refused('member', 'a function whose name has a dot', () =>
      registerQueryExtension({name: 'other', functions: {'a.b': {iri: 'https://example.org/field/x'}}}),
    ),
    refused('member-twice', 'a function and an aggregate of one name', () =>
      registerQueryExtension({name: 'other', functions: {x: {iri: 'https://example.org/field/x'}}, aggregates: {x: {iri: 'https://example.org/field/y'}}}),
    ),
    refused('relative-iri', 'an IRI that is not absolute', () => registerQueryExtension({name: 'other', functions: {x: {iri: 'x'}}})),
    refused('datatype-taken', 'a datatype another extension has', () =>
      registerQueryExtension({name: 'other', datatypes: [{datatype: 'https://example.org/field/span', parse: (text) => new Span(text), expression: undefined}]}),
    ),
  ]),
];
