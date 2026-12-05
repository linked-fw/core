/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The `sh:flags` of a pattern's flags: the ones SHACL (XPath `fn:matches`) and JavaScript share,
 * `s`, `m` and `i`, in that order. Any other flag is dropped: `g`, `y` and `d` do not change
 * whether a value matches, `u` and `v` have no SHACL equivalent, and SHACL's `x` and `q` none in
 * JavaScript; a SHACL engine refuses a flag it does not know.
 *
 * @internal Used by core's shape decorators and readers only — not part of the public API.
 */
export function shaclPatternFlags(flags: string | undefined): string {
  return ['s', 'm', 'i'].filter((flag) => flags?.includes(flag)).join('');
}
