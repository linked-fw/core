/**
 * The fixture shapes of the wire contract, in addition to those of `query-fixtures.ts`. Between them
 * they use every property option, every path form and every kind of inheritance a shape can declare.
 */
import type {ShapeSet} from '../../collections/ShapeSet';
import {linkedPackage} from '../../utils/Package';
import {disallowProperty, linkedProperty, literalProperty, objectProperty} from '../../shapes/SHACL';
import {Shape} from '../../shapes/Shape';
import {shacl} from '../../ontologies/shacl';
import {xsd} from '../../ontologies/xsd';
import {Prefix} from '../../utils/Prefix';
import {Person} from '../query-fixtures';
import {TypedLiteral} from '../../extensions/TypedLiteral';
import {CODE, SPAN, Span} from './extension';

export {CODE, Span} from './extension';

/** The prefix map the cases assume, loaded as an app loads its own. */
export const CONTRACT_PREFIXES = {
  field: 'https://example.org/field/',
  ex: 'https://data.example.org/',
} as const;
Prefix.load(CONTRACT_PREFIXES);

export const FIELD = 'https://example.org/field/';
export const field = (name: string) => ({id: `${FIELD}${name}`});

/** The scope is dropped and the underscore becomes a hyphen: `…/shape/field-notes/…`. */
export const FIELD_PACKAGE = '@example/Field_Notes';
export const {linkedShape} = linkedPackage(FIELD_PACKAGE);

/** A package that publishes under a root of its own (`baseUri`). */
export const ACME_PACKAGE = 'acme.inventory';
export const acme = linkedPackage(ACME_PACKAGE, {baseUri: 'https://acme.example.org/'} as never);

/** Reached by class only (`class: field:Topic`), never by a declared value shape. */
@linkedShape({description: 'A subject a note is about.'})
export class Topic extends Shape {
  static targetClass = field('Topic');

  @literalProperty({path: field('topicName'), maxCount: 1})
  get name(): string {
    return '';
  }

  @objectProperty({path: field('broader'), shape: Topic})
  get broader(): ShapeSet<Topic> {
    return null;
  }
}

/** Owned structure: a section exists only as part of its article, and owns its subsections. */
@linkedShape({dependent: true})
export class Section extends Shape {
  static targetClass = field('Section');

  @literalProperty({path: field('heading'), datatype: xsd.string, required: true, maxCount: 1})
  get heading(): string {
    return '';
  }

  @literalProperty({path: field('position'), datatype: xsd.integer, maxCount: 1})
  get position(): number {
    return null;
  }

  @objectProperty({path: field('subsection'), shape: Section, contains: true})
  get subsections(): ShapeSet<Section> {
    return null;
  }
}

/** Documentation and display metadata, and constraints that core records without enforcing. */
@linkedShape({description: 'Anything with a code.', sharedTargetClass: true})
export class Entry extends Shape {
  static targetClass = field('Entry');

  @literalProperty({
    path: 'field:code',
    datatype: xsd.string,
    required: true,
    maxCount: 1,
    name: 'Code',
    description: 'The code printed on the label.',
    pattern: /^[a-z]{2}-\d+$/i,
    minLength: 4,
    maxLength: 12,
    order: 1,
    group: field('IdentityGroup'),
    displayRank: 1,
  })
  get code(): string {
    return '';
  }

  @literalProperty({path: field('createdAt'), datatype: xsd.dateTime, maxCount: 1, displayHidden: true})
  get createdAt(): Date {
    return null;
  }

  @literalProperty({path: field('remark'), deactivated: true})
  get remarks(): string[] {
    return [];
  }

  @literalProperty({path: field('legacyId'), maxCount: 1})
  get legacyId(): string {
    return '';
  }
}

@linkedShape({closed: true, ignoredProperties: [field('importedFrom')]})
export class Article extends Entry {
  static targetClass = field('Article');

  @literalProperty({path: field('title'), datatype: xsd.string, minCount: 1, maxCount: 1, minLength: 1})
  get title(): string {
    return '';
  }

  @literalProperty({
    path: field('status'),
    maxCount: 1,
    in: ['draft', 'published', 'archived'],
    defaultValue: 'draft',
  })
  get status(): string {
    return '';
  }

  @literalProperty({path: field('rating'), datatype: xsd.decimal, maxCount: 1, minInclusive: 0, maxInclusive: 5})
  get rating(): number {
    return null;
  }

  @literalProperty({
    path: field('wordCount'),
    datatype: xsd.integer,
    maxCount: 1,
    minExclusive: 0,
    maxExclusive: 1000000,
  })
  get wordCount(): number {
    return null;
  }

