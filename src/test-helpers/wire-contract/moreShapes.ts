/**
 * The shapes only the `shapes` layer uses, beside those of `shapes.ts`: every kind of constraint
 * value, the path forms SHACL can express, target classes shared between shapes, and shapes given as
 * data with the metadata no decorator sets.
 */
import type {ShapeSet} from '../../collections/ShapeSet';
import {shacl} from '../../ontologies/shacl';
import {xsd} from '../../ontologies/xsd';
import type {NodeShapeWire} from '../../shapes/nodeShapeWire';
import {disallowProperty, literalProperty, objectProperty} from '../../shapes/SHACL';
import {Shape} from '../../shapes/Shape';
import {acme, FIELD, field, linkedShape, Topic} from './shapes';

/** Without a target class of its own: core takes the one of its parent. */
@linkedShape
export class SubTopic extends Topic {
  @literalProperty({path: field('scope'), maxCount: 1})
  get scope(): string {
    return '';
  }
}

/** A second view on the class of `Trail`, unrelated to it. (Not one a relation names as its `class`: that would change queries.) */
@linkedShape
export class IndexCard extends Shape {
  static targetClass = field('Trail');

  @literalProperty({path: field('heading'), maxCount: 1})
  get heading(): string {
    return '';
  }
}

/** Every path form that has a SHACL representation (a negated property set has none). */
@linkedShape
export class Trail extends Shape {
  static targetClass = field('Trail');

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

  @objectProperty({path: '^field:next', shape: Trail})
  get previous(): ShapeSet<Trail> {
    return null;
  }

  @objectProperty({path: 'field:next*', shape: Trail})
  get zeroOrMore(): ShapeSet<Trail> {
    return null;
  }

  @objectProperty({path: 'field:next+', shape: Trail})
  get oneOrMore(): ShapeSet<Trail> {
    return null;
  }

  @objectProperty({path: 'field:next?', shape: Trail})
  get zeroOrOne(): ShapeSet<Trail> {
    return null;
  }

  @literalProperty({path: '(field:a|^field:b)/<https://example.org/field/c>+'})
  get grouped(): string[] {
    return [];
  }

  @literalProperty({path: {alt: [{inv: field('a')}, {zeroOrOne: {seq: [field('b'), field('c')]}}]}})
  get structured(): string[] {
    return [];
  }

  /** One item is the item itself. */
  @literalProperty({path: {seq: [field('single')]}, equals: field('iri')})
  get single(): string[] {
    return [];
  }

  /** Owned through a path of more than one step: no single-owner constraint. */
  @objectProperty({path: [field('stage'), field('stop')], shape: Trail, contains: true})
  get stops(): ShapeSet<Trail> {
    return null;
  }
}

/** Every kind of value a constraint can hold, and text that needs escaping. */
@linkedShape({description: 'Line one.\nA "quoted" word, a back\\slash, a\ttab: é ☕ 🎉'})
export class Specimen extends Shape {
  static targetClass = field('Specimen');

  @literalProperty({path: field('amount'), datatype: xsd.decimal, minInclusive: -0.5, maxExclusive: 1e21, defaultValue: 1e-7})
  get amount(): number {
    return null;
  }

  @literalProperty({path: field('level'), datatype: xsd.integer, in: [3, 1, 2.5], hasValue: 3})
  get levels(): number[] {
    return [];
  }

  @literalProperty({path: field('active'), datatype: xsd.boolean, defaultValue: false, hasValue: true, maxCount: 1})
  get active(): boolean {
    return null;
  }

  @literalProperty({path: field('seenOn'), datatype: xsd.date, defaultValue: new Date('2024-02-29T00:00:00.000Z'), maxCount: 1})
  get seenOn(): Date {
    return null;
  }

  @literalProperty({path: field('opensAt'), datatype: xsd.time, defaultValue: '09:30:00', maxCount: 1})
  get opensAt(): string {
    return '';
  }

  /** Repeated and mixed members, kept in order. */
  @literalProperty({path: field('mark'), in: ['b', 'a', 'b', '', field('Mark'), true]})
  get marks(): string[] {
    return [];
  }

  @literalProperty({path: field('code'), pattern: /^\d+\/"[\\w]"$/, order: 0, displayRank: 2, displayHidden: false})
  get code(): string[] {
    return [];
  }

  @objectProperty({path: field('habitat'), nodeKind: shacl.BlankNode, class: field('Habitat'), minCount: 0})
  get habitats(): ShapeSet<Shape> {
    return null;
  }

  /** Local names Turtle cannot write behind a prefix. */
  @objectProperty({path: field('a/b'), hasValue: field('ends-with.'), defaultValue: field('')})
  get awkward(): ShapeSet<Shape> {
    return null;
  }
}

/** Owns its lids, but has no target class: its owners cannot be named, so nothing is generated. */
@acme.linkedShape
export class Crate extends Shape {
  @objectProperty({path: field('lid'), shape: Crate, contains: true})
  get lids(): ShapeSet<Crate> {
    return null;
  }
}

