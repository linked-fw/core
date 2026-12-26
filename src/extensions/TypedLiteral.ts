/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import {brandLinkedClass, isLinkedInstance} from '../utils/linkedError.js';

/**
 * A literal with a datatype JavaScript has no value for: its lexical form and its datatype IRI.
 *
 * It can be written to a property, compared with, and passed to a function, and always reaches
 * the store as `"lexical"^^<datatype>`. On the wire it is `{"@value": lexical, "@type": datatype}`.
 * An extension subclasses it to give a datatype a value of its own (`Geo` in `@_linked/geo`) and
 * registers the subclass so that reads answer it (`registerQueryExtension`).
 *
 * Immutable: a subclass may cache what it parsed, but `lexical` and `datatype` say all there is.
 */
export class TypedLiteral {
  constructor(
    readonly lexical: string,
    /** The datatype's IRI. */
    readonly datatype: string,
  ) {
    if (typeof lexical !== 'string') {
      throw new Error(`A typed literal needs its lexical form as a string, got ${typeof lexical}.`);
    }
    if (typeof datatype !== 'string' || !datatype) {
      throw new Error('A typed literal needs its datatype as an IRI string.');
    }
  }

  /** The same literal: equal lexical form and datatype. */
  sameTerm(other: unknown): boolean {
    return isTypedLiteral(other) && other.lexical === this.lexical && other.datatype === this.datatype;
  }

  /** The DSL-JSON form. */
  toJSON(): TypedLiteralJSON {
    return {'@value': this.lexical, '@type': this.datatype};
  }

  toString(): string {
    return this.lexical;
  }
}
brandLinkedClass(TypedLiteral, '@_linked/core', 'TypedLiteral');

/** The DSL-JSON form of a {@link TypedLiteral}. */
export type TypedLiteralJSON = {'@value': string; '@type': string};

export function isTypedLiteral(value: unknown): value is TypedLiteral {
  return isLinkedInstance(value, TypedLiteral);
}

/** An object that is one literal value (a `Date` or a {@link TypedLiteral}), not a node or a structure. */
export function isLiteralObject(value: unknown): value is Date | TypedLiteral {
  return value instanceof Date || isTypedLiteral(value);
}

export function isTypedLiteralJSON(value: unknown): value is TypedLiteralJSON {
  return !!value && typeof value === 'object' && !Array.isArray(value) && '@value' in value;
}
