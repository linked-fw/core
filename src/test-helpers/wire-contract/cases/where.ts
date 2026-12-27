import {getQueryContext, setQueryContext} from '../../../queries/QueryContext';
import {defineServerContext} from '../../../queries/serverContext';
import {Expr} from '../../../expressions/Expr';
import {feature, refused, sent, untyped, wire} from '../define';
import {account, Article, Dog, Employee, entity, field, Metric, Notice, PathNode, Person, Pet, PressReleaseShape, Topic} from './common';

const EITHER_ORDER =
  'Core\'s builder refuses this order. A library takes it as well and writes the quantifier first, as for `quantifier.and(condition)`; see "Where a case is silent" in the README.';

export const whereFeatures = [
  feature('where.equals', 'Equality', [
    wire('literal-by-node-kind', 'a property that says only `sh:Literal`: text', () => Notice.select((n) => n.digits).where((n) => (n.subtitle as any).equals('x'))),
    wire('literal-by-node-kind-number', 'or a number', () => Notice.select((n) => n.digits).where((n) => (n.subtitle as any).equals(3))),
    wire('literal-by-node-kind-set', 'several of them: no quantifier', () => Notice.select((n) => n.digits).where((n) => (n.remarks as any).equals('x'))),
    untyped(wire('date-with-time', 'an xsd:date property: the time of day stays', () =>
      Metric.select((m) => m.count).where((m) => m.joinedOn.equals(new Date('2024-12-31T14:30:00Z'))),
    )),
    wire('string', 'a string', () => Person.select((p) => p.name).where((p) => p.name.equals('Semmy'))),
    wire('integer', 'an integer', () => Metric.select((m) => m.count).where((m) => m.count.equals(42))),
    wire('decimal', 'a decimal', () => Metric.select((m) => m.score).where((m) => m.score.equals(1.5))),
    wire('boolean', 'a boolean', () => Person.select((p) => p.name).where((p) => p.isRealPerson.equals(true))),
    wire('boolean-false', 'false', () => Person.select((p) => p.name).where((p) => p.isRealPerson.equals(false))),
    wire('date-time', 'a date and time', () =>
      Person.select((p) => p.name).where((p) => p.birthDate.equals(new Date('1990-05-17T08:30:15.250Z'))),
    ),
    wire('date', 'an xsd:date property still writes the full timestamp', () =>
      Metric.select((m) => m.count).where((m) => m.joinedOn.equals(new Date('2020-06-15'))),
    ),
    wire('node', 'a node', () => Person.select((p) => p.name).where((p) => p.bestFriend.equals(entity('p3')))),
    wire('subject', 'the subject: the empty path', () => Person.select((p) => p.name).where((p) => p.equals(entity('p1')))),
    wire('nested', 'a nested path', () => Person.select((p) => p.name).where((p) => p.bestFriend.name.equals('Moa'))),
    wire('nested-node', 'a node at the end of a path', () => Person.select((p) => p.name).where((p) => p.bestFriend.bestFriend.equals(entity('p3')))),
    wire('empty-string', 'an empty string', () => Person.select((p) => p.name).where((p) => p.name.equals(''))),
    wire('path', 'another property', () => Person.select((p) => p.name).where((p) => p.name.equals(p.hobby))),
    wire('path-nested', 'a property of another node', () => Person.select((p) => p.name).where((p) => p.name.equals(p.bestFriend.name))),
    wire('eq', '`eq` is the same as `equals`', () => Metric.select((m) => m.count).where((m) => m.count.eq(42))),
    wire('complex-path', 'on a property with a complex path', () => PathNode.select((n) => n.friendName).where((n) => n.friendName.equals('Bea'))),
    wire('cast', 'through a cast', () => Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.equals(3))),
    refused('node-invalid', 'a relation compared with something that is no node', () =>
      Person.select((p) => p.name).where((p) => p.bestFriend.equals('p3' as never)),
    ),
  ]),

  feature('where.implicit-some', 'A condition on a multi-valued path holds when some value meets it', [
    wire('literal-set', 'a multi-valued literal', () => Person.select((p) => p.name).where((p) => p.nickNames.equals('Sem'))),
    wire('untyped-relation', 'a relation that names neither a shape nor a class', () =>
      Article.select((a) => a.title).where((a) => (a.sources as any).equals(field('Archive'))),
    ),
    wire('through-relation', 'a property of some member: an ordinary path', () => Person.select((p) => p.name).where((p) => p.friends.name.equals('Moa'))),
    wire('through-two', 'through two relations', () => Person.select((p) => p.name).where((p) => p.friends.friends.name.equals('Moa'))),
    wire('relation-set', '`equals` on a multi-valued relation is a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.equals(entity('p2'))),
    ),
    wire('relation-set-not', 'and its negation', () => Person.select((p) => p.name).where((p) => p.friends.equals(entity('p2')).not())),
    wire('nested-relation-set', 'at the end of a path', () => Person.select((p) => p.name).where((p) => p.bestFriend.friends.equals(entity('p2')))),
    wire('through-set', 'a path through a set is a set, though its last property has one value', () =>
      Person.select((p) => p.name).where((p) => p.friends.bestFriend.equals(entity('p3'))),
    ),
    wire('through-set-further', 'also when more such properties follow', () => Person.select((p) => p.name).where((p) => p.friends.bestFriend.firstPet.equals(entity('d1')))),
    wire('through-set-some', 'so it has quantifiers', () => Person.select((p) => p.name).where((p) => (p.friends.bestFriend as any).some((f: any) => f.name.equals('Jinx')))),
    wire('in-quantifier', 'inside a quantifier the member is one node, and so is its property', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.bestFriend.equals(entity('p3')))),
    ),
    refused('through-set-one-of', 'and not the methods of one node', () => Person.select((p) => p.name).where((p) => p.friends.bestFriend.oneOf([entity('p3')]))),
  ]),

  feature('where.compare', 'Comparison operators', [
    wire('neq', '`neq`', () => Metric.select((m) => m.count).where((m) => m.count.neq(1))),
    wire('not-equals', '`notEquals`', () => Metric.select((m) => m.count).where((m) => m.count.notEquals(1))),
    wire('neq-string', 'not equal to a string', () => Person.select((p) => p.name).where((p) => p.name.neq('Alice'))),
    wire('neq-boolean', 'not equal to a boolean', () => Person.select((p) => p.name).where((p) => p.isRealPerson.neq(true))),
    wire('gt', '`gt`', () => Metric.select((m) => m.count).where((m) => m.count.gt(1))),
    wire('greater-than', '`greaterThan`', () => Metric.select((m) => m.count).where((m) => m.count.greaterThan(1))),
    wire('gte', '`gte`', () => Metric.select((m) => m.count).where((m) => m.count.gte(1))),
    wire('greater-than-or-equal', '`greaterThanOrEqual`', () => Metric.select((m) => m.count).where((m) => m.count.greaterThanOrEqual(1))),
    wire('lt', '`lt`', () => Metric.select((m) => m.count).where((m) => m.count.lt(1))),
    wire('less-than', '`lessThan`', () => Metric.select((m) => m.count).where((m) => m.count.lessThan(1))),
    wire('lte', '`lte`', () => Metric.select((m) => m.count).where((m) => m.count.lte(1))),
    wire('less-than-or-equal', '`lessThanOrEqual`', () => Metric.select((m) => m.count).where((m) => m.count.lessThanOrEqual(1))),
    wire('date', 'a date', () => Person.select((p) => p.name).where((p) => p.birthDate.gt(new Date('2000-01-01')))),
    wire('string', 'strings compare too', () => Person.select((p) => p.name).where((p) => p.name.lt('M'))),
    wire('string-gt', '`gt`', () => Person.select((p) => p.name).where((p) => p.name.gt('M'))),
    wire('string-gte', '`gte`', () => Person.select((p) => p.name).where((p) => p.name.gte('M'))),
    wire('string-lte', '`lte`', () => Person.select((p) => p.name).where((p) => p.name.lte('M'))),
    wire('date-gte', '`gte` with a date', () => Person.select((p) => p.name).where((p) => p.birthDate.gte(new Date('2000-01-01')))),
    wire('path', 'against another property', () => Metric.select((m) => m.count).where((m) => m.score.gt(m.rating as any))),
    wire('nested', 'on a nested path', () => Person.select((p) => p.name).where((p) => p.bestFriend.birthDate.lte(new Date('2000-01-01')))),
    wire('range', 'two bounds on one property do not merge into one key', () =>
      Metric.select((m) => m.count).where((m) => m.count.gte(1).and(m.count.lt(10))),
    ),
  ]),

  feature('where.one-of', 'Membership', [
    wire('strings', 'one of several strings', () => Person.select((p) => p.name).where((p) => p.hobby.oneOf(['Chess', 'Go']))),
    wire('not-strings', 'none of several strings', () => Person.select((p) => p.name).where((p) => p.hobby.notOneOf(['Golf']))),
    wire('numbers', 'numbers', () => Metric.select((m) => m.count).where((m) => m.count.oneOf([1, 2, 3.5]))),
    wire('dates', 'dates', () => Person.select((p) => p.name).where((p) => p.birthDate.oneOf([new Date('2000-01-01'), new Date('2001-01-01')]))),
    wire('nodes', 'nodes', () => Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([entity('p1'), entity('p2')]))),
    wire('not-nodes', 'none of these nodes', () => Person.select((p) => p.name).where((p) => p.bestFriend.notOneOf([entity('p1')]))),
    wire('subject', 'the subject is one of', () => Person.select((p) => p.name).where((p) => p.oneOf([entity('p1'), entity('p2')]))),
    wire('subject-not', 'the subject is none of', () => Person.select((p) => p.name).where((p) => p.notOneOf([entity('p1')]))),
    wire('computed-members', 'computed members of the list', () => Person.select((p) => p.name).where((p) => p.name.oneOf([p.hobby.str(), 'Moa']))),
    wire('nodes-and-literals', 'a property that takes both: nodes and literals mixed', () =>
      Notice.select((n) => n.digits).where((n) => (n.about as any).oneOf(['x', field('About')])),
    ),
    wire('node-paths', 'paths to nodes as members, the subject itself too', () =>
      Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([p.firstPet, p] as any)),
    ),
    wire('empty', 'an empty list', () => Person.select((p) => p.name).where((p) => p.hobby.oneOf([]))),
    wire('computed', 'a computed value', () => Person.select((p) => p.name).where((p) => p.name.lcase().oneOf(['moa', 'jinx']))),
    wire('computed-not', 'a computed value is not one of', () => Person.select((p) => p.name).where((p) => p.name.lcase().notOneOf(['moa']))),
    wire('negated', '`.not()` of a membership', () => Person.select((p) => p.name).where((p) => p.hobby.oneOf(['Chess']).not())),
  ]),

  feature('where.logic', 'Combining conditions', [
    wire('and', 'different properties merge into one object', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Jogging'))),
    ),
    wire('and-operators', 'operators merge too', () =>
      Metric.select((m) => m.count).where((m) => m.count.gt(1).and(m.rating.lte(4.5))),
    ),
    wire('and-same-key', 'the same property twice does not merge', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.name.neq('Jinx'))),
    ),
    wire('and-three', 'three conditions chained: only the inner pair merges', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.isRealPerson.equals(true))),
    ),
    wire('and-four', 'four conditions chained', () =>
      Person.select((p) => p.name).where((p) =>
        p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.isRealPerson.equals(true)).and(p.bestFriend.equals(entity('p1'))),
      ),
    ),
    wire('and-right-nested', 'nested on the right', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').and(p.isRealPerson.equals(true)))),
    ),
    wire('and-pairs', 'two merged pairs', () =>
      Person.select((p) => p.name).where((p) =>
        p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.bestFriend.name.equals('Jinx').and(p.isRealPerson.equals(true))),
      ),
    ),
    wire('or', '`or` is always a list', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.hobby.equals('Jogging'))),
    ),
    wire('or-three', 'three alternatives chained', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.name.equals('Jinx')).or(p.name.equals('Quinn'))),
    ),
    wire('or-then-and', 'and after or', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Jinx').or(p.hobby.equals('Go')).and(p.isRealPerson.equals(true))),
    ),
    wire('or-of-ands', 'or of merged pairs', () =>
      Person.select((p) => p.name).where((p) =>
        p.name.equals('Jinx').and(p.hobby.equals('Go')).or(p.name.equals('Moa').and(p.hobby.equals('Chess'))),
      ),
    ),
    wire('not', '`.not()` wraps', () => Person.select((p) => p.name).where((p) => p.name.equals('Moa').not())),
    wire('not-function', '`Expr.not(…)` is the same', () => Person.select((p) => p.name).where((p) => Expr.not(p.name.equals('Moa')))),
    wire('not-and', 'not of a merged pair', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go')).not()),
    ),
    wire('not-or', 'not of an or', () => Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.hobby.equals('Go')).not())),
    wire('not-inside-and', 'a `not` does not merge', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').not())),
    ),
    wire('or-inside-and', 'nor does an `or`', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').or(p.hobby.equals('Chess')))),
    ),
    wire('several-not', 'negated, on a path with several values', () =>
      Person.select((p) => p.name).where((p) => p.friends.name.equals('Moa').not()),
    ),
    wire('several-some-neq', 'another question: one value is another', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.neq('Moa'))),
    ),
    wire('several-literals-not', 'negated, on a property with several values', () =>
      Person.select((p) => p.name).where((p) => p.nickNames.equals('S').not()),
    ),
    wire('several-double-not', 'negated twice', () =>
      Person.select((p) => p.name).where((p) => p.nickNames.equals('S').not().not()),
    ),
    wire('several-not-or', 'an `or` of one and several values, negated', () =>
      Person.select((p) => p.name).where((p) => p.nickNames.equals('S').or(p.name.equals('Moa')).not()),
    ),
    wire('several-not-field', 'with a field of the same path', () =>
      Person.select((p) => p.nickNames).where((p) => p.nickNames.equals('X').not()),
    ),
    wire('double-not', 'a double negation is kept', () => Person.select((p) => p.name).where((p) => p.name.equals('Moa').not().not())),
    wire('boolean-property', 'a boolean property as a condition: the array form', () =>
      Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.name.equals('Moa'))),
    ),
    wire('boolean-property-not', 'negated', () => Person.select((p) => p.name).where((p) => p.isRealPerson.not())),
    wire('boolean-property-or', 'as an alternative', () => Person.select((p) => p.name).where((p) => p.isRealPerson.or(p.name.equals('Moa')))),
    wire('boolean-property-nested', 'only the `and`, `or` or `not` that holds it takes the array form', () =>
      Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.name.equals('Semmy')).or(p.hobby.equals('Chess').and(p.name.equals('Jinx')))),
    ),
    wire('boolean-property-not-and', 'its `not` beside another condition', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.isRealPerson.not())),
    ),
    wire('boolean-property-alone', 'alone: an `and` of one', () => Person.select((p) => p.name).where((p) => p.isRealPerson)),
    wire('boolean-property-last', 'as the second part of an `and`', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.isRealPerson)),
    ),
    wire('boolean-property-last-or', 'and of an `or`', () => Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.isRealPerson))),
    wire('boolean-property-both', 'two of them', () => Article.select((a) => a.title).where((a) => a.published.and(a.published.not()))),
    wire('boolean-property-path', 'through a relation', () => Person.select((p) => p.name).where((p) => p.bestFriend.isRealPerson)),
    wire('boolean-property-outer', 'of the node around', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(p.isRealPerson)))),
    wire('untyped-property', 'a literal property that states no datatype may hold a boolean, so it is taken as a part', () =>
      Article.select((a) => a.title).where((a) => a.title.equals('Dikes').and(a.legacyId)),
    ),
    wire('untyped-property-not', 'and negated', () => Article.select((a) => a.title).where((a) => (a.legacyId as any).not())),
    refused('untyped-property-alone', 'but not alone', () => Article.select((a) => a.title).where((a) => a.legacyId as any)),
    refused('other-datatype', 'one that states another datatype is no condition', () => Article.select((a) => a.title).where((a) => a.publishedOn as any)),
    refused('other-datatype-last', 'nor a part of one', () => Article.select((a) => a.title).where((a) => a.published.and(a.publishedOn as any))),
    refused('other-datatype-not', 'nor negated', () => Article.select((a) => a.title).where((a) => (a.publishedOn as any).not())),
    refused('relation', 'nor is a relation', () => Person.select((p) => p.name).where((p) => p.friends as any)),
    refused('relation-last', 'also as a part', () => Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.bestFriend as any))),
    refused('node', 'nor a node', () => Person.select((p) => p.name).where((p) => p as any)),
  ]),

  feature('where.quantifiers', 'Conditions on the members of a relation', [
    wire('some', 'some member', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa')))),
    wire('every', 'every member', () => Person.select((p) => p.name).where((p) => p.friends.every((f) => f.name.equals('Moa')))),
    wire('none', 'no member', () => Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess')))),
    wire('some-and', 'two conditions on one member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(f.hobby.equals('Go')))),
    ),
    wire('every-or', 'an alternative for every member', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.name.equals('Moa').or(f.name.equals('Jinx')))),
    ),
    wire('nested-path', 'on a relation of a relation', () =>
      Person.select((p) => p.name).where((p) => p.bestFriend.friends.some((f) => f.name.equals('Moa'))),
    ),
    wire('set-of-set', 'on a path through two multi-valued relations', () =>
      Person.select((p) => p.name).where((p) => p.friends.friends.some((f) => f.name.equals('Moa'))),
    ),
    wire('member-path', 'a nested path of the member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.bestFriend.name.equals('Moa'))),
    ),
    wire('member-itself', 'the member itself', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(entity('p2'))))),
    wire('member-one-of', 'the member is one of', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.oneOf([entity('p2'), entity('p3')]))),
    ),
    wire('member-defined', 'the member has a value', () => Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.isDefined()))),
    wire('comparison', 'a comparison', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.birthDate.lt(new Date('2000-01-01')))),
    ),
    wire('untyped-relation', 'on a relation that names neither a shape nor a class: the members are read as the root shape, and the key says so', () =>
      Article.select((a) => a.title).where((a) => (a.sources as any).some((s: any) => s.label.equals('Archive'))),
    ),
    wire('untyped-relation-none', 'the same with another quantifier', () =>
      Article.select((a) => a.title).where((a) => (a.sources as any).none((s: any) => s.label.equals('Archive'))),
    ),
    wire('outer-path', 'compared with a path of the outer node: `^.`', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(p.bestFriend.name))),
    ),
    wire('two-of-the-member', 'two conditions, one between two properties of the member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(f.name.equals(f.hobby)))),
    ),
    wire('some-not', '`.not()` of `some` is `none`', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.hobby.equals('Chess')).not()),
    ),
    wire('none-not', '`.not()` of `none` is `some`', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess')).not()),
    ),
    wire('every-not', '`.not()` of `every` is `some` of the negated condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals('Chess')).not()),
    ),
    wire('some-of-not', '`some` of a negated condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.hobby.equals('Chess').not())),
    ),
    wire('none-of-not', '`none` of a negated condition is written as `every`', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess').not())),
    ),
    wire('every-of-not', '`every` of a negated condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals('Chess').not())),
    ),
    wire('in-expression', 'a computed condition on the member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(3))),
    ),
    refused('not-a-condition', 'the callback must return a condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name as never)),
    ),
    wire('boolean-property', 'a boolean property of the member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.isRealPerson.and(f.name.equals('Moa')))),
    ),
    wire('boolean-property-alone', 'and nothing else', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.isRealPerson))),
    wire('boolean-property-every-one', '`every` of it', () => Person.select((p) => p.name).where((p) => p.friends.every((f) => f.isRealPerson))),
    refused('relation-alone', 'a relation of the member is no condition', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends as any))),
    wire('boolean-property-every', 'one that stands alone: an `and` of one', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.isRealPerson.not())),
    ),
    wire('filtered-some', '`some` of a filtered relation: the filter and the condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).some((f) => f.name.equals('Moa'))),
    ),
    wire('filtered-none', '`none` likewise', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).none((f) => f.name.equals('Moa'))),
    ),
    wire('filtered-every', '`every`: no member that passes the filter and fails the condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.name.equals('Moa'))),
    ),
    wire('filtered-every-not', 'and its `not`', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.name.equals('Moa')).not()),
    ),
    wire('filtered-equals', 'a filter before `equals`', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).equals(entity('p2'))),
    ),
    wire('filtered-nested', 'a quantifier on the member comes before the filter', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.friends.some((g) => g.name.equals('Moa'))),
      ),
    ),
    wire('filtered-cast', 'after a cast', () =>
      Person.select((p) => p.name).where((p) =>
        p.pets.as(Dog).where((d) => d.guardDogLevel.gt(1)).some((d) => d.bestFriend.isDefined()),
      ),
    ),
    refused('filtered-path', 'a filter before a property', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).name.equals('Moa')),
    ),
    wire('filtered-earlier', 'a filter on an earlier relation: a quantifier on that relation', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.some((f) => f.name.equals('Moa'))),
    ),
    wire('outer-prebuilt', 'a condition made before, used two quantifiers further in', () =>
      Person.select((p) => p.name).where((p) => {
        const moa = p.name.equals('Moa');
        return p.friends.some((f) => f.friends.some((g) => g.hobby.equals('Chess').and(moa)));
      }),
    ),
    wire('outer-alone', 'a condition on the outer node only', () => Person.select((p) => p.name).where((p) => p.friends.every(() => p.name.equals('Moa')))),
  ]),

  feature('where.quantifier-bare', 'Quantifiers without a condition, and filters before a later quantifier', [
    wire('some', 'some member at all', () => Person.select((p) => p.name).where((p) => p.friends.some())),
    wire('none', 'no member at all', () => Person.select((p) => p.name).where((p) => p.friends.none())),
    wire('filtered-some', 'a member that passes the filter', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).some()),
    ),
    wire('filtered-none', 'no member that passes it', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).none()),
    ),
    wire('nested', 'inside another quantifier', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.pets.none()))),
    wire('earlier-none', '`none` after a filter on an earlier relation', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.none((f) => f.name.equals('Moa'))),
    ),
    wire('earlier-every', '`every` after one', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.every((f) => f.name.equals('Moa'))),
    ),
    wire('earlier-equals', '`equals` after one', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.equals(entity('p2'))),
    ),
    wire('earlier-far', 'with a relation between the filter and the quantifier', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.where((f) => f.hobby.equals('Chess')).bestFriend.friends.some((f) => f.name.equals('Moa')),
      ),
    ),
    wire('earlier-outer', 'the condition stands one node further in than it is written, which its outer paths count', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.where((f) => f.hobby.neq(p.hobby)).friends.some((g) => g.name.neq(p.name)),
      ),
    ),
    refused('earlier-size', 'a count after a filter', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.size().gt(1)),
    ),
  ]),

  feature('where.outer', 'Paths of the nodes around a member (`^`)', [
    wire('node', 'the outer node itself', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.bestFriend.equals(p)))),
    wire('node-is-member', 'the member is the outer node', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(p)))),
    wire('node-on-the-left', 'the outer node on the left', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => p.equals(f)))),
    wire('left', 'an outer property on the left', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => p.name.equals(f.name)))),
    wire('one-of', 'members of a list', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.oneOf([p, p.bestFriend])))),
    wire('not-equals', 'with an operator', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.neq(p.name)))),
    wire('operators', 'two on one member', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.birthDate.lt(p.birthDate).and(f.name.neq(p.name)))),
    ),
    wire('quantifier', 'a quantifier on a relation of the outer node; inside it that node is still one out', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => p.friends.some((g) => g.name.equals(f.hobby)))),
    ),
    wire('two-out', 'two nodes out', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals(p.name).and(g.hobby.equals(f.hobby))))),
    ),
    wire('size', 'a number of values of the outer node', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.size().gt(p.friends.size()))),
    ),
    wire('size-left', 'on the left', () => Person.select((p) => p.name).where((p) => p.friends.some(() => p.friends.size().gt(1)))),
    wire('computed', 'in a computed value', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(p.name.strlen())))),
    wire('cast', 'with a cast', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(p.pets.as(Dog).guardDogLevel)))),
    wire('boolean', 'a boolean property of the outer node beside a condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => p.isRealPerson.and(f.name.equals('Moa')))),
    ),
    wire('every', 'in `every`', () => Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals(p.hobby)))),
    wire('filtered', 'in the filter and in the quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).some((f) => f.name.neq(p.name))),
    ),
    wire('implicit-some', 'a set compared with a node of the same node: the set is a quantifier, so the path is one out', () =>
      Person.select((p) => p.name).where((p) => p.friends.equals(p.bestFriend)),
    ),
    wire('minus', 'in `minus`', () => Person.select((p) => p.name).minus((p) => p.friends.some((f) => f.name.equals(p.name)))),
    wire('sort-filter', 'in the filter of a sort key', () =>
      Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).name),
    ),
    sent('count', 'in a count', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(p.name))).count()),
    wire('update', 'in the filter of an update', () =>
      Person.update({hobby: 'Go'}).where((p) => p.friends.some((f) => f.name.equals(p.name))),
    ),
    wire('delete', 'in that of a delete', () => Person.deleteWhere((p) => p.friends.some((f) => f.name.equals(p.name)))),
    refused('other-query', 'a path of another query', () => {
      let other: any;
      Person.select((p) => p.name).where((p) => {
        other = p;
        return p.name.equals('Moa');
      }).toJSON();
      return Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(other.name)));
    }),
  ]),

  feature('where.node-path', 'Nodes compared with the end of a path', [
    wire('path', 'another relation', () => Person.select((p) => p.name).where((p) => p.bestFriend.equals(p.firstPet as any))),
    wire('subject', 'the subject on the right', () => Person.select((p) => p.name).where((p) => p.bestFriend.equals(p))),
    wire('subject-left', 'on the left', () => Person.select((p) => p.name).where((p) => p.equals(p.bestFriend))),
  ]),

  feature('where.match', 'Conditions on the nodes of a shape that no relation reaches (`match`)', [
    wire('some', 'some node that fits', () => Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).some())),
    wire('some-condition', 'and meets a condition', () =>
      Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).some((a) => a.title.equals('Dikes'))),
    ),
    wire('none', 'no node that fits', () => Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).none())),
    wire('every', 'every one that fits', () =>
      Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).every((a) => a.title.equals('Dikes'))),
    ),
    wire('every-node', 'without a condition: all nodes of the shape', () =>
      Person.select((p) => p.name).where((p) => Article.match().some((a) => a.title.equals(p.name))),
    ),
    wire('size', 'their number', () => Person.select((p) => p.name).where(() => Article.match().size().gt(1))),
    refused('filtered-size', 'the number of those that fit', () =>
      Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).size().gt(1)),
    ),
    wire('then-relation', 'a quantifier on a relation of theirs', () =>
      Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).author.friends.some((f: any) => f.name.equals('Moa'))),
    ),
    wire('cast-relation', 'on one that is cast', () =>
      Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).topics.as(Topic).some((t: any) => t.name.equals('Birds'))),
    ),
    wire('nested', 'inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => Article.match((a) => a.author.equals(f).and(a.title.equals(p.name))).some())),
    ),
    wire('minus', 'in `minus`', () => Person.select((p) => p.name).minus((p) => Article.match((a) => a.author.equals(p)).some())),
    wire('delete', 'in the filter of a delete', () => Person.deleteWhere((p) => Article.match((a) => a.author.equals(p)).none())),
  ]),

  feature('where.quantifier-nesting', 'Quantifiers inside quantifiers', [
    wire('some-some', 'some, some', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals('Moa')))),
    ),
    wire('some-none', 'some, none', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.none((g) => g.name.equals('Moa')))),
    ),
    wire('some-every', 'some, every', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.every((g) => g.name.equals('Moa')))),
    ),
    wire('every-some', 'every, some', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.some((g) => g.name.equals('Moa')))),
    ),
    wire('every-none', 'every, none', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.none((g) => g.name.equals('Moa')))),
    ),
    wire('every-every', 'every, every', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.every((g) => g.name.equals('Moa')))),
    ),
    wire('none-some', 'none, some', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.some((g) => g.name.equals('Moa')))),
    ),
    wire('none-none', 'none, none', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.none((g) => g.name.equals('Moa')))),
    ),
    wire('none-every', 'none, every', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.every((g) => g.name.equals('Moa')))),
    ),
    wire('three', 'three levels', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.pets.some((x) => x.isIri())))),
    ),
    wire('chain-inside', 'a chain inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals('Moa')).and(f.name.equals('Jinx')))),
    ),
    wire('chain-inside-every', 'a chain inside `every`', () =>
      Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.some((g) => g.name.equals('Moa')).or(f.name.equals('Jinx')))),
    ),
    wire('chain-inside-none', 'a chain inside `none`', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.some((g) => g.name.equals('Moa')).and(f.name.equals('Jinx')))),
    ),
  ]),

  feature('where.quantifier-logic', 'Quantifiers combined with other conditions', [
    wire('and-condition', 'a quantifier, and a plain condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy'))),
    ),
    wire('and-boolean-property', 'a quantifier, and a boolean property', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.isRealPerson)),
    ),
    refused('and-relation', 'and a relation, which is no condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.bestFriend as any)),
    ),
    wire('or-condition', 'a quantifier, or a plain condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).or(p.name.equals('Semmy'))),
    ),
    wire('and-quantifier', 'two quantifiers', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.none((x) => x.isBlank()))),
    ),
    wire('and-same-relation', 'two quantifiers on one relation do not merge', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.friends.some((f) => f.name.equals('Moa'))),
      ),
    ),
    wire('or-quantifier', 'either of two quantifiers', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).or(p.friends.every((f) => f.name.equals('Moa')))),
    ),
    wire('chain-and', 'a chain of three nests to the left', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).and(p.hobby.equals('Go')),
      ),
    ),
    wire('chain-mixed', 'and, then or, then and', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends
          .some((f) => f.name.equals('Jinx'))
          .and(p.name.equals('Semmy'))
          .or(p.hobby.equals('Go'))
          .and(p.pets.some((x) => x.isIri())),
      ),
    ),
    wire('and-pair', 'and a merged pair', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy').and(p.hobby.equals('Go'))),
      ),
    ),
    wire('and-chain', 'and another chain', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.some((x) => x.isIri()).or(p.name.equals('Semmy'))),
      ),
    ),
    wire('and-computed', 'and a computed condition', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.strlen().gt(3))),
    ),
    wire('not-and', 'the negation of a chain turns every part around', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).not()),
    ),
    wire('not-or', 'the negation of an `or` chain', () =>
      Person.select((p) => p.name).where((p) => p.friends.none((f) => f.name.equals('Jinx')).or(p.name.equals('Semmy')).not()),
    ),
    wire('not-chain-quantifiers', 'the negation of a chain of quantifiers', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.every((x) => x.isIri())).not(),
      ),
    ),
    wire('not-unwraps', 'a negated condition in the chain loses its `not`', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy').not()).not()),
    ),
    wire('not-chain-three', 'the negation of three', () =>
      Person.select((p) => p.name).where((p) =>
        p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).or(p.hobby.equals('Go')).not(),
      ),
    ),
    wire('not-twice', 'negated twice', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).not().not()),
    ),
    refused('condition-first', 'a plain condition cannot be followed by a quantifier: put the quantifier first', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Semmy').and(p.friends.some((f) => f.name.equals('Jinx')) as never)),
      EITHER_ORDER,
    ),
    refused('condition-first-or', 'the same for `or`', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Semmy').or(p.friends.some((f) => f.name.equals('Jinx')) as never)),
      EITHER_ORDER,
    ),
  ]),

  feature('where.cast', 'Casts in conditions', [
    wire('declaring-shape', 'the segment names the shape that declares the property, not the one cast to', () =>
      Notice.select((n) => n.digits).where((n) => n.entries.as(PressReleaseShape).status.equals('draft')),
    ),
    wire('quantifier-target', 'a quantifier names the shape cast to', () =>
      Notice.select((n) => n.digits).where((n) => n.entries.as(PressReleaseShape).some((e) => e.status.equals('draft'))),
    ),
    wire('path', 'a cast path: `as(…)` is part of the key', () => Person.select((p) => p.name).where((p) => p.pets.as(Dog).guardDogLevel.equals(2))),
    wire('quantifier', 'a quantifier on a cast relation', () =>
      Person.select((p) => p.name).where((p) => p.pets.as(Dog).some((d) => d.guardDogLevel.gt(2))),
    ),
    wire('quantifier-every', '`every` on a cast relation', () =>
      Person.select((p) => p.name).where((p) => p.pets.as(Dog).every((d) => d.guardDogLevel.equals(2))),
    ),
    wire('quantifier-none', '`none` on a cast relation', () =>
      Person.select((p) => p.name).where((p) => p.pets.as(Dog).none((d) => d.guardDogLevel.equals(2))),
    ),
    wire('same-shape', 'a cast to the declared shape is not written', () => Person.select((p) => p.name).where((p) => p.pets.as(Pet).some((x) => x.isIri()))),
    wire('nested-quantifier', 'a cast inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.pets.as(Dog).some((d) => d.guardDogLevel.gt(2)))),
    ),
    wire('inside-quantifier', 'a cast path inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.firstPet.as(Dog).guardDogLevel.gt(2))),
    ),
    wire('employee', 'in an inline filter', () =>
      Person.select((p) => p.friends.as(Employee).where((e) => e.department.equals('Sales')).name),
    ),
    wire('merged', 'merged with another condition', () =>
      Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.gt(2).and(p.name.equals('Moa'))),
    ),
    wire('two-segments', 'casts at two segments', () =>
      Person.select((p) => p.name).where((p) => p.bestFriend.as(Employee).firstPet.as(Dog).guardDogLevel.gt(2)),
    ),
    wire('unshaped-relation', 'casting a relation that declares no shape', () =>
      Article.select((a) => a.title).where((a) => a.license.as(Topic).name.equals('CC0')),
    ),
    wire('computed', 'a cast path in a computed condition', () =>
      Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.plus(1).gt(2)),
    ),
  ]),

  feature('where.existence', 'Having a value', [
    wire('defined', 'a literal has a value', () => Person.select((p) => p.name).where((p) => p.hobby.isDefined())),
    wire('list-defined', 'an ordered list has a value', () => Article.select((a) => a.title).where((a) => (a.keywords as any).isDefined())),
    wire('not-defined', 'a literal has none', () => Person.select((p) => p.name).where((p) => p.hobby.isNotDefined())),
    wire('relation', 'a relation has a value', () => Person.select((p) => p.name).where((p) => p.bestFriend.isDefined())),
    wire('relation-not', 'a relation has none', () => Person.select((p) => p.name).where((p) => p.bestFriend.isNotDefined())),
    wire('nested', 'on a nested path', () => Person.select((p) => p.name).where((p) => p.bestFriend.hobby.isDefined())),
    wire('and', 'S-expressions never merge', () => Person.select((p) => p.name).where((p) => p.hobby.isDefined().and(p.name.equals('Moa')))),
    wire('or', 'in an `or`', () => Person.select((p) => p.name).where((p) => p.hobby.isNotDefined().or(p.hobby.equals('Chess')))),
  ]),

  feature('where.terms', 'Tests on the kind of term', [
    wire('subject-iri', 'the subject is an IRI', () => Person.select((p) => p.name).where((p) => p.isIri())),
    wire('subject-blank', 'the subject is a blank node', () => Person.select((p) => p.name).where((p) => p.isBlank())),
    wire('relation-iri', 'a relation holds an IRI', () => Person.select((p) => p.name).where((p) => p.bestFriend.isIri())),
    wire('relation-blank', 'a relation holds a blank node', () => Person.select((p) => p.name).where((p) => p.bestFriend.isBlank())),
    wire('not', 'negated', () => Person.select((p) => p.name).where((p) => p.isIri().not())),
    wire('string-of-node', 'the IRI as a string', () => Person.select((p) => p.name).where((p) => p.str().startsWith('https://'))),
    wire('string-of-relation', 'the IRI of a relation as a string', () => Person.select((p) => p.name).where((p) => p.bestFriend.str().contains('p2'))),
  ]),

  feature('where.size', 'Conditions on the number of values', [
    wire('equals', 'exactly', () => Person.select((p) => p.name).where((p) => p.friends.size().equals(2))),
    wire('eq', '`eq`', () => Person.select((p) => p.name).where((p) => p.friends.size().eq(2))),
    wire('neq', '`neq`', () => Person.select((p) => p.name).where((p) => p.friends.size().neq(2))),
    wire('not-equals', '`notEquals`', () => Person.select((p) => p.name).where((p) => p.friends.size().notEquals(2))),
    wire('gt', '`gt`', () => Person.select((p) => p.name).where((p) => p.friends.size().gt(2))),
    wire('greater-than', '`greaterThan`', () => Person.select((p) => p.name).where((p) => p.friends.size().greaterThan(2))),
    wire('gte', '`gte`', () => Person.select((p) => p.name).where((p) => p.friends.size().gte(2))),
    wire('greater-than-or-equal', '`greaterThanOrEqual`', () => Person.select((p) => p.name).where((p) => p.friends.size().greaterThanOrEqual(2))),
    wire('lt', '`lt`', () => Person.select((p) => p.name).where((p) => p.friends.size().lt(2))),
    wire('less-than', '`lessThan`', () => Person.select((p) => p.name).where((p) => p.friends.size().lessThan(2))),
    wire('lte', '`lte`', () => Person.select((p) => p.name).where((p) => p.friends.size().lte(2))),
    wire('less-than-or-equal', '`lessThanOrEqual`', () => Person.select((p) => p.name).where((p) => p.friends.size().lessThanOrEqual(2))),
    wire('literal', 'of a multi-valued literal', () => Person.select((p) => p.name).where((p) => p.nickNames.size().gt(0))),
    wire('nested', 'of a nested relation', () => Person.select((p) => p.name).where((p) => p.bestFriend.friends.size().gt(1))),
    wire('in-quantifier', 'inside a quantifier', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.size().gt(1)))),
    wire('and', 'with another condition', () => Person.select((p) => p.name).where((p) => p.friends.size().gt(1).and(p.name.equals('Moa')))),
    wire('second', 'as the second condition', () => Person.select((p) => p.name).where((p) => p.name.equals('Semmy').and(p.friends.size().gt(1)))),
    wire('not', 'negated', () => Person.select((p) => p.name).where((p) => p.friends.size().gt(1).not())),
    wire('one-of', 'one of several numbers', () => Person.select((p) => p.name).where((p) => p.friends.size().oneOf([1, 2]))),
    wire('not-one-of', 'none of them', () => Person.select((p) => p.name).where((p) => p.friends.size().notOneOf([1, 2]))),
    wire('one-of-member', 'as one of the values of a list', () => Metric.select((m) => m.count).where((m) => m.count.oneOf([m.scores.size() as any, 7]))),
    wire('two-sizes', 'compared with another count', () => Person.select((p) => p.name).where((p) => p.friends.size().gt(p.nickNames.size()))),
    wire('against-property', 'compared with a property', () => Metric.select((m) => m.count).where((m) => m.scores.size().gt(m.count))),
    wire('argument', 'as the right side of a property', () => Metric.select((m) => m.count).where((m) => m.count.gt(m.scores.size() as any))),
    wire('argument-equals', 'also for equality', () => Metric.select((m) => m.count).where((m) => m.count.equals(m.scores.size()))),
    wire('in-filter', 'in an inline filter', () => Person.select((p) => p.friends.where((f) => f.friends.size().gt(1)).name)),
    refused('filtered', 'of a filtered relation', () =>
      Person.select((p) => p.name).where((p) => p.friends.where((f) => f.name.equals('Moa')).size().gt(1)),
    ),
  ]),

  feature('where.special-labels', 'Labels that read like something else', [
    wire('type', 'a filter on the inherited `label` property', () =>
      Person.select((p) => p.name).where((p) => (p as any).label.equals('Moa')),
    ),
    wire('type-property', 'a filter on the inherited `type` property', () =>
      Person.select((p) => p.name).where((p) => (p as any).type.equals(field('Topic'))),
    ),
    wire('count-property', 'a property named `count`', () => Metric.select((m) => m.count).where((m) => m.count.gt(1).and(m.score.gt(1)))),
  ]),

  feature('context', 'Values that are known only when the query runs', [
    wire('subject', 'as the subject', () => Person.select((p) => p.name).for(getQueryContext('user'))),
    wire('subject-set', 'a context that is already set is resolved for the subject', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.select((p) => p.name).for(getQueryContext('user'));
    }),
    wire('subject-after-null', 'without a value it takes back `.for(null)`', () => Person.select((p) => p.name).for(null).for(getQueryContext('user'))),
    wire('subject-set-after-null', 'and so it does with a value', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.select((p) => p.name).for(null).for(getQueryContext('user'));
    }),
    wire('subject-then-changed', 'the subject is resolved at the call: a later value does not count', () => {
      setQueryContext('user', entity('p3'), Person);
      const query = Person.select((p) => p.name).for(getQueryContext('user'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('subject-then-set', 'a reference at the call stays one, also when the context gets a value later', () => {
      const query = Person.select((p) => p.name).for(getQueryContext('user'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('subjects-then-changed', '`.forAll` resolves at the call too', () => {
      setQueryContext('user', entity('p3'), Person);
      const query = Person.select((p) => p.name).forAll([getQueryContext('user'), entity('p1')]);
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('update-target-then-changed', 'the target of an update likewise', () => {
      setQueryContext('user', entity('p3'), Person);
      const query = Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('update-target-then-set', 'and when it is set only later', () => {
      const query = Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('upsert-target-then-changed', 'the target of an upsert likewise', () => {
      setQueryContext('user', entity('p3'), Person);
      const query = Person.upsert({hobby: 'Chess'}).for(getQueryContext('user'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('remove-then-changed', 'a removed value is resolved when the query is serialized: the later value counts', () => {
      setQueryContext('user', entity('p3'), Person);
      const query = Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('remove-then-set', 'so it may get its value after the call', () => {
      const query = Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
      setQueryContext('user', entity('p4'), Person);
      return query;
    }),
    wire('add-set', 'an added value stays a reference', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.update({friends: {add: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
    }),
    wire('where', 'compared with a relation', () => Person.select((p) => p.name).where((p) => p.bestFriend.equals(getQueryContext('user')))),
    wire('where-set', 'a context that is set is still written as a reference in a condition', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.select((p) => p.name).where((p) => p.bestFriend.equals(getQueryContext('user')));
    }),
    wire('where-subject', 'compared with the subject', () => Person.select((p) => p.name).where((p) => p.equals(getQueryContext('user')))),
    wire('where-set-relation', 'compared with a multi-valued relation', () =>
      Person.select((p) => p.name).where((p) => p.friends.equals(getQueryContext('user'))),
    ),
    wire('where-some', 'inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(getQueryContext('user')))),
    ),
    wire('one-of', 'in a list of nodes', () =>
      Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([getQueryContext('user') as any, entity('p2')])),
    ),
    wire('path', 'a property of the context', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.name.equals(user.name));
    }),
    wire('path-nested', 'a longer path of the context', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.name.equals(user.bestFriend.name));
    }),
    wire('path-through-set', 'also through several values', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.name.equals(user.friends.bestFriend.name as any));
    }),
    wire('path-same-node', 'two contexts that stand for one node are read as that node: here one value has to be both texts, as with one context', () => {
      setQueryContext('user', entity('p3'), Person);
      setQueryContext('author', entity('p3'), Person);
      return Person.select((p) => p.name).where(() =>
        getQueryContext<Person>('user').nickNames.equals('Jin' as any).and(getQueryContext<Person>('author').nickNames.equals('J' as any)));
    }),
    wire('path-shape', 'with its shape as the second argument, before the context has a value', () => {
      const user = getQueryContext('user', Person);
      return Person.select((p) => p.name).where((p) => p.name.equals(user.bestFriend.name));
    }),
    wire('path-shape-override', 'a context that is set is read as the shape that is asked', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.select((p) => p.name).where((p) => p.name.equals(getQueryContext('user', Employee).name));
    }),
    refused('path-unset', 'a property of a context without a value and without a shape', () =>
      Person.select((p) => p.name).where((p) => p.name.equals(getQueryContext<Person>('user').name)),
    ),
    wire('path-cast', 'a cast on the way', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.name.equals(user.bestFriend.as(Employee).department as any));
    }),
    wire(
      'path-other-shape',
      'a property of the context, whose shape is not the one that is read: a cast says so',
      () => {
        setQueryContext('user', entity('p3'), Person);
        const user = getQueryContext<Person>('user');
        return Article.select((a) => a.title).where((a) => a.author.name.equals(user.name));
      },
    ),
    wire('minus', 'in `minus`', () => Person.select((p) => p.name).minus((p) => p.equals(getQueryContext('user')))),
    wire('inline-filter', 'in an inline filter', () =>
      Person.select((p) => p.friends.where((f) => f.bestFriend.equals(getQueryContext('user'))).name),
    ),
    wire('update-target', 'as the target of an update', () => Person.update({hobby: 'Chess'}).for(getQueryContext('user'))),
    wire('update-target-set', 'a context that is set gives its id', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
    }),
    wire('update-value-set', 'as a value it stays a reference', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.update({bestFriend: getQueryContext<Person>('user') as any}).for(entity('p1'));
    }),
    wire('update-computed', 'a value computed from a property of the context', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.update(() => ({name: user.name.ucase()})).for(entity('p1'));
    }),
    wire('delete-set', 'and among the ids of a delete', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.delete(getQueryContext('user') as any);
    }),
    wire('upsert-target', 'as the target of an upsert', () => Person.upsert({hobby: 'Chess'}).for(getQueryContext('user'))),
    wire('update-value', 'as a value', () => Person.update({bestFriend: getQueryContext<Person>('user') as any}).for(entity('p1'))),
    wire('create-value', 'as a value in a list', () => Person.create({friends: [entity('p2'), getQueryContext<Person>('user') as any]})),
    wire('add', 'as an added value', () => Person.update({friends: {add: [getQueryContext<Person>('user') as any]}}).for(entity('p1'))),
    wire('remove-set', 'as a removed value, when the context is set', () => {
      setQueryContext('user', entity('p3'), Person);
      return Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
    }),
    wire('delete', 'as the node to delete', () => Person.delete(getQueryContext('user') as any)),
    wire('path-override', 'a property the shape of the context declares again names that shape', () => {
      setQueryContext('user', entity('p3'), Employee);
      const user = getQueryContext<Employee>('user');
      return Person.select((p) => p.name).where((p) => p.name.equals(user.name));
    }),
    wire('path-argument', 'as the argument of a function', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Article.select((a) => a.title).where((a) => a.title.contains(user.name as any));
    }),
    wire('path-field', 'a property of the context as a field: a computed one', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => ({mine: p.name, theirs: user.name}));
    }),
    wire('path-field-other-shape', 'the same on another shape', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Article.select((a) => ({title: a.title, theirs: user.name}));
    }),
    wire('path-size', 'the number of values of a property of the context', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.friends.size().gt(user.friends.size() as any));
    }),
    wire('path-size-first', 'compared with a number', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where(() => user.friends.size().gt(1));
    }),
    wire('path-size-other-shape', 'on another shape: with the cast', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Article.select((a) => a.title).where((a) => a.wordCount.gt(user.friends.size() as any));
    }),
    refused('sort', 'a property of the context is no sort key', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).orderBy(() => user.name);
    }),
    wire('sort-computed', 'a computed key may use it', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).orderBy((p) => p.name.equals(user.name));
    }),
    wire('quantifier', 'a condition on a relation of the context', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where(() => user.friends.some((f) => f.name.equals('Moa')));
    }),
    wire('quantifier-every', 'on a longer one, for every member', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where(() => user.bestFriend.friends.every((f) => f.name.equals('Moa')));
    }),
    wire('quantifier-none', 'on another shape: with the cast; beside another condition', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Article.select((a) => a.title).where((a) => user.friends.none((f) => f.name.equals('Moa')).and(a.title.equals('x')));
    }),
    wire('quantifier-negated', 'negated, and compared with a node', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where(() => user.friends.equals(entity('p2')).not());
    }),
    wire('quantifier-inside', 'inside a quantifier', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.select((p) => p.name).where((p) => p.friends.some((f) => user.friends.some((g) => g.bestFriend.equals(f as any))));
    }),
    wire('update-computed-nested', 'a value computed from a longer path', () => {
      setQueryContext('user', entity('p3'), Person);
      const user = getQueryContext<Person>('user');
      return Person.update(() => ({name: user.bestFriend.name.ucase()})).for(entity('p1'));
    }),
    refused('subjects-unset', 'without a value in `.forAll`', () => Person.select((p) => p.name).forAll([getQueryContext('user'), entity('p1')])),
    refused('remove-unset', 'without a value in `{remove}`', () =>
      Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1')),
    ),
  ]),

  feature('context.server', 'A context whose value only the server knows: a reference in every place', [
    wire('subject', 'as the subject', () => Person.select((p) => p.name).for(account)),
    wire('subjects', 'in `.forAll`', () => Person.select((p) => p.name).forAll([account, entity('p1')])),
    wire('count', 'in a count', () => Person.select().forAll([account]).toCount()),
    wire('where', 'in a condition', () => Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(account)))),
    wire('path', 'a path of it: the shape is the one of the definition', () => Person.select((p) => p.name).where((p) => p.name.equals(account.bestFriend.name))),
    wire('update', 'as the target and as a value', () => Person.update({bestFriend: account as any}).for(account)),
    wire('add-remove', 'in `{add}` and `{remove}`', () => Person.update({friends: {add: [account as any], remove: [account as any, entity('p2')]}}).for(entity('p1'))),
    wire('delete', 'as the node to delete', () => Person.delete(account as any)),
    wire('by-name', '`getQueryContext` gives the same one', () => Person.select((p) => p.name).for(getQueryContext('account'))),
    refused('set', 'the client cannot give it a value', () => {
      setQueryContext('account', entity('p3'), Person);
      return Person.select((p) => p.name).for(account);
    }),
    refused('other-shape', 'defined again with another shape', () => Employee.select((p) => p.name).for(defineServerContext('account', Employee))),
  ]),
];
