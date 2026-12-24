import {Expr} from '../../../expressions/Expr';
import {feature, refused, wire} from '../define';
import {Article, Dog, entity, Metric, Person} from './common';

export const expressionFeatures = [
  feature('expr.arithmetic', 'Arithmetic', [
    wire('plus', '`plus`', () => Metric.select((m) => ({x: m.count.plus(1)}))),
    wire('minus', '`minus`', () => Metric.select((m) => ({x: m.count.minus(1)}))),
    wire('times', '`times`', () => Metric.select((m) => ({x: m.count.times(2.5)}))),
    wire('divide', '`divide`', () => Metric.select((m) => ({x: m.count.divide(4)}))),
    wire('abs', '`abs`', () => Metric.select((m) => ({x: m.score.abs()}))),
    wire('round', '`round`', () => Metric.select((m) => ({x: m.score.round()}))),
    wire('ceil', '`ceil`', () => Metric.select((m) => ({x: m.score.ceil()}))),
    wire('floor', '`floor`', () => Metric.select((m) => ({x: m.score.floor()}))),
    wire('power', '`power(n)` is written as repeated multiplication', () => Metric.select((m) => ({x: m.count.power(3)}))),
    wire('power-one', '`power(1)` is the value itself', () => Metric.select((m) => ({x: m.count.power(1)}))),
    wire('power-of-computed', 'the operand is repeated whole', () => Metric.select((m) => ({x: m.count.plus(1).power(2)}))),
    wire('chain', 'chains nest to the left, without precedence', () => Metric.select((m) => ({x: m.count.plus(10).times(2).minus(1)}))),
    wire('other-property', 'two properties', () => Metric.select((m) => ({x: m.score.times(m.rating as any)}))),
    wire('nested-argument', 'a computed argument', () => Metric.select((m) => ({x: m.score.times(m.rating.plus(1))}))),
    wire('nested-path', 'on a nested path', () => Article.select((a) => ({x: a.wordCount.plus(a.author.name.strlen())}))),
    refused('power-zero', 'an exponent below 1', () => Metric.select((m) => ({x: m.count.power(0)}))),
    refused('power-fraction', 'a fraction', () => Metric.select((m) => ({x: m.count.power(1.5)}))),
    refused('power-large', 'an exponent above 20', () => Metric.select((m) => ({x: m.count.power(21)}))),
  ]),

  feature('expr.compare', 'Comparisons as values', [
    wire('equals', 'a condition as a field', () => Person.select((p) => ({isMoa: p.name.equals('Moa')}))),
    wire('node-equals', 'a node comparison as a field', () => Person.select((p) => ({isBest: p.bestFriend.equals(entity('p3'))}))),
    wire('neq', '`neq`', () => Metric.select((m) => ({x: m.count.neq(1)}))),
    wire('gt', '`gt`', () => Metric.select((m) => ({x: m.count.gt(1)}))),
    wire('gte', '`gte`', () => Metric.select((m) => ({x: m.count.gte(1)}))),
    wire('lt', '`lt`', () => Metric.select((m) => ({x: m.count.lt(1)}))),
    wire('lte', '`lte`', () => Metric.select((m) => ({x: m.count.lte(1)}))),
    wire('one-of', '`oneOf`', () => Person.select((p) => ({x: p.hobby.oneOf(['Chess', 'Go'])}))),
    wire('not-one-of', '`notOneOf`', () => Person.select((p) => ({x: p.hobby.notOneOf(['Chess'])}))),
    wire('and-or-not', 'logic is written as S-expressions in a field', () =>
      Person.select((p) => ({x: p.name.equals('Moa').and(p.hobby.equals('Go').or(p.isRealPerson.equals(true))).not()})),
    ),
    wire('boolean-logic', 'on a boolean property', () => Person.select((p) => ({x: p.isRealPerson.and(p.name.equals('Moa')), y: p.isRealPerson.not()}))),
  ]),

  feature('expr.string', 'Text', [
    wire('concat', '`concat`', () => Person.select((p) => ({x: p.name.concat(' says hello')}))),
    wire('concat-many', 'several parts', () => Person.select((p) => ({x: p.name.concat(' (', p.hobby as any, ')')}))),
    wire('contains', '`contains`', () => Person.select((p) => p.name).where((p) => p.name.contains('em'))),
    wire('starts-with', '`startsWith`', () => Person.select((p) => p.name).where((p) => p.name.startsWith('S'))),
    wire('ends-with', '`endsWith`', () => Person.select((p) => p.name).where((p) => p.name.endsWith('y'))),
    wire('contains-path', 'the needle is another property', () => Person.select((p) => p.name).where((p) => p.name.contains(p.hobby as any))),
    wire('substr', '`substr(start)`', () => Person.select((p) => ({x: p.name.substr(2)}))),
    wire('substr-length', '`substr(start, length)`', () => Person.select((p) => ({x: p.name.substr(2, 3)}))),
    wire('before', '`before`', () => Person.select((p) => ({x: p.name.before(' ')}))),
    wire('after', '`after`', () => Person.select((p) => ({x: p.name.after(' ')}))),
    wire('replace', '`replace`', () => Person.select((p) => ({x: p.name.replace('a', 'b')}))),
    wire('replace-flags', '`replace` with flags', () => Person.select((p) => ({x: p.name.replace('^A', 'b', 'i')}))),
    wire('replace-empty-flags', 'empty flags are left out', () => Person.select((p) => ({x: p.name.replace('a', 'b', '')}))),
    wire('matches', '`matches`', () => Person.select((p) => p.name).where((p) => p.name.matches('^S.*y$'))),
    wire('matches-flags', '`matches` with flags', () => Person.select((p) => p.name).where((p) => p.name.matches('^s', 'ims'))),
    wire('ucase', '`ucase`', () => Person.select((p) => ({x: p.name.ucase()}))),
    wire('lcase', '`lcase`', () => Person.select((p) => ({x: p.name.lcase()}))),
    wire('strlen', '`strlen`', () => Person.select((p) => ({x: p.name.strlen()}))),
    wire('encode-for-uri', '`encodeForUri`', () => Person.select((p) => ({x: p.name.encodeForUri()}))),
    refused('bad-flag', 'a flag other than i, m or s', () => Person.select((p) => p.name).where((p) => p.name.matches('a', 'g'))),
    refused('bad-replace-flag', 'the same for `replace`', () => Person.select((p) => ({x: p.name.replace('a', 'b', 'x')}))),
  ]),

  feature('expr.date', 'Dates', [
    wire('year', '`year`', () => Person.select((p) => ({x: p.birthDate.year()}))),
    wire('month', '`month`', () => Person.select((p) => ({x: p.birthDate.month()}))),
    wire('day', '`day`', () => Person.select((p) => ({x: p.birthDate.day()}))),
    wire('hours', '`hours`', () => Person.select((p) => ({x: p.birthDate.hours()}))),
    wire('minutes', '`minutes`', () => Person.select((p) => ({x: p.birthDate.minutes()}))),
    wire('seconds', '`seconds`', () => Person.select((p) => ({x: p.birthDate.seconds()}))),
    wire('timezone', '`timezone`', () => Person.select((p) => ({x: p.birthDate.timezone()}))),
    wire('tz', '`tz`', () => Person.select((p) => ({x: p.birthDate.tz()}))),
    wire('date-property', 'on an xsd:date property', () => Metric.select((m) => ({x: m.joinedOn.year()}))),
    wire('where', 'in a condition', () => Person.select((p) => p.name).where((p) => p.birthDate.year().gte(2000))),
  ]),

  feature('expr.null', 'Missing values', [
    wire('defined', '`isDefined`', () => Person.select((p) => ({x: p.hobby.isDefined()}))),
    wire('not-defined', '`isNotDefined`', () => Person.select((p) => ({x: p.hobby.isNotDefined()}))),
    wire('relation-defined', 'of a relation', () => Person.select((p) => ({x: p.bestFriend.isDefined(), y: p.bestFriend.isNotDefined()}))),
    wire('default', '`defaultTo`', () => Person.select((p) => ({x: p.hobby.defaultTo('none')}))),
    wire('default-path', 'the default is another property', () => Person.select((p) => ({x: p.hobby.defaultTo(p.name as any)}))),
    wire('default-where', 'in a condition', () => Person.select((p) => p.name).where((p) => p.hobby.defaultTo('none').equals('none'))),
  ]),

  feature('expr.type', 'Conversions and term functions', [
    wire('str', '`str`', () => Metric.select((m) => ({x: m.count.str()}))),
    wire('str-node', '`str` of the subject and of a relation', () => Person.select((p) => ({x: p.str(), y: p.bestFriend.str()}))),
    wire('iri', '`iri`', () => Person.select((p) => ({x: p.name.iri()}))),
    wire('is-iri', '`isIri`', () => Person.select((p) => ({x: p.name.isIri(), y: p.isIri(), z: p.bestFriend.isIri()}))),
    wire('is-blank', '`isBlank`', () => Person.select((p) => ({x: p.name.isBlank(), y: p.isBlank(), z: p.bestFriend.isBlank()}))),
    wire('is-literal', '`isLiteral`', () => Person.select((p) => ({x: p.name.isLiteral()}))),
    wire('is-numeric', '`isNumeric`', () => Metric.select((m) => ({x: m.count.isNumeric()}))),
    wire('lang', '`lang`', () => Person.select((p) => ({x: p.name.lang()}))),
    wire('datatype', '`datatype`', () => Metric.select((m) => ({x: m.count.datatype()}))),
    wire('lang-where', 'a language in a condition', () => Person.select((p) => p.name).where((p) => p.name.lang().equals('en'))),
  ]),

  feature('expr.hash', 'Hashes', [
    wire('md5', '`md5`', () => Person.select((p) => ({x: p.name.md5()}))),
    wire('sha256', '`sha256`', () => Person.select((p) => ({x: p.name.sha256()}))),
    wire('sha512', '`sha512`', () => Person.select((p) => ({x: p.name.sha512()}))),
  ]),

  feature('expr.functions', 'Functions of `Expr`', [
    wire('now', '`Expr.now()`', () => Person.select((p) => ({name: p.name, at: Expr.now()}))),
    wire('now-where', 'the current time in a condition', () => Person.select((p) => p.name).where((p) => p.birthDate.lt(Expr.now()))),
    wire('concat', '`Expr.concat(…)`', () => Person.select((p) => ({x: Expr.concat(p.name.str(), ' & ', p.bestFriend.name.ucase())}))),
    wire('first-defined', '`Expr.firstDefined(…)`', () => Person.select((p) => ({x: Expr.firstDefined(p.hobby.str(), p.name.str(), 'Unknown')}))),
    wire('if-then', '`Expr.ifThen(…)`', () => Person.select((p) => ({x: Expr.ifThen(p.name.equals('Moa'), 'yes', 'no')}))),
    wire('if-then-nested', 'nested, with computed branches', () =>
      Metric.select((m) => ({x: Expr.ifThen(m.count.gt(10), m.count.minus(10), Expr.ifThen(m.count.gt(5), 1, 0))})),
    ),
    wire('if-then-where', 'in a condition', () =>
      Person.select((p) => p.name).where((p) => Expr.ifThen(p.name.equals('Quinn'), 'quinn', p.hobby.str()).equals('quinn')),
    ),
    wire('not', '`Expr.not(…)`', () => Person.select((p) => ({x: Expr.not(p.name.equals('Moa'))}))),
    wire('count', '`Expr.count()` outside a grouping counts the subject', () => Person.select(() => ({n: Expr.count()}))),
    refused('concat-one', '`concat` needs two arguments', () => Person.select((p) => ({x: Expr.concat(p.name.str())}))),
    refused('first-defined-one', 'so does `firstDefined`', () => Person.select((p) => ({x: Expr.firstDefined(p.name.str())}))),
  ]),

  feature('expr.aggregates', 'Aggregates outside a grouping', [
    wire('count-distinct', '`countDistinct` on a single-valued path', () => Person.select((p) => ({x: p.hobby.countDistinct()}))),
    wire('count-distinct-relation', 'on a relation', () => Person.select((p) => ({x: p.bestFriend.countDistinct()}))),
    wire('min', '`min` needs a feature, so the envelope names it', () => Person.select((p) => ({first: p.nickNames.min()}))),
    wire('max', '`max`', () => Metric.select((m) => ({best: m.scores.max()}))),
    wire('min-max', 'both', () => Metric.select((m) => ({low: m.scores.min(), high: m.scores.max()}))),
    wire('min-single', 'on a single-valued path', () => Metric.select((m) => ({x: m.score.min()}))),
    wire('subselect', 'in a sub-select', () => Person.select((p) => p.friends.select((f) => ({first: f.nickNames.min()})))),
    wire('where', 'in a condition', () => Metric.select((m) => m.count).where((m) => m.scores.max().gt(10))),
    wire('arithmetic', 'arithmetic on an aggregate', () => Metric.select((m) => ({spread: m.scores.max().minus(m.scores.min()).round()}))),
    wire('arithmetic-all', 'every operation an aggregate offers', () =>
      Metric.select((m) => ({
        a: m.scores.max().plus(1),
        b: m.scores.max().times(2),
        c: m.scores.max().divide(2),
        d: m.scores.max().abs(),
        e: m.scores.max().ceil(),
        f: m.scores.max().floor(),
      })),
    ),
  ]),

  feature('expr.fields', 'Computed fields', [
    wire('unnamed', 'without a name', () => Person.select((p) => p.name.strlen())),
    wire('unnamed-list', 'in a list with paths', () => Person.select((p) => [p.name, p.name.strlen(), p.hobby.ucase()])),
    wire('named', 'beside plain fields', () => Person.select((p) => ({name: p.name, len: p.name.strlen()}))),
    wire('nested-path', 'on a nested path', () => Person.select((p) => ({x: p.bestFriend.name.ucase()}))),
    wire('subselect', 'in a sub-select', () => Person.select((p) => p.friends.select((f) => ({name: f.name, len: f.name.strlen()})))),
    wire('subselect-list', 'unnamed in a sub-select', () => Person.select((p) => p.friends.select((f) => [f.name, f.name.strlen()]))),
    wire('subselect-deep', 'two levels down', () =>
      Person.select((p) => p.friends.select((f) => f.bestFriend.select((b) => ({x: b.name.concat('!')})))),
    ),
    wire('cast', 'through a cast', () => Person.select((p) => ({x: p.firstPet.as(Dog).guardDogLevel.plus(1)}))),
    wire('sort-cast', 'the same for a computed sort key', () =>
      Person.select((p) => p.name).orderBy((p) => p.firstPet.as(Dog).guardDogLevel.plus(1)),
    ),
    wire('update-cast', 'in the new value of an update', () =>
      Person.update((p) => ({hobby: (p.firstPet as any).as(Dog).guardDogLevel.str()})).for(entity('p1')),
    ),
    wire('size-argument', 'a count as the argument', () => Article.select((a) => ({total: a.wordCount.plus(a.sections.size() as any)}))),
  ]),

  feature('expr.where', 'Computed conditions', [
    wire('length', 'a computed left side falls back to an S-expression', () => Person.select((p) => p.name).where((p) => p.name.strlen().gt(5))),
    wire('equals', 'also for equality', () => Person.select((p) => p.name).where((p) => p.name.lcase().equals('moa'))),
    wire('right-side', 'a computed right side keeps the key', () => Person.select((p) => p.name).where((p) => p.name.equals(p.hobby.ucase()))),
    wire('and-two', 'two computed conditions', () =>
      Person.select((p) => p.name).where((p) => p.name.strlen().gt(5).and(p.name.strlen().lt(20))),
    ),
    wire('and-mixed', 'one plain, one computed', () => Person.select((p) => p.name).where((p) => p.name.equals('Bob').and(p.name.strlen().gt(3)))),
    wire('or-mixed', 'the same with `or`', () => Person.select((p) => p.name).where((p) => p.name.strlen().gt(3).or(p.name.equals('Bob')))),
    wire('chain', 'a chain of functions', () => Person.select((p) => p.name).where((p) => p.name.substr(1, 1).ucase().equals('S'))),
    wire('nested', 'on a nested path', () => Person.select((p) => p.name).where((p) => p.bestFriend.name.strlen().gt(3))),
    wire('not', 'negated', () => Person.select((p) => p.name).where((p) => p.name.contains('x').not())),
    wire('compare-computed', 'both sides computed', () => Person.select((p) => p.name).where((p) => p.name.strlen().gt(p.hobby.strlen()))),
  ]),
];
