import {TypedLiteral} from '../../../extensions/TypedLiteral';
import {feature, refused, untyped, wire} from '../define';
import {Article, Booking, CODE, entity, Metric, Person, Topic} from './common';

export const valueFeatures = [
  feature('values.numbers', 'How numbers are written', [
    wire('integer', 'a whole number has no decimal point', () => Metric.create({count: 1, score: 1.0})),
    wire('negative', 'negative', () => Metric.create({count: -17, score: -0.25})),
    wire('decimal', 'the shortest digits that give the same double', () => Metric.create({score: 0.1, rating: 3.141592653589793})),
    wire('sum', 'no rounding for display', () => Metric.create({score: 0.1 + 0.2})),
    wire('large', 'below 1e21 in full', () => Metric.create({rating: 100000000000000000000, score: 123456789012345680000})),
    wire('exponent', 'from 1e21 with an exponent', () => Metric.create({rating: 1e21, score: 1.5e300})),
    wire('small', 'from 1e-6 in full', () => Metric.create({rating: 0.000001, score: 0.00000123})),
    wire('small-exponent', 'below 1e-6 with an exponent', () => Metric.create({rating: 1e-7, score: 1.5e-10})),
    wire('negative-zero', 'minus zero is `0`', () => Metric.create({score: -0})),
    wire('max-safe', 'the largest safe integer', () => Metric.create({views: 9007199254740991})),
    wire('where', 'the same in a condition', () => Metric.select((m) => m.count).where((m) => m.rating.gt(1e21).and(m.score.lt(1e-7)))),
    wire('double-extremes', 'the largest and the smallest double', () => Metric.create({rating: 1.7976931348623157e308, score: 5e-324})),
  ]),
  feature('values.strings', 'How strings are written', [
    wire('quotes', 'quotes and backslashes are escaped', () => Person.create({name: 'Say "hi" \\ bye'})),
    wire('control', 'control characters: short forms where JSON has one, else lower-case \\u escapes', () =>
      Person.create({name: 'a\nb\tc\rd\be\ff\u0000g\u001fh\u007fi'}),
    ),
    wire('unicode', 'other characters are written as they are', () => Person.create({name: 'Zoë Größe 日本語 ñ', hobby: '🎻🧗🏽'})),
    wire('line-separators', 'also U+2028 and U+2029', () => Person.create({name: 'a\u2028b\u2029c'})),
    wire('slash-html', 'slashes, angle brackets and ampersands are not escaped', () => Person.create({name: '</script> & <b>\'x\'</b>'})),
    wire('lone-surrogate', 'half of a surrogate pair is escaped', () => Person.create({name: 'a\ud83dz'}),
      'A language whose strings cannot hold a lone surrogate cannot express this one.'),
    wire('empty', 'an empty string', () => Person.create({name: ''})),
    wire('where', 'the same in a condition', () => Person.select((p) => p.name).where((p) => p.name.equals('"Zoë"\n'))),
    wire('looks-like-iri', 'a string that looks like an IRI stays a string', () => Person.create({name: 'https://example.org/x'})),
    wire('looks-like-tag', 'nor is a string read as a tag', () => Person.create({name: '@id'})),
  ]),
  feature('values.dates', 'How dates are written', [
    wire('midnight', 'always UTC, always with milliseconds', () => Person.create({birthDate: new Date('2020-01-01')})),
    wire('milliseconds', 'with milliseconds', () => Person.create({birthDate: new Date('2020-02-29T23:59:59.007Z')})),
    wire('offset', 'an offset is converted', () => Person.create({birthDate: new Date('2020-01-01T00:30:00+02:00')})),
    wire('before-epoch', 'before 1970', () => Person.create({birthDate: new Date('1899-12-31T12:00:00Z')})),
    wire('early-year', 'years have four digits', () => Person.create({birthDate: new Date('0099-03-01T00:00:00Z')})),
    wire('date-only-datatype', 'an xsd:date property writes the same form', () => Metric.create({joinedOn: new Date('2024-12-31')})),
    untyped(wire('date-only-with-time', 'also when it holds a time of day: nothing is cut off', () => Metric.create({joinedOn: new Date('2024-12-31T14:30:00Z')}),
      'A property of JavaScript, whose `Date` is an instant. The store keeps the day in UTC, so a local midnight (`new Date(2024, 11, 31)`) east of Greenwich is stored as the day before.')),
    wire('time', 'an xsd:time value is a string', () => Article.update({embargo: '14:30:00.250Z'}).for(entity('a1'))),
  ]),
  feature('values.typed-literals', 'Literals of any other datatype', [
    wire('equals', 'compared', () => Topic.select((t) => t.name).where((t) => t.name.equals(new TypedLiteral('A-1', CODE) as any))),
    wire('not-equals', 'with an operator', () => Topic.select((t) => t.name).where((t) => t.name.neq(new TypedLiteral('A-1', CODE) as any))),
    wire('one-of', 'in a list', () => Topic.select((t) => t.name).where((t) => t.name.oneOf([new TypedLiteral('A-1', CODE), 'x'] as any))),
    wire('argument', 'as an argument', () => Topic.select((t) => ({x: t.name.defaultTo(new TypedLiteral('A-1', CODE) as any)}))),
    wire('empty', 'without text', () => Booking.select((b) => b.name).where((b) => b.code.equals(new TypedLiteral('', CODE)))),
    wire('create', 'written', () => Booking.create({name: 'Hall', code: new TypedLiteral('A-1', CODE)} as any)),
    wire('create-with-id', 'with an id', () => Booking.create({id: entity('b2').id, code: new TypedLiteral('A-1', CODE)} as any)),
    wire('fields', 'read', () => Booking.select((b) => [b.name, b.code])),
    wire('update', 'in an update', () => Booking.update({code: new TypedLiteral('A-1', CODE)} as any).for(entity('b1'))),
    wire('list', 'in a list property', () => Article.update({keywords: [new TypedLiteral('A-1', CODE), 'b']} as any).for(entity('a1'))),
    wire('other-datatype-compared', 'in a condition the datatype of the property is not looked at', () =>
      Article.select((a) => a.title).where((a) => a.title.equals(new TypedLiteral('A-1', CODE) as any)),
    ),
    refused('no-datatype', 'a literal without a datatype', () => Booking.select((b) => b.name).where((b) => b.code.equals(new TypedLiteral('A-1', '')))),
    refused('other-datatype', 'a value of another datatype than the property states', () =>
      Article.update({title: new TypedLiteral('A-1', CODE)} as any).for(entity('a1')),
    ),
  ]),
  feature('values.booleans', 'Booleans', [
    wire('true', 'true', () => Person.create({isRealPerson: true})),
    wire('false', 'false is a value, not an absent one', () => Person.create({isRealPerson: false})),
  ]),
];
