/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The one rule core mints the IRI of a node that belongs to another by: `{parent}.{local}`.
 *
 * A property shape is `{shape IRI}.{accessor}` (`https://example.org/shape/my-pkg/Archive.title`),
 * a property group `{shape IRI}.{group key}`, a list cell `{subject}.{accessor}.{index}`
 * (`…/Archive.title.in.0`, `https://example.org/data/a1.tags.0`) and a generated single-owner
 * shape `{property shape IRI}.singleOwner`. With a namespace bound to the package's shape
 * namespace, each of them prints as a prefixed name (`:Archive.title`).
 *
 * A local part never contains a `.` (accessors and group keys are identifiers, indexes are
 * numbers), so {@link parentIriOf} and {@link childLocalNameOf} invert it exactly.
 */
export function childIri(parent: string, local: string | number): string {
  return `${parent}.${local}`;
}

/** The parent of an IRI minted by {@link childIri}: everything before its last `.`. */
export function parentIriOf(child: string): string {
  const i = child.lastIndexOf('.');
  return i >= 0 ? child.slice(0, i) : child;
}

/** The local part of an IRI minted by {@link childIri}: everything after its last `.`. */
export function childLocalNameOf(child: string): string {
  return child.slice(child.lastIndexOf('.') + 1);
}