  @literalProperty({path: field('tag'), disjoint: field('title')})
  get tags(): string[] {
    return [];
  }

  @literalProperty({path: field('published'), datatype: xsd.boolean, maxCount: 1})
  get published(): boolean {
    return null;
  }

  @literalProperty({
    path: field('publishedOn'),
    datatype: xsd.date,
    maxCount: 1,
    lessThanOrEquals: field('updatedAt'),
    lessThan: field('expiresAt'),
  })
  get publishedOn(): Date {
    return null;
  }

  @literalProperty({path: field('updatedAt'), datatype: xsd.dateTime, maxCount: 1})
  get updatedAt(): Date {
    return null;
  }

  @literalProperty({path: field('embargo'), datatype: xsd.time, maxCount: 1})
  get embargo(): string {
    return '';
  }

  /** The value shape is named by package and shape name, as a circular import needs. */
  @objectProperty({path: field('author'), shape: ['@_linked/core', 'Person'], maxCount: 1})
  get author(): Person {
    return null;
  }

  @objectProperty({path: field('section'), shape: Section, contains: true, sortBy: field('position')})
  get sections(): ShapeSet<Section> {
    return null;
  }

  @objectProperty({path: field('related'), shape: Article})
  get related(): ShapeSet<Article> {
    return null;
  }

  @objectProperty({path: field('topic'), class: field('Topic')})
  get topics(): ShapeSet<Topic> {
    return null;
  }

  @objectProperty({path: field('mainTopic'), class: field('Topic'), maxCount: 1})
  get mainTopic(): Topic {
    return null;
  }

  /** A relation that states neither a value shape nor a class. */
  @objectProperty({path: field('license'), maxCount: 1, in: [field('CC0'), field('CC-BY')]})
  get license(): Shape {
    return null;
  }

  @objectProperty({path: field('publisher'), maxCount: 1, hasValue: field('FieldPress')})
  get publisher(): Shape {
    return null;
  }

  @linkedProperty({path: field('source'), nodeKind: [shacl.IRI, shacl.Literal] as never})
  get sources(): any {
    return null;
  }

  @objectProperty({path: field('location'), nodeKind: shacl.BlankNodeOrIRI, maxCount: 1})
  get location(): Shape {
    return null;
  }

  @linkedProperty({path: field('extra')})
  get extra(): any {
    return null;
  }

  @literalProperty({path: field('keyword'), list: true})
  get keywords(): string[] {
    return [];
  }

  @objectProperty({path: field('contributor'), list: true})
  get contributors(): {id: string}[] {
    return [];
  }

  @linkedProperty({path: field('reference'), list: true})
  get references(): (string | {id: string})[] {
    return [];
  }
}

/** Overrides that narrow, an explicit shape name, and an inherited property that is not allowed. */
@linkedShape({name: 'PressRelease'})
export class PressReleaseShape extends Article {
  static targetClass = field('PressRelease');

  /** Keeps the inherited datatype, minCount and maxCount. */
  @literalProperty({path: field('title'), maxLength: 80})
  get title(): string {
    return '';
  }

  @literalProperty({path: field('contact'), datatype: xsd.string, minCount: 1, maxCount: 3})
  get contacts(): string[] {
    return [];
  }

  @disallowProperty
  get legacyId(): string {
    return '';
  }
}

/** Every form of property path, written as text and as structure. */
@linkedShape
export class Route extends Shape {
  static targetClass = field('Route');

  @literalProperty({path: 'https://example.org/field/iri', maxCount: 1})
  get iri(): string {
    return '';
  }

  @literalProperty({path: 'field:prefixed', maxCount: 1})
  get prefixed(): string {
    return '';
  }

  @literalProperty({path: 'field:a/field:b'})
  get sequence(): string[] {
    return [];
  }

  @literalProperty({path: [field('a'), field('b'), field('c')]})
  get sequenceList(): string[] {
    return [];
  }

  @literalProperty({path: 'field:a|field:b/field:c'})
  get alternative(): string[] {
    return [];
  }

  @objectProperty({path: '^field:next', shape: Route})
  get previous(): ShapeSet<Route> {
    return null;
  }

  @objectProperty({path: 'field:next*', shape: Route})
  get zeroOrMore(): ShapeSet<Route> {
    return null;
  }

  @objectProperty({path: 'field:next+', shape: Route})
  get oneOrMore(): ShapeSet<Route> {
    return null;
  }

  @objectProperty({path: 'field:next?', shape: Route})
  get zeroOrOne(): ShapeSet<Route> {
    return null;
  }

