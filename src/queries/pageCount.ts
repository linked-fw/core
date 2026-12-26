/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * A select's `limit` or `offset`: an integer, 0 or more; `undefined` takes an earlier one back.
 * Anything else would reach the store as a syntax error, or as another page than the one asked for.
 */
export function checkPageCount(name: 'limit' | 'offset', value: number | undefined): number | undefined {
  if (value !== undefined && !(Number.isSafeInteger(value) && value >= 0)) {
    throw new Error(`${name} must be an integer of 0 or more; got ${JSON.stringify(value) ?? String(value)}.`);
  }
  return value;
}
