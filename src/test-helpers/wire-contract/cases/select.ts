import {SelectBuilder} from '../../../queries/QueryBuilder';
import {FieldSet} from '../../../queries/FieldSet';
import {graphs} from '../../../ontologies/graphs';
import {inTransaction} from '../../../queries/transactionQuery';
import {Expr} from '../../../expressions/Expr';
import {feature, refused, sent, wire} from '../define';
import {Article, Dog, Employee, entity, field, Metric, Notice, Part, PathNode, Person, PersonCard, PressReleaseShape, Route, Topic} from './common';


export const selectFeatures = [
  feature('select.fields', 'Selecting paths', [
    wire('none', 'no selection at all: no `fields` key', () => Person.select()),
    wire('literal', 'one literal property', () => Person.select((p) => p.name)),
    wire('literal-array', 'one property in a list is the same as one property', () => Person.select((p) => [p.name])),
    wire('literals', 'several properties, in the order they are written', () =>
      Person.select((p) => [p.hobby, p.name, p.birthDate, p.isRealPerson]),
    ),
    wire('literal-set', 'a multi-valued literal', () => Person.select((p) => p.nickNames)),
    wire('relation', 'a single-valued relation', () => Person.select((p) => p.bestFriend)),
    wire('relation-set', 'a multi-valued relation', () => Person.select((p) => p.friends)),
    wire('nested', 'a path through a single-valued relation', () => Person.select((p) => p.bestFriend.name)),
    wire('nested-set', 'a path through a multi-valued relation', () => Person.select((p) => p.friends.name)),
    wire('deep', 'a path of four segments', () => Person.select((p) => p.friends.bestFriend.bestFriend.name)),
    wire('mixed', 'literals, relations and nested paths together', () =>
      Person.select((p) => [p.name, p.friends, p.bestFriend.name, p.friends.friends.name]),
    ),
    wire('same-relation', 'two paths through one relation stay two entries', () =>
      Person.select((p) => [p.bestFriend.name, p.bestFriend.hobby]),
    ),
    wire('duplicate', 'a path selected twice is written twice', () => Person.select((p) => [p.name, p.name])),
    wire('subject', 'the subject itself: the empty path', () => Person.select((p) => [p, p.name])),
    wire('every-datatype', 'decimal, double, long, integer, date and a numeric set', () =>
      Metric.select((m) => [m.score, m.rating, m.views, m.count, m.joinedOn, m.scores]),
    ),
    wire('complex-paths', 'a property with a complex path is still written by its label', () =>
      PathNode.select((n) => [n.friendName, n.contact, n.knownByName, n.reportNames, n.knowsChainNames, n.maybeKnownNames]),
    ),
    wire('path-forms', 'the same for every other path form', () =>
      Route.select((r) => [r.iri, r.prefixed, r.sequence, r.alternative, r.previous.iri, r.zeroOrMore, r.negated.previous, r.grouped, r.bracketed]),
    ),
    wire('list', 'list properties are read as whole lists', () =>
      Article.select((a) => [a.keywords, a.contributors, a.references]),
    ),
    wire('list-nested', 'a list property at the end of a path', () => Article.select((a) => a.related.keywords)),
    wire('inherited', 'inherited and overridden properties are written by label', () =>
      PressReleaseShape.select((r) => [r.title, r.code, r.contacts, r.author.name]),
    ),
    wire('root-shape-properties', '`label` and `type` are inherited from the root shape', () =>
      SelectBuilder.from(Person).select(['label', 'type']),
    ),
    wire('empty-list', 'an empty selection writes an empty list', () => Person.select(() => [] as never[])),
  ]),

  feature('select.object', 'Named fields (an object result)', [
    wire('names', 'the key becomes `customKey`', () => Person.select((p) => ({title: p.name, pastime: p.hobby}))),
    wire('same-name', 'the key is written even when it equals the label', () => Person.select((p) => ({name: p.name}))),
    wire('nested', 'on nested paths', () => Person.select((p) => ({friendName: p.bestFriend.name, names: p.friends.name}))),
    wire('relation', 'on a relation', () => Person.select((p) => ({friend: p.bestFriend, all: p.friends}))),
    wire('subject', 'on the subject itself', () => Person.select((p) => ({person: p, name: p.name}))),
    wire('key-order', 'fields keep the order they are written in', () => Person.select((p) => ({z: p.name, a: p.hobby, m: p.birthDate}))),
    wire('unusual-keys', 'keys are free text', () =>
      Person.select((p) => ({'first name': p.name, 'größe': p.hobby, 'a.b': p.birthDate, '"q"': p.isRealPerson})),
    ),
  ]),

  feature('select.subselect', 'Sub-selects on a relation', [
    wire('one', 'one field', () => Person.select((p) => p.friends.select((f) => f.name))),
    wire('list', 'a list of fields', () => Person.select((p) => p.friends.select((f) => [f.name, f.hobby]))),
    wire('single-valued', 'on a single-valued relation', () => Person.select((p) => p.bestFriend.select((f) => [f.name, f.hobby]))),
    wire('object', 'named fields', () => Person.select((p) => p.friends.select((f) => ({name: f.name, pastime: f.hobby})))),
    wire('named', 'under a name of its own', () => Person.select((p) => ({circle: p.friends.select((f) => ({name: f.name}))}))),
    wire('nested', 'three levels deep', () =>
      Person.select((p) =>
        p.friends.select((f) => f.bestFriend.select((b) => b.friends.select((x) => ({name: x.name, hobby: x.hobby})))),
      ),
    ),
    wire('siblings', 'several sub-selects beside plain paths', () =>
      Person.select((p) => [p.name, p.friends.select((f) => ({name: f.name})), p.bestFriend.select((f) => [f.hobby])]),
    ),
    wire('nested-path-inside', 'a nested path inside a sub-select', () =>
      Person.select((p) => p.friends.select((f) => [f.bestFriend.name, f.pets])),
    ),
    wire('after-path', 'on the last relation of a path', () =>
      Person.select((p) => p.bestFriend.friends.select((f) => [f.name])),
    ),
    wire('empty', 'without fields it is the bare path', () => Person.select((p) => p.friends.select(() => [] as never[]))),
    wire('absent-items', 'null and undefined items are left out', () =>
      Person.select((p) => p.friends.select((f) => [f.name, null, undefined, f.hobby])),
    ),
    wire('member-itself', 'the member itself inside a sub-select', () =>
      Person.select((p) => p.friends.select((f) => ({friend: f, name: f.name}))),
    ),
    wire('across-packages', 'a value shape named by package and name', () =>
      Article.select((a) => a.author.select((p) => [p.name, p.bestFriend.name])),
    ),
    wire('subclass', 'on a shape that narrows the relation', () =>
      Employee.select((e) => e.bestFriend.select((b) => ({name: b.name, dept: b.department}))),
    ),
    wire('outer-path', 'a property of the outer node as a field: a computed item', () => Person.select((p) => p.friends.select((f) => [f.name, p.name]))),
    wire('outer-computed', 'or in a computed field', () => Person.select((p) => p.friends.select((f) => ({both: f.name.concat(p.name as any)})))),
    wire('outer-named', 'under a name', () => Person.select((p) => p.friends.select((f) => ({name: f.name, of: p.name})))),
    wire('outer-through', 'through a relation to one node', () => Person.select((p) => p.friends.select(() => ({mate: p.bestFriend.name})))),
    wire('outer-two', 'two sub-selects out', () =>
      Person.select((p) => p.friends.select((f) => f.friends.select((g) => ({a: p.name, b: f.name, c: g.name})))),
    ),
    refused('outer-relation', 'a relation of the outer node: select it there', () => Person.select((p) => p.friends.select((f) => [f.name, p.bestFriend]))),
    refused('outer-set', 'or several values', () => Person.select((p) => p.friends.select((f) => [f.name, p.nickNames]))),
    refused('outer-node', 'or the node itself', () => Person.select((p) => p.friends.select((f) => ({name: f.name, of: p})))),
    refused('outer-size', 'or a number of values', () => Person.select((p) => p.friends.select((f) => ({name: f.name, n: p.friends.size()})))),
    wire('twice', 'one relation twice, under two names: two answers', () =>
      Person.select((p) => ({names: p.friends.select((f) => [f.name]), hobbies: p.friends.select((f) => [f.hobby])})),
    ),
    wire('twice-filtered', 'each with a filter', () =>
      Person.select((p) => ({
        players: p.friends.where((f) => f.hobby.equals('Chess')).select((f) => [f.name]),
        others: p.friends.where((f) => f.hobby.equals('Jogging')).select((f) => [f.name]),
      })),
    ),
  ]),

  feature('select.class-relation', 'Relations that name a class instead of a shape', [
    wire('relation', 'the relation itself', () => Article.select((a) => [a.topics, a.mainTopic])),
    wire('root-properties', 'the members have the properties of the root shape', () =>
      Article.select((a) => [(a.topics as any).label, (a.mainTopic as any).label]),
    ),
    wire('path', 'their own properties are read through a cast', () => Article.select((a) => a.topics.as(Topic).name)),
    wire('path-single', 'also on a single-valued relation', () => Article.select((a) => a.mainTopic.as(Topic).name)),
    wire('subselect', 'a sub-select writes the shape, since the property does not name it', () =>
      Article.select((a) => a.topics.as(Topic).select((t) => [t.name])),
    ),
    wire('subselect-root', 'without a cast the shape is the root shape', () =>
      Article.select((a) => a.topics.select((t) => [(t as any).label])),
    ),
    wire('filter', 'in an inline filter', () => Article.select((a) => a.topics.as(Topic).where((t) => t.name.equals('Birds')).name)),
    wire('quantifier', 'in a quantifier', () =>
      Article.select((a) => a.title).where((a) => a.topics.as(Topic).some((t) => t.name.equals('Birds'))),
    ),
    wire('nested-quantifier', 'two levels of members', () =>
      Article.select((a) => a.title).where((a) => a.topics.as(Topic).some((t) => t.broader.every((b) => b.name.equals('Nature')))),
    ),
    wire('equals', 'a member is this node', () => Article.select((a) => a.title).where((a) => a.topics.equals(field('Topic1')))),
    wire('sort', 'as a sort path', () => Article.select((a) => a.title).orderBy((a) => a.topics.as(Topic).name)),
    refused('own-property', 'their own properties are not known without a cast', () => Article.select((a) => a.topics.name)),
  ]),

  feature('select.all', 'Selecting every property', [
    wire('shape', '`selectAll()` writes own, then inherited, then root properties, one per label', () => Person.selectAll()),
    wire('subclass', 'overridden properties appear once, in the subclass position', () => Employee.selectAll()),
    wire('three-levels', 'over three levels of inheritance', () => PressReleaseShape.selectAll()),
    wire('builder', 'on the builder', () => SelectBuilder.from(Metric).selectAll()),
    wire('relation', 'on a single-valued relation', () => Person.select((p) => p.bestFriend.selectAll())),
    wire('relation-set', 'on a multi-valued relation', () => Person.select((p) => p.friends.selectAll())),
    wire('cast', 'on a cast', () => Person.select((p) => p.pets.as(Dog).selectAll())),
    wire('filtered', 'on a filtered relation', () => Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).selectAll())),
    wire('no-properties', 'on a shape with only one property', () => Part.selectAll()),
  ]),

  feature('select.inline-filter', 'Filters inside a selected path (`where` on a segment)', [
    wire('relation', 'keep some members', () => Person.select((p) => p.friends.where((f) => f.name.equals('Moa')))),
    wire('then-path', 'and read a property of those', () => Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).name)),
    wire('second-segment', '`whereIndex` counts segments from 0', () =>
      Person.select((p) => p.bestFriend.friends.where((f) => f.name.equals('Moa')).hobby),
    ),
    wire('first-of-three', 'a filter on the first of three segments', () =>
      Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).bestFriend.hobby),
    ),
    wire('subselect', 'with a sub-select', () =>
      Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).select((f) => [f.name, f.hobby])),
    ),
    wire('nested-subselects', 'filters at two levels of sub-selects', () =>
      Person.select((p) =>
        p.friends
          .where((f) => f.name.equals('Moa'))
          .select((f) => [f.name, f.friends.where((g) => g.name.equals('Jinx')).select((g) => ({hobby: g.hobby}))]),
      ),
    ),
    wire('named', 'under a name', () => Person.select((p) => ({moas: p.friends.where((f) => f.name.equals('Moa'))}))),
    wire('and', 'several conditions', () =>
      Person.select((p) => p.friends.where((f) => f.name.equals('Moa').and(f.hobby.equals('Jogging')))),
    ),
    wire('expression', 'a computed condition', () => Person.select((p) => p.friends.where((f) => f.name.strlen().gt(3)).name)),
    wire('quantifier', 'a quantifier on the member', () =>
      Person.select((p) => p.friends.where((f) => f.friends.some((g) => g.name.equals('Moa'))).name),
    ),
    wire('literal', 'on a single-valued literal: the value itself has the empty path', () =>
      Person.select((p) => p.hobby.where((h) => h.equals('Jogging'))),
    ),
    wire('literal-nested', 'on a literal at the end of a path', () =>
      Person.select((p) => p.bestFriend.hobby.where((h) => h.equals('Jogging'))),
    ),
    wire('member-itself', 'comparing the member itself', () => Person.select((p) => p.friends.where((f) => f.equals(entity('p2'))).name)),
    wire('member-one-of', 'the member is one of several', () =>
      Person.select((p) => p.friends.where((f) => f.oneOf([entity('p2'), entity('p3')])).name),
    ),
    wire('count', 'the size of a filtered relation counts what the filter keeps', () => Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).size())),
    refused('twice', 'one filter per path', () =>
      Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).friends.where((f) => f.name.equals('Jinx'))),
    ),
    refused('not-a-condition', 'the callback must return a condition', () => Person.select((p) => p.friends.where((f) => f.name as never))),
    wire('count-named', 'a filtered count beside one of all members', () =>
      Person.select((p) => ({all: p.friends.size(), moas: p.friends.where((f) => f.name.equals('Moa')).size()})),
    ),
    wire('count-second-segment', 'the size of a filtered relation further on', () =>
      Person.select((p) => p.bestFriend.friends.where((f) => f.name.equals('Moa')).size()),
    ),
    wire('count-first-segment', 'a filter before the relation that is counted', () =>
      Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).friends.size()),
    ),
    wire('count-subselect', 'a filtered count in a sub-select', () =>
      Person.select((p) => p.friends.select((f) => ({name: f.name, moas: f.friends.where((g) => g.name.equals('Moa')).size()}))),
    ),
    wire('boolean-property', 'a boolean property among the conditions', () =>
      Person.select((p) => p.friends.where((f) => f.isRealPerson.and(f.name.equals('Moa'))).name),
    ),
    wire('outer-path', 'a path of the outer node in the filter', () => Person.select((p) => p.friends.where((f) => f.name.equals(p.name)).name)),
    wire('outer-subselect', 'before a sub-select', () =>
      Person.select((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).select((f) => [f.name])),
    ),
    wire('outer-nested', 'in a sub-select: one node out and two', () =>
      Person.select((p) => p.friends.select((f) => [f.friends.where((g) => g.name.equals(p.name).or(g.name.equals(f.name))).name])),
    ),
    wire('outer-count', 'the number of values that fit', () => Person.select((p) => ({n: p.friends.where((f) => f.hobby.equals(p.hobby)).size()}))),
    refused('computed', 'a filter in a computed value', () => Person.select((p) => ({len: p.hobby.where((h) => h.equals('Go')).strlen()}))),
  ]),

  feature('select.match', 'The nodes of a shape that no relation reaches (`match`)', [
    wire('subselect', 'their fields', () => Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)).select((a) => [a.title])}))),
    wire('unnamed', 'without a name', () => Person.select((p) => [p.name, Article.match((a) => a.author.equals(p)).select((a) => [a.title])])),
    wire('property', 'one property', () => Person.select((p) => Article.match((a) => a.author.equals(p)).title)),
    wire('nodes', 'the nodes themselves', () => Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)) as any}))),
    wire('all', 'without a condition: every node', () => Person.select(() => ({articles: Article.match().select((a) => [a.title])}))),
    wire('size', 'their number', () => Person.select((p) => ({n: Article.match((a) => a.author.equals(p)).size()}))),
    wire('size-all', 'the number of all', () => Person.select(() => ({n: Article.match().size()}))),
    wire('paging', 'sorted and paged', () =>
      Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)).select((a) => [a.title]).orderBy((a: any) => a.title).limit(2)})),
    ),
    wire('nested', 'in a sub-select', () =>
      Person.select((p) =>
        p.friends.select((f) => ({articles: Article.match((a) => a.author.equals(f).and(a.title.equals(p.name))).select((a) => [a.title])})),
      ),
    ),
    wire('sort', 'as a sort key', () => Person.select((p) => p.name).orderBy((p) => Article.match((a) => a.author.equals(p)).title as any)),
    refused('outside', 'outside the callback of a query', () => Article.match((a) => a.title.equals('Dikes'))),
  ]),

  feature('select.shared-nodes', 'Paths that must end at the same node (`as`, `matches`)', [
    wire('texts', 'two properties with one value', () => Person.select((p) => [p.name, p.bestFriend.hobby.as('hobby'), p.hobby.as('hobby')])),
    wire('matches', '`matches` names a path after another', () =>
      Person.select((p) => {
        const hobby = p.bestFriend.hobby.as('hobby');
        return [p.name, hobby, p.hobby.matches(hobby)];
      }),
    ),
    wire('through-set', 'one of them of several nodes', () => Person.select((p) => [p.name, p.friends.hobby.as('hobby'), p.hobby.as('hobby')])),
    wire('labels', 'in a list of labels', () =>
      Person.select(['name', {path: 'bestFriend.hobby', as: 'hobby'}, {path: 'hobby', as: 'hobby'}] as any),
    ),
    wire('named', 'with names in the answer', () => Person.select((p) => ({theirs: p.bestFriend.hobby.as('hobby'), own: p.hobby.as('hobby')}))),
    wire('relations', 'relations', () => Person.select((p) => [p.friends.as('mate'), p.bestFriend.as('mate')])),
    wire('subselect', 'with fields of the node', () => Person.select((p) => [p.friends.as('mate').select((f) => [f.name]), p.bestFriend.as('mate')])),
    wire('filtered', 'with a filter', () => Person.select((p) => [p.friends.where((f) => f.name.equals('Moa')).as('mate'), p.bestFriend.as('mate')])),
    wire('nested', 'across a sub-select', () => Person.select((p) => [p.hobby.as('hobby'), p.friends.select((f) => [f.hobby.as('hobby')])])),
    wire('set', 'a set of texts', () => Person.select((p) => [p.nickNames.as('nick'), p.friends.name.as('nick')])),
    wire('set-matches', '`matches` by the name; on one text that is the regular expression', () => Person.select((p) => [p.name.as('nick'), p.nickNames.matches('nick')])),
    wire('one', 'a name only one path has is written too', () => Person.select((p) => [p.name, p.hobby.as('hobby')])),
    wire('with-min', '`requires` has the names in a fixed order', () =>
      Person.select((p) => ({a: p.hobby.as('hobby'), b: p.bestFriend.hobby.as('hobby'), first: p.friends.name.min()})),
    ),
    wire('grouped', 'beside a group', () =>
      Person.select((p) => ({hobby: p.hobby.as('hobby'), mates: p.bestFriend.hobby.as('hobby'), n: Expr.count()})).groupBy('hobby', 'mates'),
    ),
    wire('in-condition', 'in a condition the name is not written', () => Person.select((p) => p.name).where((p) => p.hobby.as('hobby').equals('Go'))),
    wire('count-one', 'a name only one path has compares nothing, so a count drops it', () => Person.select((p) => [p.name, p.hobby.as('hobby')]).toCount()),
    refused('onwards', 'a path that goes on from the named end', () => Person.select((p) => [(p.friends.as('mate') as any).name, p.bestFriend.as('mate')])),
    refused('subject', 'the subject has no path to name', () => Person.select((p) => [(p as any).as('me'), p.name])),
    refused('empty-name', 'an empty name', () => Person.select((p) => [p.hobby.as('')])),
    refused('matches-unnamed', '`matches` with a path that has no name', () => Person.select((p) => [p.hobby, p.hobby.matches(p.bestFriend.hobby as any)])),
    refused('count', 'a count cannot hold them', () => Person.select((p) => [p.hobby.as('hobby'), p.bestFriend.hobby.as('hobby')]).count()),
    refused('exists', 'nor can an ask', () => Person.select((p) => [p.hobby.as('hobby'), p.bestFriend.hobby.as('hobby')]).exists()),
  ]),

  feature('select.size', 'Counting the values of a property', [
    wire('relation', 'of a relation', () => Person.select((p) => p.friends.size())),
    wire('literal', 'of a multi-valued literal', () => Person.select((p) => p.nickNames.size())),
    wire('nested', 'at the end of a path', () => Person.select((p) => p.friends.friends.size())),
    wire('named', 'under a name', () => Person.select((p) => ({numFriends: p.friends.size()}))),
    wire('subselect', 'inside a sub-select', () =>
      Person.select((p) => p.friends.select((f) => ({name: f.name, numFriends: f.friends.size()}))),
    ),
    wire('two', 'two counts in one select', () => Person.select((p) => ({friends: p.friends.size(), nicks: p.nickNames.size()}))),
    wire('label', 'a label given with `.as()` does not reach the wire', () => Person.select((p) => p.friends.size().as('howMany'))),
  ]),

  feature('select.nested-paging', 'Sorting and paging inside a sub-select', [
    wire('limit', 'limit', () => Person.select((p) => p.friends.select((f) => f.name).limit(3))),
    wire('limit-offset', 'limit and offset', () => Person.select((p) => p.friends.select((f) => [f.name]).limit(3).offset(6))),
    wire('order-label', 'order by a label, ascending unless stated', () => Person.select((p) => p.friends.select((f) => f.name).orderBy('name'))),
    wire('order-direction', 'descending', () => Person.select((p) => p.friends.select((f) => f.name).orderBy('hobby', 'DESC'))),
    wire('order-list', 'several labels, one direction', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy(['hobby', 'name'], 'DESC')),
    ),
    wire('order-callback', 'by a callback', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.birthDate, 'DESC')),
    ),
    wire('order-callback-list', 'by a callback with several keys', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => [f.hobby, f.name])),
    ),
    wire('everything', 'filter, sort, page, name and fields: the full key order of an entry', () =>
      Person.select((p) => ({
        top: p.friends
          .where((f) => f.hobby.equals('Chess'))
          .select((f) => ({name: f.name, friends: f.friends.size()}))
          .orderBy('name', 'DESC')
          .limit(5)
          .offset(10),
      })),
    ),
    wire('two-levels', 'at two levels', () =>
      Person.select((p) =>
        p.friends.select((f) => [f.name, f.friends.select((g) => g.name).orderBy('name').limit(2)]).limit(4),
      ),
    ),
    wire('zero', 'a limit of 0 is written', () => Person.select((p) => p.friends.select((f) => f.name).limit(0))),
    refused('order-path', 'sorting by a path of several steps', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.bestFriend.name)),
    ),
    refused('order-filtered', 'sorting by a filtered path', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.friends.where((g) => g.name.equals('Moa')) as never)),
    ),
    refused('order-outer', 'sorting by a property of the outer node', () =>
      Person.select((p) => p.friends.select((f) => f.name).orderBy(() => p.name)),
    ),
    refused('limit-negative', 'a limit below 0', () => Person.select((p) => p.friends.select((f) => f.name).limit(-1))),
  ]),

  feature('select.cast', 'Reading a relation as a sub-shape (`as`)', [
    wire('set', 'on a multi-valued relation: `as(…)` is a segment of the path', () => Person.select((p) => p.pets.as(Dog).guardDogLevel)),
    wire('single', 'on a single-valued relation', () => Person.select((p) => p.firstPet.as(Dog).guardDogLevel)),
    wire('inherited-property', 'a property the declared shape has too needs no cast segment', () => Person.select((p) => p.pets.as(Dog).bestFriend)),
    wire('same-shape', 'a cast to the shape the relation has', () => Person.select((p) => p.name).where((p) => p.bestFriend.as(Person).name.equals('Moa'))),
    wire('behind-set', 'on a relation of a relation, both with several values', () => Article.select((a) => a.title).where((a) => a.related.topics.as(Topic).some((t: any) => t.name.equals('Birds')))),
    wire('alone', 'a cast without a property is only the relation', () => Person.select((p) => p.pets.as(Dog))),
    wire('nested', 'in the middle of a path', () => Person.select((p) => p.bestFriend.firstPet.as(Dog).guardDogLevel)),
    wire('to-employee', 'the segment names the shape that declares the property', () => Person.select((p) => p.friends.as(Employee).department)),
    wire('declaring-shape', 'cast two levels down, read a property of the level between: the segment names that level', () =>
      Notice.select((n) => n.entries.as(PressReleaseShape).status),
    ),
    wire('deeper-shape', 'cast to a sub-shape, read a property it declares', () =>
      Article.select((a) => a.related.as(PressReleaseShape).contacts),
    ),
    wire('unrelated-base', 'cast to a shape the declared one does not extend', () => Article.select((a) => a.license.as(Topic).name)),
    wire('subselect', 'with a sub-select: the shape is written in the entry', () =>
      Person.select((p) => p.pets.as(Dog).select((d) => [d.guardDogLevel, d.bestFriend])),
    ),
    wire('subselect-empty', 'an empty sub-select is the bare relation: the cast is gone', () => Person.select((p) => p.pets.as(Dog).select(() => []))),
    wire('subselect-empty-limit', 'also beside a limit', () => Person.select((p) => p.pets.as(Dog).select(() => []).limit(2))),
    wire('subselect-named', 'named', () => Person.select((p) => ({dogs: p.pets.as(Dog).select((d) => ({level: d.guardDogLevel}))}))),
    wire('filter', 'with an inline filter', () => Person.select((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(2)).guardDogLevel)),
    wire('filter-then-subselect', 'with a filter and a sub-select', () =>
      Person.select((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(2)).select((d) => [d.guardDogLevel])),
    ),
    wire('two-casts', 'two casts in one path', () => Person.select((p) => p.bestFriend.as(Employee).firstPet.as(Dog).guardDogLevel)),
  ]),

  feature('select.type', 'The types of a node (`$type()`)', [
    wire('subject', 'of the subject', () => Person.select((p) => [p.name, p.$type()])),
    wire('named', 'under a name', () => Person.select((p) => ({kind: p.$type()}))),
    wire('nested', 'of a relation', () => Person.select((p) => [p.bestFriend.$type(), p.friends.$type()])),
    wire('subselect', 'inside a sub-select', () => Person.select((p) => p.friends.select((f) => [f.name, f.$type()]))),
    wire('label', 'by name in a list of labels', () => SelectBuilder.from(Person).select(['name', '$type'])),
    wire('where', 'the type is …', () => Person.select((p) => p.name).where((p) => p.$type().equals(field('Topic')))),
    wire('where-both', 'the types include both', () =>
      Person.select((p) => p.name).where((p) => p.$type().equals(field('A')).and(p.$type().equals(field('B')))),
    ),
    wire('where-not', 'no type is …', () => Person.select((p) => p.name).where((p) => p.$type().equals(field('Topic')).not())),
    wire('where-some', 'with a quantifier', () => Person.select((p) => p.name).where((p) => p.$type().some((t) => t.oneOf([field('A'), field('B')])))),
    wire('where-none', 'with `none`', () => Person.select((p) => p.name).where((p) => p.$type().none((t) => t.equals(field('Topic'))))),
    wire('where-nested', 'of a member, from outside', () => Person.select((p) => p.name).where((p) => p.friends.$type().equals(field('Topic')))),
    wire('where-in-quantifier', 'of a member, inside a quantifier', () =>
      Person.select((p) => p.name).where((p) => p.friends.some((f) => f.$type().equals(field('Topic')).and(f.name.equals('Moa')))),
    ),
    wire('sort', 'as a sort key', () => Person.select((p) => p.name).orderBy((p) => p.bestFriend.$type())),
    wire('property', 'a property of a type: a type is a node of the root shape', () => Person.select((p) => [p.name, (p.$type() as any).label])),
  ]),

  feature('select.preload', 'Preloading what a component needs', [
    wire('field', '`preloadFor` as a selected field', () => Person.select((p) => [p.hobby, p.bestFriend.preloadFor(PersonCard)])),
    wire('field-min', '`min` in a component: the envelope does not say that it needs it', () => {
      const component = {query: Person.select((p) => ({first: p.nickNames.min()}))};
      return Person.select((p) => p.bestFriend.preloadFor(component));
    }),
    wire('field-set', 'on a multi-valued relation', () => Person.select((p) => p.friends.preloadFor(PersonCard))),
    wire('fieldset-component', 'a component that declares a FieldSet', () => {
      const card = {query: FieldSet.for(Person, ['name']), fields: FieldSet.for(Person, ['name', 'hobby'])};
      return Person.select((p) => p.bestFriend.preloadFor(card));
    }),
    wire('builder', '`.preload(relation, component)` is written after the selected fields', () =>
      SelectBuilder.from(Person).select((p) => [p.name]).preload('bestFriend', PersonCard),
    ),
    wire('builder-two', 'several preloads, in call order', () =>
      SelectBuilder.from(Person).preload('friends', PersonCard).preload('bestFriend', PersonCard).select(['name']),
    ),
    wire('builder-alone', 'without a selection', () => SelectBuilder.from(Person).preload('bestFriend', PersonCard)),
    wire('filtered', 'on a filtered relation', () => Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).preloadFor(PersonCard))),
  ]),

  feature('select.target', 'Reading named nodes', [
    wire('reference', '`.for({id})` reads one node', () => Person.select((p) => p.name).for(entity('p1'))),
    wire('string', '`.for(iri)`', () => Person.select((p) => p.name).for('https://data.example.org/p1')),
    wire('prefixed', 'a prefixed name in a string is expanded', () => Person.select((p) => p.name).for('ex:p1')),
    wire('scheme', 'a known scheme is no prefix', () => Person.select((p) => p.name).for('urn:person:p1')),
    wire('reference-not-expanded', 'an `{id}` is taken as it is', () => Person.select((p) => p.name).for({id: 'ex:p1'})),
    wire('null', '`.for(null)` answers nothing, and says so', () => Person.select((p) => p.name).for(null)),
    wire('several', '`.forAll(ids)`', () => Person.select((p) => p.name).forAll([entity('p1'), entity('p2')])),
    wire('several-strings', 'strings and references mixed', () => Person.select((p) => p.name).forAll(['ex:p1', entity('p2')])),
    wire('several-none', 'an empty list is nobody', () => Person.select((p) => p.name).forAll([])),
    wire('all-after-one', '`.forAll()` undoes `.for()`', () => Person.select((p) => p.name).for(entity('p1')).forAll()),
    wire('one-after-several', '`.for()` replaces `.forAll()`', () => Person.select((p) => p.name).forAll([entity('p1')]).for(entity('p2'))),
    wire('after-null', '`.for(id)` takes back `.for(null)`', () => Person.select((p) => p.name).for(null).for(entity('p1'))),
    wire('null-after-one', '`.for(null)` replaces `.for(id)`', () => Person.select((p) => p.name).for(entity('p1')).for(null)),
    wire('null-after-several', 'and `.forAll()`', () => Person.select((p) => p.name).forAll([entity('p1')]).for(null)),
    wire('several-after-null', 'so does `.forAll(ids)`', () => Person.select((p) => p.name).for(null).forAll([entity('p1')])),
    wire('all-after-null', 'and `.forAll()`', () => Person.select((p) => p.name).for(null).forAll()),
    wire('one-after-one', 'the last `.for()` wins', () => Person.select((p) => p.name).for(entity('p1')).for(entity('p2'))),
    wire('several-after-one', '`.forAll(ids)` replaces `.for()`', () => Person.select((p) => p.name).for(entity('p1')).forAll([entity('p2')])),
    wire('several-after-several', 'and an earlier `.forAll(ids)`', () => Person.select((p) => p.name).forAll([entity('p1')]).forAll([entity('p2')])),
    wire('all-after-several', '`.forAll()` undoes it', () => Person.select((p) => p.name).forAll([entity('p1')]).forAll()),
    wire('none-after-one', 'an empty list replaces `.for()`', () => Person.select((p) => p.name).for(entity('p1')).forAll([])),
    wire('one-after-none', 'and `.for()` an empty list', () => Person.select((p) => p.name).forAll([]).for(entity('p1'))),
    wire('all-after-none', 'as does `.forAll()`', () => Person.select((p) => p.name).forAll([]).forAll()),
    wire('null-after-none', 'and `.for(null)`', () => Person.select((p) => p.name).forAll([]).for(null)),
    wire('none-first', '`.one()` of an empty list', () => Person.select((p) => p.name).forAll([]).one()),
    wire('several-repeated', 'repeated ids are kept', () => Person.select((p) => p.name).forAll([entity('p1'), entity('p1')])),
    wire('several-after-first', '`.forAll` after `.one()` keeps the limit', () => Person.select((p) => p.name).one().forAll([entity('p1'), entity('p2')])),
    wire('several-first', '`.one()` after `.forAll`', () => Person.select((p) => p.name).forAll([entity('p1'), entity('p2')]).one()),
    wire('for-after-limit', '`.for()` keeps a limit', () => Person.select((p) => p.name).limit(5).for(entity('p1'))),
    wire('one', '`.one()` is the first match', () => Person.select((p) => p.name).one()),
    wire('one-filtered', '`.one()` with a condition on the subject', () => Person.select((p) => p.name).where((p) => p.equals(entity('p1'))).one()),
    wire('one-sorted', '`.one()` of a sorted select', () => Person.select((p) => p.name).orderBy((p) => p.name, 'DESC').one()),
    wire('one-after-limit', '`.one()` replaces the limit', () => Person.select((p) => p.name).limit(5).one()),
    wire('limit-after-one', '`.limit()` after `.one()` replaces its limit', () => Person.select((p) => p.name).one().limit(5)),
    wire('all-after-first', '`.forAll()` after `.one()` keeps its limit, also without ids', () => Person.select((p) => p.name).limit(5).one().forAll()),
    refused('unknown-prefix', 'a prefix nobody loaded', () => Person.select((p) => p.name).for('nope:p1')),
    refused('no-iri', 'a string that is no IRI', () => Person.select((p) => p.name).for('p1')),
    refused('for-list', '`.for()` takes one node: a list has no id, and would read everyone', () => Person.select((p) => p.name).for([entity('p1'), entity('p2')] as any)),
  ]),

  feature('select.paging', 'Limit and offset', [
    wire('limit', 'limit', () => Person.select((p) => p.name).limit(10)),
    wire('offset', 'offset alone', () => Person.select((p) => p.name).offset(20)),
    wire('both', 'the key order does not follow the call order', () => Person.select((p) => p.name).offset(20).limit(10)),
    wire('zero', 'zeros are written', () => Person.select((p) => p.name).limit(0).offset(0)),
    wire('last-wins', 'the last call wins', () => Person.select((p) => p.name).limit(10).limit(3)),
    refused('limit-negative', 'a limit below 0', () => Person.select((p) => p.name).limit(-1)),
    refused('limit-fraction', 'a limit that is no whole number', () => Person.select((p) => p.name).limit(1.5)),
    refused('offset-negative', 'an offset below 0', () => Person.select((p) => p.name).offset(-1)),
  ]),

  feature('select.sort', 'Sorting', [
    wire('ascending', 'ascending unless stated', () => Person.select((p) => p.name).orderBy((p) => p.name)),
    wire('descending', 'descending', () => Person.select((p) => p.name).orderBy((p) => p.name, 'DESC')),
    wire('several', 'several keys share one direction', () => Person.select((p) => p.name).orderBy((p) => [p.hobby, p.name], 'DESC')),
    wire('nested', 'by a nested path', () => Person.select((p) => p.name).orderBy((p) => p.bestFriend.name)),
    wire('relation', 'by a relation', () => Person.select((p) => p.name).orderBy((p) => p.bestFriend)),
    wire('list', 'by an ordered list', () => Article.select((a) => a.title).orderBy((a) => a.keywords as any)),
    wire('subject', 'by the subject: the empty path', () => Person.select((p) => p.name).orderBy((p) => p)),
    wire('subject-last', 'the subject as the last key', () => Person.select((p) => p.name).orderBy((p) => [p.name, p])),
    wire('old-name', 'under its old name', () => Person.select((p) => p.name).sortBy((p) => p.name, 'DESC')),
    wire('expression', 'by a computed value', () => Person.select((p) => p.name).orderBy((p) => p.hobby.strlen(), 'DESC')),
    wire('expression-and-path', 'paths and computed values mixed', () =>
      Person.select((p) => p.name).orderBy((p) => [p.hobby.lcase(), p.name]),
    ),
    wire('filtered', 'by a filtered path', () => Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.name.equals('Anna')).hobby)),
    wire('filtered-second', 'filtered on the second segment', () =>
      Person.select((p) => p.name).orderBy((p) => p.bestFriend.friends.where((f) => f.name.equals('Anna')).hobby, 'DESC'),
    ),
    wire('filtered-and', 'filtered by two conditions', () =>
      Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.name.equals('Anna').and(f.hobby.equals('Chess'))).birthDate),
    ),
    wire('filtered-cast', 'filtered on a cast', () =>
      Person.select((p) => p.name).orderBy((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(1)).guardDogLevel),
    ),
    wire('filtered-class-relation', 'filtered on a relation with only a `class`: the condition starts from the shape for that class', () =>
      Article.select((a) => a.title).orderBy((a) => a.topics.as(Topic).where((t) => t.name.equals('Birds')).name),
    ),
    wire('cast', 'by a cast path', () => Person.select((p) => p.name).orderBy((p) => p.firstPet.as(Dog).guardDogLevel)),
    wire('replaced', 'a second `orderBy` replaces the first', () => Person.select((p) => p.name).orderBy((p) => p.hobby).orderBy((p) => p.name)),
    refused('aggregate', 'a count is no sort key', () => Person.select((p) => p.name).orderBy((p) => p.friends.size() as never)),
    refused('string', 'nor is a string', () => Person.select((p) => p.name).orderBy(() => 'name' as never)),
    refused('nothing', 'nor is nothing', () => Person.select((p) => p.name).orderBy(() => undefined as never)),
    refused('unknown-direction', 'a direction that is neither `ASC` nor `DESC`', () => Person.select((p) => p.name).orderBy((p) => p.name, 'DOWN' as never)),
  ]),

  feature('select.minus', 'Leaving instances out (`minus`)', [
    wire('shape', 'the instances of another shape', () => Person.select((p) => p.name).minus(Employee)),
    wire('condition', 'those that meet a condition', () => Person.select((p) => p.name).minus((p) => p.hobby.equals('Chess'))),
    wire('condition-and', 'two conditions', () =>
      Person.select((p) => p.name).minus((p) => p.hobby.equals('Chess').and(p.name.equals('Moa'))),
    ),
    wire('condition-quantifier', 'a quantifier', () => Person.select((p) => p.name).minus((p) => p.friends.some((f) => f.name.equals('Moa')))),
    wire('condition-term', 'a term test of the subject', () => Person.select((p) => p.name).minus((p) => p.isBlank())),
    wire('property', 'those that have a property: written as property-shape IRIs', () => Person.select((p) => p.name).minus((p) => p.hobby)),
    wire('properties', 'those that have all of these', () => Person.select((p) => p.name).minus((p) => [p.hobby, p.nickNames])),
    wire('nested', 'those that have a nested value', () => Person.select((p) => p.name).minus((p) => [p.bestFriend.name])),
    wire('nested-mixed', 'flat and nested together', () => Person.select((p) => p.name).minus((p) => [p.hobby, p.bestFriend.friends.name])),
    wire('relation', 'those that have a relation', () => Person.select((p) => p.name).minus((p) => p.friends)),
    wire('type', 'those that have a type: the property shape of the root', () => Person.select((p) => p.name).minus((p) => [p.friends.$type()])),
    wire('list', 'those that have an ordered list', () => Article.select((a) => a.title).minus((a) => a.keywords)),
    wire('aggregate', '`min` and `max` here are not in `requires`', () => Metric.select((m) => m.count).minus((m) => m.scores.max().gt(5))),
    wire('inherited', 'an inherited property keeps the IRI of the shape that declares it', () =>
      Employee.select((e) => e.name).minus((e) => [e.name, e.hobby]),
    ),
    wire('several', 'several calls add up', () =>
      Person.select((p) => p.name).minus(Employee).minus((p) => p.hobby.equals('Chess')).minus((p) => p.friends),
    ),
    refused('filtered-path', 'a path with a filter', () => Person.select((p) => p.name).minus((p) => p.friends.where((f) => f.hobby.equals('Go')))),
    wire('size', 'by the number of values', () => Person.select((p) => p.name).minus((p) => p.friends.size().gt(1))),
  ]),

  feature('select.graphs', 'Reading from named graphs (`from`)', [
    wire('one', 'one graph', () => Person.select((p) => p.name).from('https://data.example.org/graph/a')),
    wire('several', 'several, without repeats, in the order given', () =>
      Person.select((p) => p.name).from(['https://data.example.org/graph/b', 'https://data.example.org/graph/a', 'https://data.example.org/graph/b']),
    ),
    wire('portable', 'the portable graph names', () =>
      Person.select((p) => p.name).from([graphs.default, graphs.union, graphs.allOntologies, graphs.allShapes, graphs.registry]),
    ),
    wire('urn', 'any absolute IRI', () => Person.select((p) => p.name).from('urn:graph:a')),
    wire('last', '`graphs` is the last key of a select', () =>
      Person.select((p) => p.name).from('urn:graph:a').where((p) => p.name.equals('Moa')).orderBy((p) => p.name).limit(1),
    ),
    wire('replaced', 'a second call replaces the first', () => Person.select((p) => p.name).from('urn:graph:a').from('urn:graph:b')),
    refused('empty', 'an empty list', () => Person.select((p) => p.name).from([])),
    refused('relative', 'a name that is no absolute IRI', () => Person.select((p) => p.name).from('graph/a')),
    refused('spaces', 'an IRI with a space', () => Person.select((p) => p.name).from('https://data.example.org/graph a')),
  ]),

  feature('select.builder', 'Building a select from strings', [
    wire('labels', 'fields by label', () => SelectBuilder.from(Person).select(['name', 'friends'])),
    wire('shape-iri', 'the shape by IRI', () => SelectBuilder.from<typeof Person.prototype>('https://linked.cm/shape/core/Person').select(['name'])),
    wire('iri-callback', 'callbacks work on it too', () =>
      SelectBuilder.from<Person>('https://linked.cm/shape/core/Person').select((p) => p.name).where((p) => p.name.equals('Moa')),
    ),
    wire('fieldset', 'the fields of a FieldSet', () => SelectBuilder.from(Person).select(FieldSet.for(Person, ['name', 'friends.name']))),
    wire('replaced', 'a second `select` replaces the first', () => Person.select((p) => p.name).select((p) => p.hobby)),
    wire('where-replaced', 'a second `where` adds its condition', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess')),
    ),
    wire('everything', 'the key order of a full select, whatever the call order', () =>
      Person.select((p) => p.name)
        .from('urn:graph:a')
        .minus(Employee)
        .orderBy((p) => p.name)
        .where((p) => p.hobby.equals('Chess'))
        .forAll([entity('p1'), entity('p2')])
        .offset(5)
        .limit(10),
    ),
    refused('unknown-shape', 'a shape IRI nobody registered', () => SelectBuilder.from('https://example.org/shape/Unknown').select(['name']).toJSON()),
    refused('unknown-label', 'a label the shape does not have', () => SelectBuilder.from(Person).select(['nope'])),
    refused('unknown-property', 'a property the shape does not have, in a callback', () => Person.select((p) => (p as any).nope)),
    refused('unknown-nested', 'the same on a nested path', () => Person.select((p) => (p.bestFriend as any).nope)),
    wire('where-three', 'conditions add up from the left, as with `.and()`', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess')).where((p) => p.birthDate.isDefined()),
    ),
    wire('where-or', 'an `or` stays together', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess').or(p.hobby.equals('Go'))),
    ),
    wire('where-quantifier', 'a quantifier in a later `where` is written first', () =>
      Person.select((p) => p.name).where((p) => p.name.equals('Semmy')).where((p) => p.friends.some((f) => f.name.equals('Jinx'))),
    ),
  ]),

  feature('select.combinations', 'Features together', [
    wire('subselect-three', 'three fields of a relation', () => Person.select((p) => p.friends.select((f) => [f.name, f.hobby, f.birthDate]))),
    wire('subselect-single-three', 'three fields of a single-valued relation', () =>
      Person.select((p) => p.bestFriend.select((bf) => [bf.name, bf.hobby, bf.isRealPerson])),
    ),
    wire('path-and-subselect', 'a path next to a sub-select', () =>
      Person.select((p) => [p.name, p.friends.select((f) => ({name: f.name, hobby: f.hobby}))]),
    ),
    wire('two-subselects', 'two sub-selects', () =>
      Person.select((p) => [p.friends.select((f) => ({name: f.name})), p.bestFriend.select((bf) => ({hobby: bf.hobby}))]),
    ),
    wire('subselect-one', 'a sub-select of one filtered node', () =>
      Person.select((p) => p.friends.select((f) => ({name: f.name, hobby: f.hobby})))
        .where((p) => p.equals(entity('p1')))
        .one(),
    ),
    wire('minus-chain', 'excluding a shape and a condition', () =>
      Person.select((p) => p.name).minus(Employee).minus((p) => p.hobby.equals('Chess')),
    ),
    wire('minus-mixed', 'excluding a path and a nested path', () =>
      Person.select((p) => p.name).minus((p) => [p.hobby, p.bestFriend.name]),
    ),
    wire('computed-named', 'a named computed field', () => Person.select((p) => ({nameLen: p.name.strlen()}))),
    wire('computed-nested', 'an unnamed computed field on a nested path', () => Person.select((p) => p.bestFriend.name.ucase())),
    wire('computed-in-list', 'a computed field in a list', () => Person.select((p) => [p.name, p.name.strlen()])),
    wire('named-where-computed', 'named fields with a computed condition', () =>
      Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().gt(5)),
    ),
    wire('named-where-arithmetic', 'arithmetic in the condition', () =>
      Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().plus(10).lt(100)),
    ),
    wire('named-where-range', 'a computed range', () =>
      Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().gt(5).and(p.name.strlen().lt(20))),
    ),
    wire('named-where-mixed', 'a path condition and a computed one', () =>
      Person.select((p) => ({name: p.name})).where((p) => p.name.equals('Bob').and(p.name.strlen().gt(3))),
    ),
    wire('named-where-nested', 'a computed condition on a nested path', () =>
      Person.select((p) => ({name: p.name})).where((p) => p.bestFriend.name.strlen().gt(3)),
    ),
    wire('computed-field-and-where', 'a computed field and a computed condition', () =>
      Person.select((p) => ({name: p.name, nameLen: p.name.strlen()})).where((p) => p.name.strlen().gt(2)),
    ),
    wire('report', 'fields, sub-selects, conditions, sorting and paging in one query', () =>
      Article.select((a) => ({
        title: a.title,
        words: a.wordCount,
        long: a.wordCount.gt(1000),
        author: a.author.select((p) => ({name: p.name, friends: p.friends.size()})),
        sections: a.sections
          .where((s) => s.position.gt(0))
          .select((s) => [s.heading, s.subsections.select((sub) => [sub.heading])])
          .orderBy('position')
          .limit(20),
        topics: a.topics.as(Topic).select((t) => [t.name]),
        keywords: a.keywords,
        best: a.rating.max(),
      }))
        .where((a) => a.status.oneOf(['draft', 'published']).and(a.author.name.equals('Moa')).and(a.title.contains('delta')))
        .minus((a) => a.published.equals(false))
        .orderBy((a) => [a.publishedOn, a.title.lcase()], 'DESC')
        .limit(10)
        .offset(20)
        .from(['urn:graph:a', 'urn:graph:b']),
    ),
  ]),

  feature('select.list-refusals', 'What a list property cannot do', [
    refused('equals', 'compare it', () => Article.select((a) => a.title).where((a) => (a.keywords as any).equals('x'))),
    refused('one-of', 'test its membership', () => Article.select((a) => a.title).where((a) => (a.keywords as any).oneOf(['x']))),
    refused('count-distinct', 'count it', () => Article.select((a) => (a.contributors as any).countDistinct())),
    refused('select', 'sub-select it', () => Article.select((a) => (a.contributors as any).select((c: any) => c.id))),
    refused('where', 'filter it', () => Article.select((a) => (a.contributors as any).where((c: any) => c.isIri()))),
    refused('as', 'cast it', () => Article.select((a) => (a.contributors as any).as(Person))),
  ]),

  feature('transactions', 'Queries that run in a store transaction', [
    wire('select', '`txId` is the last key', () => inTransaction(Person.select((p) => p.name).from('urn:graph:a'), 't-1')),
    wire('create', 'a create', () => inTransaction(Person.create({name: 'Moa'}), 't-1')),
    wire('update', 'an update', () => inTransaction(Person.update({name: 'Moa'}).for(entity('p1')), 't-1')),
    wire('delete', 'a delete', () => inTransaction(Person.delete(entity('p1')), 't-1')),
    wire('count', 'a count', () => inTransaction(Person.select().toCount(), 't-1')),
    wire('count-after', 'a count made of it stays in it', () => inTransaction(Person.select((p) => p.name), 't-1').toCount()),
    sent('exists-after', 'and so does an ask', () => inTransaction(Person.select((p) => p.name), 't-1').exists()),
    wire('same-again', 'the same id again changes nothing', () => inTransaction(inTransaction(Person.select((p) => p.name), 't-1'), 't-1')),
    refused('other-id', 'a second, different id', () => inTransaction(inTransaction(Person.select((p) => p.name), 't-1'), 't-2')),
    refused('empty-id', 'an empty id', () => inTransaction(Person.select((p) => p.name), '')),
    wire('step-after', 'a step after it stays in the transaction', () => inTransaction(Person.select((p) => p.name), 't-1').limit(3)),
    wire('target-after', 'also on an update', () => inTransaction(Person.update({name: 'Moa'}), 't-1').for(entity('p1'))),
  ]),
];