/** Has the IRI of the constraint generated for `Section.subsections`. Registered by its own cases only. */
@linkedShape({name: 'Section.subsections.singleOwner'})
export class Clash extends Shape {
  static targetClass = field('Clash');
}

/** Patterns as a user writes them; the metadata has the text `RegExp.source` gives. Registered by its own cases only. */
@linkedShape
export class Patterns extends Shape {
  static targetClass = field('Patterns');

  @literalProperty({path: field('slash'), pattern: new RegExp('^a/b$')})
  get slash(): string[] {
    return [];
  }

  @literalProperty({path: field('slashEscaped'), pattern: new RegExp('^a\\/b$')})
  get slashEscaped(): string[] {
    return [];
  }

  /** Not escaped inside a class, whatever the class holds. */
  @literalProperty({path: field('slashInClass'), pattern: new RegExp('[[/\\]/]/\\[/')})
  get slashInClass(): string[] {
    return [];
  }

  @literalProperty({path: field('lineEnds'), pattern: new RegExp('a\nb\r[\n]\u2028\u2029\t')})
  get lineEnds(): string[] {
    return [];
  }

  /** A line end that has a backslash already keeps one. */
  @literalProperty({path: field('lineEndEscaped'), pattern: new RegExp('a\\\nb\\\\\n')})
  get lineEndEscaped(): string[] {
    return [];
  }

  @literalProperty({path: field('empty'), pattern: new RegExp('')})
  get empty(): string[] {
    return [];
  }
}

/** What `Sealed` disallows, each with another origin of its `maxCount`. */
@linkedShape
export class Unsealed extends Shape {
  static targetClass = field('Unsealed');

  @literalProperty({path: field('stated'), maxCount: 3})
  get stated(): string[] {
    return [];
  }

  @literalProperty({path: field('unlimited')})
  get unlimited(): string[] {
    return [];
  }

  @literalProperty({path: field('listed'), list: true})
  get listed(): string[] {
    return [];
  }

  @literalProperty({path: field('narrowed'), maxCount: 2})
  get narrowed(): string[] {
    return [];
  }
}

/** Overrides `narrowed` without a `maxCount` of its own. */
@linkedShape
export class HalfSealed extends Unsealed {
  static targetClass = field('HalfSealed');

  @literalProperty({path: field('narrowed'), maxLength: 9})
  get narrowed(): string[] {
    return [];
  }
}

/** Registered by its own cases only, like the two above. */
@linkedShape
export class Sealed extends HalfSealed {
  static targetClass = field('Sealed');

  @disallowProperty
  get stated(): string[] {
    return [];
  }

  @disallowProperty
  get unlimited(): string[] {
    return [];
  }

  @disallowProperty
  get listed(): string[] {
    return [];
  }

  @disallowProperty
  get narrowed(): string[] {
    return [];
  }
}

/** States a `maxCount` for a property that had none, */
@linkedShape
export class Restated extends Unsealed {
  static targetClass = field('Restated');

  @literalProperty({path: field('unlimited'), maxCount: 5})
  get unlimited(): string[] {
    return [];
  }
}

/** so that it can be disallowed. */
@linkedShape
export class Resealed extends Restated {
  static targetClass = field('Resealed');

  @disallowProperty
  get unlimited(): string[] {
    return [];
  }
}

/** Declares a disallowed property again, without a `maxCount`: it stays disallowed. */
@linkedShape
export class Reopened extends Sealed {
  static targetClass = field('Reopened');

  @literalProperty({path: field('stated'), maxLength: 4})
  get stated(): string[] {
    return [];
  }
}

/** Empty texts: kept where a value is meant, left out of the metadata that is text. Registered by its own cases only. */
@linkedShape({description: ''})
export class Blank extends Shape {
  static targetClass = field('Blank');

  @literalProperty({path: field('defaults'), defaultValue: ''})
  get defaults(): string[] {
    return [];
  }

  @literalProperty({path: field('has'), hasValue: ''})
  get has(): string[] {
    return [];
  }

  @literalProperty({path: field('texts'), name: '', description: ''})
  get texts(): string[] {
    return [];
  }
}

/** A property that is switched off, though it says what it needs. Registered by its own cases only. */
@linkedShape
export class Dormant extends Shape {
  static targetClass = field('Dormant');

  @literalProperty({path: field('idle'), minCount: 1, hasValue: 'x', equals: field('note'), maxLength: 9, deactivated: true})
  get idle(): string[] {
    return [];
  }
}

/** Disallows it: the copy is active, and asks for no value. */
@linkedShape
export class Awake extends Dormant {
  static targetClass = field('Awake');

  @disallowProperty
  get idle(): string[] {
    return [];
  }
}

/** Languages and pattern flags. Registered by its own cases only. */
@linkedShape
export class Translated extends Shape {
  static targetClass = field('Translated');

  @literalProperty({path: field('title'), languageIn: ['nl', 'en-GB'], uniqueLang: true})
  get title(): string[] {
    return [];
  }

