import {AskBuilder} from '../../../queries/AskBuilder';
import {SelectBuilder} from '../../../queries/QueryBuilder';
import {TriplesBuilder} from '../../../queries/TriplesBuilder';
import {getQueryContext} from '../../../queries/QueryContext';
import {Expr} from '../../../expressions/Expr';
import {graphs} from '../../../ontologies/graphs';
import {ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, ShapesGraph} from '../../../shapes/NamedGraph';
import {Shape} from '../../../shapes/Shape';
import {feature, refused, sent, wire} from '../define';
import {Article, Dog, Employee, entity, field, Metric, Notice, Person, PersonCard} from './common';

const turtle = (text: string) => ({mediaType: 'text/turtle' as const, text});

export const readFeatures = [
  feature('count', 'How many instances match', [
    sent('shape', '`Person.count()`', () => Person.count()),
    sent('where', 'of a filtered select', () => Person.select().where((p) => p.name.equals('Semmy')).count()),
    wire('to-count', '`.toCount()` is the same query, not sent', () => Person.select().where((p) => p.name.equals('Semmy')).toCount()),
    sent('projection-dropped', 'fields, sorting and paging are dropped', () =>
      Person.select((p) => [p.name, p.friends.name]).orderBy((p) => p.name).where((p) => p.name.equals('Semmy')).limit(10).offset(20).count(),
    ),
    sent('one-subject', 'of one node', () => Person.select().for(entity('p1')).count()),
    sent('subjects', 'of several nodes', () => Person.select().forAll([entity('p1'), entity('p2')]).count()),
    sent('minus', 'with exclusions', () => Person.select().minus(Employee).minus((p) => p.hobby).count()),
    wire('context', 'of a node known at run time', () => Person.select().for(getQueryContext('user')).toCount()),
    wire('context-where', 'a context in the condition', () => Person.select().where((p) => p.bestFriend.equals(getQueryContext('user'))).toCount()),
    wire('nobody', 'of `.for(null)`', () => Person.select().for(null).toCount()),
    wire('nobody-where', 'of `.for(null)` with a condition', () => Person.select().where((p) => p.name.equals('Semmy')).for(null).toCount()),
    wire('nobody-list', 'of an empty list', () => Person.select().forAll([]).toCount()),
    wire('one', '`.one()` is dropped too', () => Person.select().one().toCount()),
    sent('graphs', 'from named graphs', () => Person.select().from('urn:graph:a').count()),
    wire('graphs-on-count', '`from` on the count itself', () => Person.select().toCount().from(['urn:graph:a', graphs.default])),
    wire('everything', 'the key order of a full count', () =>
      Person.select().from('urn:graph:a').minus(Employee).where((p) => p.name.equals('Moa')).forAll([entity('p1')]).toCount(),
    ),
    wire('aggregate-where', 'a condition with `max` does not name its feature here', () =>
      Metric.select().where((m) => m.scores.max().gt(10)).toCount(),
    ),
    refused('root-shape', 'on the root shape', () => Shape.count()),
  ]),

  feature('ask', 'Whether something exists', [
    sent('by-id', '`Person.exists(id)`', () => Person.exists(entity('p1'))),
    wire('nobody', 'whether nobody exists: what `.for(null).exists()` would send', () => AskBuilder.of({shapeClass: Person, nullSubject: true})),
    wire('nobody-shapeless', 'the same without a shape', () => AskBuilder.forNode(null)),
    wire('nobody-list', 'whether any of an empty list exists', () => AskBuilder.of({shapeClass: Person, subjects: []})),
    sent('by-string', 'the id as a string', () => Person.exists('ex:p1')),
    sent('context-where', 'a context in the condition', () => Person.select().where((p) => p.bestFriend.equals(getQueryContext('user'))).exists()),
    sent('where', 'whether anything matches', () => Person.select().where((p) => p.name.equals('Semmy')).exists()),
    sent('projection-dropped', 'fields, sorting and paging are dropped', () =>
      Person.select((p) => p.friends.name).orderBy((p) => p.name).for(entity('p1')).offset(10).limit(50).exists(),
    ),
    sent('subjects', 'any of several nodes', () => Person.select().forAll([entity('p1'), entity('p2')]).exists()),
    sent('minus', 'with exclusions', () => Person.select().minus(Employee).minus((p) => p.name.equals('Moa')).exists()),
    sent('graphs', 'in named graphs', () => Person.select().from('urn:graph:a').where((p) => p.name.equals('Moa')).exists()),
    sent('quantifier', 'with a quantifier', () => Person.select().where((p) => p.friends.some((f) => f.name.equals('Moa'))).exists()),
    sent('shapeless', 'under any type: no `shape`', () => Shape.exists(entity('p1'))),
    wire('shapeless-builder', 'the same on the builder', () => AskBuilder.forNode(entity('p1'))),
    wire('shapeless-graphs', 'in named graphs', () => AskBuilder.forNode(entity('p1')).from(['urn:graph:a', 'urn:graph:b'])),
    refused('no-graphs', 'an empty list of graphs', () => AskBuilder.forNode(entity('p1')).from([])),
  ]),

  feature('group-by', 'Grouping and aggregates', [
    wire('count', 'members per value', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby')),
    wire('context', 'a context in the condition', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.bestFriend.equals(getQueryContext('user'))).groupBy('hobby'),
    ),
    wire('two-keys', 'two keys, in the order they are named', () =>
      Person.select((p) => ({hobby: p.hobby, real: p.isRealPerson, n: Expr.count()})).groupBy('real', 'hobby'),
    ),
    wire('key-only', 'a key without an aggregate', () => Person.select((p) => ({hobby: p.hobby})).groupBy('hobby')),
    wire('relation-key', 'a relation as the key', () => Person.select((p) => ({friend: p.bestFriend, n: Expr.count()})).groupBy('friend')),
    wire('nested-key', 'a nested path as the key', () => Person.select((p) => ({hobby: p.bestFriend.hobby, n: Expr.count()})).groupBy('hobby')),
    wire('set-key', 'a multi-valued path as the key', () => Person.select((p) => ({nick: p.nickNames, n: Expr.count()})).groupBy('nick')),
    wire('subject-key', 'the subject as the key', () => Person.select((p) => ({person: p, n: p.friends.size()})).groupBy('person')),
    wire('type-key', 'the type as the key', () => Person.select((p) => ({kind: p.$type(), n: Expr.count()})).groupBy('kind')),
    wire('cast-key', 'a cast path as the key', () =>
      Person.select((p) => ({level: p.firstPet.as(Dog).guardDogLevel, n: Expr.count()})).groupBy('level'),
    ),
    wire('count-distinct', '`countDistinct`', () => Person.select((p) => ({hobby: p.hobby, names: p.name.countDistinct()})).groupBy('hobby')),
    wire('size', '`size` as an aggregate', () => Person.select((p) => ({hobby: p.hobby, friends: p.friends.size()})).groupBy('hobby')),
    wire('min-max', '`min` and `max` add their features', () =>
      Person.select((p) => ({hobby: p.hobby, first: p.birthDate.min(), last: p.birthDate.max()})).groupBy('hobby'),
    ),
    wire('missing-values', 'aggregates over a property some members lack', () =>
      Person.select((p) => ({
        real: p.isRealPerson, n: Expr.count(), first: p.birthDate.min(), last: p.birthDate.max(), hobbies: p.hobby.countDistinct(), nicks: p.nickNames.size(),
      })).groupBy('real'),
    ),
    wire('two-paths', 'aggregates over several paths, beside each other', () =>
      Person.select((p) => ({kind: p.$type(), n: Expr.count(), friends: p.friends.size(), nicks: p.nickNames.size(), hobbies: p.hobby.countDistinct(), last: p.birthDate.max()})).groupBy('kind'),
    ),
    wire('having-missing', '`having` on an aggregate some groups have no value for', () =>
      Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').having('last', (l) => l.gt(new Date('1980-01-01'))),
    ),
    wire('having-missing-not', 'negated', () =>
      Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').having('last', (l) => l.gt(new Date('1987-01-01')).not()),
    ),
    wire('order-missing', 'sorting by an aggregate some groups have no value for', () =>
      Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').orderBy('last'),
    ),
    wire('order-missing-descending', 'the other way round', () =>
      Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').orderBy('last', 'DESC'),
    ),
    wire('max', '`max` alone', () => Person.select((p) => ({hobby: p.hobby, last: p.birthDate.max()})).groupBy('hobby')),
    wire('arithmetic', 'arithmetic on an aggregate', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count().plus(1).times(2)})).groupBy('hobby')),
    wire('having', '`having` on a count', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', (n) => n.gt(1))),
    wire('having-key', '`having` on a key', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('hobby', (h) => h.neq('Chess')),
    ),
    wire('having-size', '`having` on a size', () =>
      Person.select((p) => ({hobby: p.hobby, f: p.friends.size()})).groupBy('hobby').having('f', (f) => f.gte(2)),
    ),
    wire('having-two', 'several calls must all hold', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
        .groupBy('hobby')
        .having('n', (n) => n.gt(1))
        .having('hobby', (h) => h.equals('Chess')),
    ),
    wire('having-relation', 'a relation as the key: its plain path', () =>
      Person.select((p) => ({friend: p.bestFriend, n: Expr.count()})).groupBy('friend').having('friend', (f) => f.equals(entity('p2') as any)),
    ),
    wire('having-set', 'a multi-valued relation too: each group has one value, so no quantifier', () =>
      Person.select((p) => ({friend: p.friends, n: Expr.count()})).groupBy('friend').having('friend', (f) => f.equals(entity('p2') as any)),
    ),
    wire('having-literals', 'a multi-valued literal', () =>
      Person.select((p) => ({nick: p.nickNames, n: Expr.count()})).groupBy('nick').having('nick', (n) => n.neq('Sem')),
    ),
    wire('having-context', 'compared with a property of a query context, which is no key and no aggregate', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('hobby', (h) => h.equals(getQueryContext('user', Person).bestFriend.hobby)),
    ),
    wire('having-type', 'the type', () =>
      Person.select((p) => ({kind: p.$type(), n: Expr.count()})).groupBy('kind').having('kind', (k) => k.equals(field('Person') as any)),
    ),
    wire('having-class-relation', 'a relation with only a `class`: no cast', () =>
      Article.select((a) => ({topic: a.topics, n: Expr.count()})).groupBy('topic').having('topic', (t) => t.equals(field('Birds') as any)),
    ),
    wire('having-subject', 'the subject', () =>
      Person.select((p) => ({person: p, n: p.friends.size()})).groupBy('person').having('person', (p) => p.equals(entity('p1') as any)),
    ),
    wire('having-cast', 'a cast path', () =>
      Person.select((p) => ({level: p.firstPet.as(Dog).guardDogLevel, n: Expr.count()})).groupBy('level').having('level', (l) => l.gt(1)),
    ),
    wire('having-literal-or-node', 'a property that takes nodes and literals, compared with a literal', () =>
      Notice.select((n) => ({about: n.about, n: Expr.count()})).groupBy('about').having('about', (a) => a.equals('x')),
    ),
    wire('having-or', 'combined conditions', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', (n) => n.gt(10).or(n.equals(1))),
    ),
    wire('having-names', 'the long names', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
        .groupBy('hobby')
        .having('n', (n) =>
          n.greaterThan(1).and(n.greaterThanOrEqual(2)).and(n.lessThan(9)).and(n.lessThanOrEqual(8)).and(n.notEquals(5)).and(n.eq(6)).and(n.lt(7)).and(n.lte(7)),
        ),
    ),
    wire('having-date', 'a date', () =>
      Person.select((p) => ({friend: p.bestFriend, last: p.birthDate.max()})).groupBy('friend').having('last', (l) => l.gt(new Date('2000-01-01'))),
    ),
    wire('order', 'sorting the groups', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy('n', 'DESC')),
    wire('order-list', 'by several fields', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy(['n', 'hobby'])),
    wire('paging', 'limit and offset stay in their place', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').limit(10).offset(20),
    ),
    wire('where', 'filtering the members first', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.name.isDefined()).groupBy('hobby'),
    ),
    wire('graphs', 'from named graphs', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').from('urn:graph:a')),
    wire('subjects', 'over some instances', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).forAll([entity('p1'), entity('p2')]).groupBy('hobby'),
    ),
    wire('nobody', 'over an empty list', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).forAll([]).groupBy('hobby')),
    wire('everything', 'the key order of a full grouped select', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
        .where((p) => p.name.isDefined())
        .minus(Employee)
        .from('urn:graph:a')
        .groupBy('hobby')
        .having('n', (n) => n.gt(1))
        .orderBy('n', 'DESC')
        .limit(10)
        .offset(5),
    ),
    wire('everything-max', 'with `max`, `op` and `requires` move to the front', () =>
      Person.select((p) => ({hobby: p.hobby, last: p.birthDate.max()}))
        .where((p) => p.name.isDefined())
        .groupBy('hobby')
        .having('last', (l) => l.lt(new Date('2020-01-01')))
        .orderBy('last')
        .limit(10),
    ),
  ]),

  feature('group-by.refusals', 'What cannot be grouped', [
    refused('no-keys', 'no keys', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy()),
    refused('unknown-key', 'a key that is no field', () => (Person.select((p) => ({hobby: p.hobby, n: Expr.count()})) as any).groupBy('nope')),
    refused('list-form', 'a select without named fields', () => (Person.select((p) => [p.hobby]) as any).groupBy('hobby')),
    refused('field-not-key', 'a field that is neither key nor aggregate', () =>
      (Person.select((p) => ({hobby: p.hobby, name: p.name, n: Expr.count()})) as any).groupBy('hobby').toJSON(),
    ),
    refused('aggregate-key', 'an aggregate as a key', () => (Person.select((p) => ({hobby: p.hobby, n: Expr.count()})) as any).groupBy('hobby', 'n')),
    refused('computed-key', 'a computed key', () => (Person.select((p) => ({len: p.name.strlen(), n: Expr.count()})) as any).groupBy('len')),
    refused('subselect-field', 'a sub-select', () =>
      (Person.select((p) => ({hobby: p.hobby, f: p.friends.select((f) => ({name: f.name}))})) as any).groupBy('hobby'),
    ),
    refused('filtered-field', 'a filtered path', () =>
      (Person.select((p) => ({x: p.friends.where((f) => f.name.equals('Moa')).name, n: Expr.count()})) as any).groupBy('x'),
    ),
    refused('mixed-aggregate', 'an aggregate mixed with a value of a member', () =>
      (Metric.select((m) => ({c: m.count, x: m.score.max().plus(m.rating.abs() as any)})) as any).groupBy('c'),
    ),
    refused('after-for', 'one node', () => (Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).for(entity('p1')) as any).groupBy('hobby')),
    refused('after-one', 'the first match', () => (Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).one() as any).groupBy('hobby')),
    refused('after-order', 'sorted members', () => Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).orderBy((p) => p.name).groupBy('hobby')),
    refused('after-preload', 'preloads', () =>
      (SelectBuilder.from(Person).select((p) => ({hobby: p.hobby, n: Expr.count()})).preload('bestFriend', PersonCard) as any).groupBy('hobby'),
    ),
    refused('aggregate-where', 'an aggregate in `where`', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.friends.size().gt(1)).groupBy('hobby'),
    ),
    refused('order-unknown', 'sorting by an unknown field', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy('nope' as never),
    ),
    refused('order-unknown-direction', 'a direction that is neither `ASC` nor `DESC`', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy('n', 'DOWN' as never),
    ),
    refused('having-unknown', '`having` on an unknown field', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('nope' as never, (n: any) => n.gt(1)),
    ),
    refused('having-not-a-condition', '`having` without a condition', () =>
      Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', () => true as never),
    ),
  ]),

  feature('triples', 'Reading triples without a shape', [
    wire('node', 'the triples of a subject', () => TriplesBuilder.forNode(entity('p1')).toTriplesQuery()),
    wire('to-node', 'the triples that point at a node', () => TriplesBuilder.toNode(entity('p1')).toTriplesQuery()),
    wire('predicate', 'the triples of a predicate', () => TriplesBuilder.withPredicate(field('tag')).from('urn:graph:a').toTriplesQuery()),
    wire('node-predicate', 'narrowed by a predicate', () => TriplesBuilder.forNode(entity('p1')).withPredicate(field('tag')).toTriplesQuery()),
    wire('to-node-predicate', 'object and predicate', () => TriplesBuilder.toNode(entity('p1')).withPredicate(field('tag')).toTriplesQuery()),
    wire('graphs', 'in some graphs, without repeats', () =>
      TriplesBuilder.forNode(entity('p1')).from(['urn:graph:b', 'urn:graph:a', 'urn:graph:b']).toTriplesQuery(),
    ),
    wire('everything', 'the key order', () =>
      TriplesBuilder.forNode(entity('p1')).limit(10).from('urn:graph:a').withPredicate(field('tag')).toTriplesQuery(),
    ),
    wire('graph', 'every triple of one graph', () => DraftGraph.readContent('urn:graph:draft').toTriplesQuery()),
    wire('graph-limit', 'at most so many', () => NamedGraph.readContent('urn:graph:draft').limit(1001).toTriplesQuery()),
    sent('exec', '`exec` sends the same', () => TriplesBuilder.forNode(entity('p1')).exec()),
    sent('exists', '`exists` reads one triple', () => TriplesBuilder.forNode(entity('p1')).limit(10).exists()),
    refused('relative', 'an id that is no absolute IRI', () => TriplesBuilder.forNode({id: 'p1'})),
    refused('limit-zero', 'a limit of 0', () => TriplesBuilder.forNode(entity('p1')).limit(0)),
    refused('limit-fraction', 'a fraction', () => TriplesBuilder.forNode(entity('p1')).limit(1.5)),
    refused('predicate-alone', 'a predicate without graphs', () => TriplesBuilder.withPredicate(field('tag')).exec()),
    refused('graph-from', 'a graph read already names its graph', () => DraftGraph.readContent('urn:graph:draft').from('urn:graph:a')),
    refused('empty-graphs', 'an empty list of graphs', () => TriplesBuilder.forNode(entity('p1')).from([])),
  ]),

  feature('triples.terms', 'Which terms of a list occur', [
    wire('objects', 'as objects', () => TriplesBuilder.toNode([field('A'), field('B')]).from('urn:graph:a').toTriplesTermsQuery()),
    wire('objects-predicate', 'as objects of a predicate', () =>
      TriplesBuilder.toNode([field('A'), field('B')]).withPredicate(field('topic')).from('urn:graph:a').toTriplesTermsQuery(),
    ),
    wire('predicates', 'as predicates', () => TriplesBuilder.withPredicate([field('a'), field('b')]).from('urn:graph:a').toTriplesTermsQuery()),
    wire('predicates-node', 'as predicates of a subject', () =>
      TriplesBuilder.forNode(entity('p1')).withPredicate([field('a'), field('b')]).toTriplesTermsQuery(),
    ),
    wire('limit-dropped', 'a limit is dropped', () =>
      TriplesBuilder.toNode([field('A')]).from('urn:graph:a').limit(5).toTriplesTermsQuery(),
    ),
    wire('repeats', 'repeated terms', () => TriplesBuilder.toNode([field('A'), field('A')]).from('urn:graph:a').toTriplesTermsQuery()),
    wire('objects-alone', 'a list of objects needs no graphs', () => TriplesBuilder.toNode([field('A'), field('B')]).toTriplesTermsQuery()),
    wire('objects-predicate-alone', 'nor with a predicate', () =>
      TriplesBuilder.toNode([field('A')]).withPredicate(field('topic')).toTriplesTermsQuery(),
    ),
    wire('objects-none', 'an empty list is written', () => TriplesBuilder.toNode([]).from('urn:graph:a').toTriplesTermsQuery()),
    wire('predicates-none', 'also of predicates', () => TriplesBuilder.withPredicate([]).from('urn:graph:a').toTriplesTermsQuery()),
    wire('predicates-to-node', 'as predicates that point at a node', () =>
      TriplesBuilder.toNode(entity('p1')).withPredicate([field('a'), field('b')]).toTriplesTermsQuery(),
    ),
    refused('predicates-alone', 'a list of predicates without a node and without graphs', () =>
      TriplesBuilder.withPredicate([field('a')]).toTriplesTermsQuery(),
    ),
    sent('which-exist', '`whichExist` sends it', () => TriplesBuilder.toNode([field('A')]).from('urn:graph:a').whichExist()),
    sent('exists', '`exists` sends it too', () => TriplesBuilder.toNode([field('A')]).from('urn:graph:a').exists()),
    refused('two-lists', 'two lists', () => TriplesBuilder.toNode([field('A')]).withPredicate([field('b')])),
    refused('exec', 'a terms read has no triples', () => TriplesBuilder.toNode([field('A')]).from('urn:graph:a').exec()),
    refused('one-term', '`whichExist` without a list', () => TriplesBuilder.toNode(field('A')).from('urn:graph:a').whichExist()),
  ]),

  feature('graph-queries', 'Changing named graphs and their records', [
    wire('create', 'create with record fields', () =>
      OntologyGraph.create({id: 'urn:graph:o', package: '@example/x', version: '1.0.0'}).toGraphQuery(),
    ),
    wire('create-bare', 'create without fields', () => NamedGraph.create({id: 'urn:graph:a'}).toGraphQuery()),
    wire('create-all-fields', 'every record field, in the order given', () =>
      OntologyGraph.create({
        id: 'urn:graph:o',
        package: '@example/x',
        sources: ['https://example.org/a.ttl'],
        attributedTo: entity('p1'),
        feedsHierarchy: true,
        packageHashes: ['h1', 'h2'],
      }).toGraphQuery(),
    ),
    wire('create-content', 'with content', () =>
      DraftGraph.create({id: 'urn:graph:d'}).withContent(turtle('<urn:a> <urn:b> "c" .')).toGraphQuery(),
    ),
    wire('create-content-hash', 'with content and its hash', () =>
      ShapesGraph.create({id: 'urn:graph:s', package: '@example/x'})
        .withContent({mediaType: 'application/n-triples', text: '<urn:a> <urn:b> "c" .\n'}, {contentHash: 'abc'})
        .toGraphQuery(),
    ),
    wire('update', 'change record fields', () => OntologyGraph.update('urn:graph:o').set({version: '1.1.0'}).toGraphQuery()),
    wire('update-replace', 'and replace the content', () =>
      OntologyGraph.update('urn:graph:o').set({version: '1.1.0'}).replaceContent(turtle('')).toGraphQuery(),
    ),
    wire('update-patch', 'and patch the content', () =>
      OntologyGraph.update('urn:graph:o')
        .set({version: '1.1.0'})
        .patchContent({insert: turtle('<urn:a> <urn:b> 1 .'), delete: turtle('<urn:a> <urn:b> 2 .')}, {contentHash: 'h'})
        .toGraphQuery(),
    ),
    wire('update-unset', 'null clears a field', () => ComponentsGraph.update('urn:graph:c').set({attributedTo: null}).toGraphQuery()),
    wire('replace', 'replace the content', () => DraftGraph.replaceContent('urn:graph:d', turtle('<urn:a> <urn:b> 1 .')).toGraphQuery()),
    wire('replace-text-first', 'content has the key order of the caller', () =>
      DraftGraph.replaceContent('urn:graph:d', {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}).toGraphQuery(),
    ),
    sent('replace-text-first-sent', 'also when sent', () =>
      DraftGraph.replaceContent('urn:graph:d', {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}).exec(),
    ),
    wire('replace-hash', 'with its hash', () =>
      DraftGraph.replaceContent('urn:graph:d', turtle('<urn:a> <urn:b> 1 .'), {contentHash: 'h'}).toGraphQuery(),
    ),
    wire('patch-both', 'a patch in the order of the caller', () =>
      DraftGraph.patchContent('urn:graph:d', {insert: turtle('<urn:a> <urn:b> 1 .'), delete: turtle('<urn:a> <urn:b> 2 .')}).toGraphQuery(),
    ),
    wire('patch-delete-first', 'the other order', () =>
      DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .'), insert: turtle('<urn:a> <urn:b> 1 .')}).toGraphQuery(),
    ),
    sent('patch-delete-first-sent', 'what is sent has the same order', () =>
      DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .'), insert: turtle('<urn:a> <urn:b> 1 .')}).exec(),
    ),
    wire('patch-text-first', 'and so has the content in it', () =>
      DraftGraph.patchContent('urn:graph:d', {insert: {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}}).toGraphQuery(),
    ),
    wire('patch-delete', 'only a delete', () => DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .')}).toGraphQuery()),
    wire('patch', 'patch the content', () => DraftGraph.patchContent('urn:graph:d', {insert: turtle('<urn:a> <urn:b> 1 .')}).toGraphQuery()),
    wire('drop', 'delete the graph', () => DraftGraph.delete('urn:graph:d').toGraphQuery()),
    wire('own-name', 'the graph of a package', () =>
      OntologyGraph.create({id: OntologyGraph.iriFor('@example/Field_Notes'), package: '@example/Field_Notes'}).toGraphQuery(),
    ),
    wire('shapes-name', 'the shapes graph of a package', () => ShapesGraph.delete(ShapesGraph.iriFor('acme.inventory')).toGraphQuery()),
    wire('records', 'records are read with an ordinary select', () => NamedGraph.select((g) => [g.name, g.contentHash, g.modified])),
    sent('exec', '`exec` sends the same', () => DraftGraph.delete('urn:graph:d').exec()),
    refused('relative', 'a name that is no absolute IRI', () => DraftGraph.delete('d').exec()),
    refused('portable', 'a portable graph name', () => DraftGraph.delete(graphs.default).exec()),
    refused('registry', 'the registry itself', () => NamedGraph.update(graphs.registry).set({}).exec()),
    refused('upsert', 'upsert', () => (DraftGraph as any).upsert({})),
    refused('delete-all', 'delete all', () => (DraftGraph as any).deleteAll()),
    refused('delete-where', 'delete by condition', () => (DraftGraph as any).deleteWhere(() => null)),
  ]),
];
