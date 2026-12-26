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

/**
 * Refuses an argument to a write that reaches every instance, whatever it is: a list of nodes that
 * was ignored would write to all of them, where on a read the same list names who is asked for.
 */
export function assertNoArgument(method: string, given: readonly unknown[], instead: string): void {
  if (given.length) {
    throw new Error(`${method}() takes no argument: it reaches every instance. ${instead}`);
  }
}
export const UPDATE_SOME =
  'To update some, use .for(id) for each, or .where((p) => p.equals({id: a}).or(p.equals({id: b}))).';
export const DELETE_SOME = 'To delete some, use .delete(ids).';