  /** `sh:flags` holds `i`, `m` and `s` only, in this order. */
  @literalProperty({path: field('code'), pattern: new RegExp('^a.b$', 'sgmi')})
  get code(): string[] {
    return [];
  }
}

/** The datatypes a library takes from native types; core's `ts` names them, since `number` says less. Registered by its own cases only. */
@linkedShape
export class NativeTypes extends Shape {
  static targetClass = field('NativeTypes');

  @literalProperty({path: field('whole'), datatype: xsd.integer, maxCount: 1})
  get whole(): number {
    return null;
  }

  @literalProperty({path: field('wholes'), datatype: xsd.integer})
  get wholes(): number[] {
    return [];
  }

  @literalProperty({path: field('binary'), datatype: xsd.double, maxCount: 1})
  get binary(): number {
    return null;
  }

  @literalProperty({path: field('exact'), datatype: xsd.decimal, maxCount: 1})
  get exact(): number {
    return null;
  }

  @literalProperty({path: field('flag'), datatype: xsd.boolean, maxCount: 1})
  get flag(): boolean {
    return null;
  }

  @literalProperty({path: field('day'), datatype: xsd.date, maxCount: 1})
  get day(): Date {
    return null;
  }

  @literalProperty({path: field('moment'), datatype: xsd.dateTime, maxCount: 1})
  get moment(): Date {
    return null;
  }

  @literalProperty({path: field('text'), maxCount: 1})
  get text(): string {
    return '';
  }

  /** Named by the author, in every language. */
  @literalProperty({path: field('named'), datatype: xsd.long, maxCount: 1})
  get named(): number {
    return null;
  }
}

/** The shapes that are registered by their own cases only. */
export const separateShapes = [Clash, Patterns, Translated, Blank, Unsealed, HalfSealed, Sealed, Restated, Resealed, Reopened, Dormant, Awake, NativeTypes];

export const moreShapes = [SubTopic, IndexCard, Trail, Specimen, Crate];

const id = (name: string) => `https://linked.cm/shape/field-notes/${name}`;

/**
 * The metadata no decorator sets, as data in the form of `shapes.json`: a store or an editor may
 * hold such shapes.
 */
export const Extended: NodeShapeWire = {
  id: id('Extended'),
  label: 'Extended',
  targetClass: field('Extended'),
  extends: {id: id('Entry')},
  dependent: true,
  sharedTargetClass: true,
  closed: false,
  name: 'Extended entry',
  targetSubjectsOf: [field('extends'), field('code')],
  deactivated: false,
  message: ['Not an extended entry', 'Zie de "regels"'],
  severity: shacl.Warning,
  andShapes: [{id: id('Topic')}, {id: id('Entry')}],
  xoneShapes: [{id: id('Section')}],
  notShape: {id: id('Route')},
  propertyShapes: [
    {
      id: `${id('Extended')}.summary`,
      label: 'summary',
      path: field('summary'),
      nodeKind: shacl.Literal,
      minCount: 0,
      languageIn: ['nl', 'en-GB'],
      uniqueLang: true,
      flags: 'i',
      pattern: '^\\S',
      patternFlags: 'i',
      deactivated: true,
      message: ['No summary'],
      severity: shacl.Info,
      qualifiedMinCount: 1,
      properties: [{id: `${id('Entry')}.code`}],
    },
    {id: `${id('Extended')}.nothing`, label: 'nothing', path: {id: `${FIELD}nothing`}, languageIn: [], in: []},
  ],
};

/** Data that says little: empty texts, empty lists, marks that are false and counts of nought. */
export const Sparse: NodeShapeWire = {
  id: id('Sparse'),
  label: 'Sparse',
  description: '',
  targetClass: field('Sparse'),
  dependent: false,
  sharedTargetClass: false,
  closed: false,
  ignoredProperties: [],
  name: '',
  targetSubjectsOf: [],
  deactivated: false,
  message: [],
  andShapes: [],
  xoneShapes: [],
  propertyShapes: [
    {
      id: `${id('Sparse')}.texts`,
      label: 'texts',
      path: field('texts'),
      name: '',
      description: '',
      defaultValue: '',
      hasValueConstraint: '',
      pattern: '',
      patternFlags: '',
      flags: '',
      in: [''],
      languageIn: [''],
      message: [''],
    },
    {
      id: `${id('Sparse')}.lists`,
      label: 'lists',
      path: field('lists'),
      in: [],
      languageIn: [],
      message: [],
      properties: [],
    },
    {
      id: `${id('Sparse')}.marks`,
      label: 'marks',
      path: field('marks'),
      displayHidden: false,
      contains: false,
      list: false,
      uniqueLang: false,
      deactivated: false,
      defaultValue: false,
      hasValueConstraint: false,
    },
    {
      id: `${id('Sparse')}.counts`,
      label: 'counts',
      path: field('counts'),
      minCount: 0,
      maxCount: 0,
      order: 0,
      displayRank: 0,
      minLength: 0,
      maxLength: 0,
      minInclusive: 0,
      maxInclusive: 0,
      qualifiedMinCount: 0,
      defaultValue: 0,
    },
  ],
};
