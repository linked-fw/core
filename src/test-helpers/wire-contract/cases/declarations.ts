import {disallowProperty, linkedProperty, literalProperty, objectProperty} from '../../../shapes/SHACL';
import {Shape} from '../../../shapes/Shape';
import {shacl} from '../../../ontologies/shacl';
import {xsd} from '../../../ontologies/xsd';
import {feature, refused, wire} from '../define';
import {Article, field, linkedShape, Part, Person, Pet, PressReleaseShape, Section} from './common';

/** What the entries of `shapes.json` show, and the declarations core refuses. */
export const declarationFeatures = [
  feature('shape.iri', 'The IRIs of shapes', [
    wire('package', 'a package of a scope', () => Article.select()),
    wire('own-root', 'a package with a root of its own', () => Part.select()),
    wire('explicit-name', 'a shape named apart from its class', () => PressReleaseShape.select()),
  ], ['Article', 'Part', 'PressRelease', 'Article.title', 'Part.sku']),
  feature('shape.options', 'Options of a shape', [], ['Topic', 'Section', 'Entry', 'Article', 'Part']),
  feature('shape.cardinality', 'Cardinality', [], ['Entry.code', 'Article.title', 'Article.tags', 'PressRelease.contacts']),
  feature('shape.literal', 'Literal properties and datatypes', [], [
    'Person.name', 'Person.birthDate', 'Person.isRealPerson', 'Metric.score', 'Metric.rating', 'Metric.views', 'Metric.count', 'Metric.joinedOn', 'Article.embargo',
  ]),
  feature('shape.relation', 'Relations: value shape, class, both or neither', [], [
    'Person.bestFriend', 'Person.friends', 'Article.author', 'Article.topics', 'Article.license',
  ]),
  feature('shape.node-kind', 'Node kinds', [], ['Article.sources', 'Article.location', 'Article.extra', 'Article.license']),
  feature('shape.owned', 'Owned values', [], ['Article.sections', 'Section.subsections', 'Section']),
  feature('shape.constraints', 'Value constraints', [], [
    'Entry.code', 'Article.status', 'Article.rating', 'Article.wordCount', 'Article.tags', 'Article.publishedOn', 'Article.license', 'Article.publisher', 'Route.aliases',
  ]),
  feature('shape.display', 'Names, order, groups and display hints', [], ['Entry.code', 'Entry.createdAt', 'Entry.remarks', 'Article.sections']),
  feature('shape.lists', 'List properties', [
    refused('with-shape', 'a list takes no value shape', () => {
      class BadListShape extends Shape {
        @objectProperty({path: field('x1'), list: true, shape: Person})
        get items(): any {
          return null;
        }
      }
      linkedShape(BadListShape);
    }),
    refused('with-datatype', 'nor a datatype', () => {
      class BadListDatatype extends Shape {
        @literalProperty({path: field('x2'), list: true, datatype: xsd.string})
        get items(): any {
          return null;
        }
      }
      linkedShape(BadListDatatype);
    }),
    refused('with-max-count', 'nor a maximum', () => {
      class BadListMaxCount extends Shape {
        @literalProperty({path: field('x3'), list: true, maxCount: 3})
        get items(): any {
          return null;
        }
      }
      linkedShape(BadListMaxCount);
    }),
    refused('with-node-kind', 'nor a node kind', () => {
      class BadListNodeKind extends Shape {
        @linkedProperty({path: field('x4'), list: true, nodeKind: shacl.IRI})
        get items(): any {
          return null;
        }
      }
      linkedShape(BadListNodeKind);
    }),
  ], ['Article.keywords', 'Article.contributors', 'Article.references']),
  feature('shape.paths', 'Property paths', [
    refused('empty-step', 'a step that is neither an IRI nor a prefixed name', () => {
      class BadPath extends Shape {
        @literalProperty({path: 'field:a/not an iri'})
        get bad(): any {
          return null;
        }
      }
      linkedShape(BadPath);
    }),
    refused('no-iri', 'a term that is no absolute IRI', () => {
      class RelativePath extends Shape {
        @literalProperty({path: {id: 'not an iri'}})
        get bad(): any {
          return null;
        }
      }
      linkedShape(RelativePath);
    }),
    refused('unclosed', 'an unclosed group', () => {
      class UnclosedPath extends Shape {
        @literalProperty({path: '(field:a/field:b'})
        get bad(): any {
          return null;
        }
      }
      linkedShape(UnclosedPath);
    }),
  ], [
    'Route.iri', 'Route.prefixed', 'Route.sequence', 'Route.sequenceList', 'Route.alternative', 'Route.previous', 'Route.zeroOrMore', 'Route.oneOrMore',
    'Route.zeroOrOne', 'Route.negated', 'Route.grouped', 'Route.bracketed', 'Route.structured', 'PathNode.friendName',
  ]),
  feature('shape.inheritance', 'Inheritance: overrides may only narrow', [
    refused('lower-min', 'a lower minimum', () => {
      class LowerMin extends Section {
        @literalProperty({path: field('heading'), minCount: 0})
        get heading(): string {
          return '';
        }
      }
      linkedShape(LowerMin);
    }),
    refused('higher-max', 'a higher maximum', () => {
      class HigherMax extends Person {
        @literalProperty({path: {id: 'https://example.org/props/name'}, maxCount: 2})
        get name(): string {
          return '';
        }
      }
      linkedShape(HigherMax);
    }),
    refused('disallow-required', 'disallowing a property the parent requires', () => {
      class DisallowRequired extends Section {
        @disallowProperty
        get heading(): string {
          return '';
        }
      }
      linkedShape(DisallowRequired);
    }),
    refused('disallow-required-above', 'disallowing a property a shape further up requires', () => {
      class PlainSection extends Section {}
      linkedShape(PlainSection);
      class DisallowRequiredAbove extends PlainSection {
        @disallowProperty
        get heading(): string {
          return '';
        }
      }
      linkedShape(DisallowRequiredAbove);
    }),
    refused('max-below-min', 'a maximum below the inherited minimum', () => {
      class MaxBelowMin extends Section {
        @literalProperty({path: field('heading'), maxCount: 0})
        get heading(): string {
          return '';
        }
      }
      linkedShape(MaxBelowMin);
    }),
    refused('min-above-max', 'a minimum above the inherited maximum', () => {
      class MinAboveMax extends Section {
        @literalProperty({path: field('position'), minCount: 2})
        get position(): number {
          return null;
        }
      }
      linkedShape(MinAboveMax);
    }),
    refused('require-disallowed', 'requiring a property a shape above disallows', () => {
      class WithoutPosition extends Section {
        @disallowProperty
        get position(): number {
          return null;
        }
      }
      linkedShape(WithoutPosition);
      class RequireDisallowed extends WithoutPosition {
        @literalProperty({path: field('position'), minCount: 1})
        get position(): number {
          return null;
        }
      }
      linkedShape(RequireDisallowed);
    }),
    refused('other-datatype', 'another datatype', () => {
      class OtherDatatype extends Section {
        @literalProperty({path: field('position'), datatype: xsd.decimal})
        get position(): number {
          return null;
        }
      }
      linkedShape(OtherDatatype);
    }),
    refused('other-path', 'another path', () => {
      class OtherPath extends Section {
        @literalProperty({path: field('otherHeading')})
        get heading(): string {
          return '';
        }
      }
      linkedShape(OtherPath);
    }),
    refused('other-shape', 'a value shape that is no sub-shape', () => {
      class OtherShape extends Person {
        @objectProperty({path: {id: 'https://example.org/props/bestFriend'}, shape: Pet as any})
        get bestFriend(): any {
          return null;
        }
      }
      linkedShape(OtherShape);
    }),
    refused('wider-kind', 'a wider node kind', () => {
      class WiderKind extends Person {
        @linkedProperty({path: {id: 'https://example.org/props/name'}, nodeKind: shacl.IRIOrLiteral})
        get name(): string {
          return '';
        }
      }
      linkedShape(WiderKind);
    }),
    refused('not-owned', 'dropping ownership', () => {
      class NotOwned extends Section {
        @objectProperty({path: field('subsection'), shape: Section, contains: false})
        get subsections(): any {
          return null;
        }
      }
      linkedShape(NotOwned);
    }),
    refused('list', 'turning a property into a list', () => {
      class NowAList extends Person {
        @literalProperty({path: {id: 'https://example.org/props/nickName'}, list: true})
        get nickNames(): string[] {
          return [];
        }
      }
      linkedShape(NowAList);
    }),
    refused('deactivate', 'deactivating an inherited property', () => {
      class Deactivates extends Person {
        @literalProperty({path: {id: 'https://example.org/props/hobby'}, deactivated: true})
        get hobby(): string {
          return '';
        }
      }
      linkedShape(Deactivates);
    }),
    refused('same-path', 'an inherited path under a new label', () => {
      class SamePath extends Person {
        @literalProperty({path: {id: 'https://example.org/props/hobby'}, maxCount: 1})
        get pastime(): string {
          return '';
        }
      }
      linkedShape(SamePath);
    }),
  ], ['Employee', 'Employee.bestFriend', 'PressRelease', 'PressRelease.title', 'PressRelease.legacyId', 'Dog']),
  feature('shape.labels', 'Labels that are refused', [
    refused('dollar', 'a label that starts with `$`', () => {
      class DollarLabel extends Shape {
        @literalProperty({path: field('x5')})
        get $price(): any {
          return null;
        }
      }
      linkedShape(DollarLabel);
    }),
    refused('and', 'a label that is a combinator of the JSON (`and`, `or`, `not`)', () => {
      class AndLabel extends Shape {
        @literalProperty({path: field('x6')})
        get and(): any {
          return null;
        }
      }
      linkedShape(AndLabel);
    }),
  ]),
  feature('shape.owned-refusals', 'Ownership needs a shape', [
    refused('without-shape', '`contains` without a shape', () => {
      class OwnsNothing extends Shape {
        @objectProperty({path: field('x7'), contains: true})
        get parts(): any {
          return null;
        }
      }
      linkedShape(OwnsNothing);
    }),
  ]),
];
