/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The error for an update or delete that names both its nodes (or all of them) and a filter.
 * Neither DSL-JSON nor the mutation IR has a form for the two together, and keeping one of them
 * would write to more nodes than the code says.
 */
export function targetWithFilterError(op: 'update' | 'delete', method: string, earlier: string): Error {
  return new Error(
    `${method} cannot follow ${earlier} on this ${op}: a target and a filter do not combine on a write. ` +
      'To change a node only if a condition holds, name it in the condition: ' +
      '`.where((p) => p.equals({id}).and(…))`.',
  );
}