  @objectProperty({path: '!(field:next|^field:next)', shape: Route})
  get negated(): ShapeSet<Route> {
    return null;
  }

  @literalProperty({path: '(field:a|^field:b)/<https://example.org/field/c>+'})
  get grouped(): string[] {
    return [];
  }

  @literalProperty({path: '<urn:field:d>', maxCount: 1})
  get bracketed(): string {
    return '';
  }

  @literalProperty({path: {alt: [{inv: field('a')}, {zeroOrOne: {seq: [field('b'), field('c')]}}]}})
  get structured(): string[] {
    return [];
  }

  /** The values must equal those of another property. */
  @literalProperty({path: field('alias'), equals: field('iri')})
  get aliases(): string[] {
    return [];
  }
}

/** A shape of the package with a root of its own, without a target class. */
@acme.linkedShape
export class Part extends Shape {
  @literalProperty({path: field('sku'), maxCount: 1})
  get sku(): string {
    return '';
  }
}

/** What a translation gets wrong most easily: JavaScript's patterns, and properties whose node kind alone tells what they hold. */
@linkedShape
export class Notice extends Shape {
  static targetClass = field('Notice');

  /** White space as JavaScript has it: the no-break space and U+FEFF too. */
  @literalProperty({path: field('blank'), maxCount: 1, pattern: /^\s$/})
  get blank(): string {
    return '';
  }

  /** ASCII digits only. */
  @literalProperty({path: field('digits'), maxCount: 1, pattern: /^\d+$/})
  get digits(): string {
    return '';
  }

  /** ASCII letters, digits and `_` only. */
  @literalProperty({path: field('word'), maxCount: 1, pattern: /^\w+$/})
  get word(): string {
    return '';
  }

  /** One UTF-16 unit, no line end. */
  @literalProperty({path: field('unit'), maxCount: 1, pattern: /^.$/})
  get unit(): string {
    return '';
  }

  /** One code point. */
  @literalProperty({path: field('point'), maxCount: 1, pattern: /^.$/u})
  get point(): string {
    return '';
  }

  /** `\d`, `-` and `x`: no range. */
  @literalProperty({path: field('dashed'), maxCount: 1, pattern: /^[\d-x]+$/})
  get dashed(): string {
    return '';
  }

  @literalProperty({path: field('letter'), maxCount: 1, pattern: /^[ks]$/i})
  get letter(): string {
    return '';
  }

  /** With `i` and `u` together `\w` also has the Kelvin sign and the long s. */
  @literalProperty({path: field('folded'), maxCount: 1, pattern: /^\w$/iu})
  get folded(): string {
    return '';
  }

  /** And so has `\b`. */
  @literalProperty({path: field('edge'), maxCount: 1, pattern: /\bx/iu})
  get edge(): string {
    return '';
  }

  /** Any line, since `m` lets `^` and `$` match at line ends. */
  @literalProperty({path: field('line'), maxCount: 1, pattern: /^ok$/m})
  get line(): string {
    return '';
  }

  /** A relation to a shape two levels above `PressRelease`. */
  @objectProperty({path: field('entry'), shape: Entry})
  get entries(): ShapeSet<Entry> {
    return null;
  }

  /** One node or literal. */
  @linkedProperty({path: field('about'), maxCount: 1, nodeKind: [shacl.IRI, shacl.Literal] as never})
  get about(): any {
    return null;
  }

  /** Several literals, by node kind only. */
  @linkedProperty({path: field('remarks'), nodeKind: shacl.Literal})
  get remarks(): any {
    return null;
  }

  /** One literal, by node kind only. */
  @linkedProperty({path: field('subtitle'), maxCount: 1, nodeKind: shacl.Literal})
  get subtitle(): any {
    return null;
  }
}

/** Values of a datatype the extension `span` brings, and of one nobody knows. */
@linkedShape
export class Booking extends Shape {
  static targetClass = field('Booking');

  @literalProperty({path: field('name'), maxCount: 1})
  get name(): string {
    return '';
  }

  @literalProperty({path: field('during'), datatype: {id: SPAN}, maxCount: 1})
  get during(): Span {
    return undefined as never;
  }

  @literalProperty({path: field('break'), datatype: {id: SPAN}})
  get breaks(): Span[] {
    return [];
  }

  @literalProperty({path: field('bookingCode'), datatype: {id: CODE}, maxCount: 1})
  get code(): TypedLiteral {
    return undefined as never;
  }
}

export const contractShapes = [Topic, Section, Entry, Article, PressReleaseShape, Route, Part, Notice, Booking];
