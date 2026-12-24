/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import type {IRProjectionItem} from '../queries/IntermediateRepresentation.js';
import {propertyLabelOf} from '../shapes/nodeShapeData.js';
import {listCellVars, sanitizeVarName} from './sparqlUtils.js';

/**
 * The SPARQL variables of one query, by the node and property each is read of. One read has one name
 * wherever the query reads it, and two reads never share one, also when their nodes or labels are the
 * same once the characters a variable cannot hold are replaced. The first to ask gets the plain name.
 */
export class VariableNames {
  private readonly names = new Map<string, string>();

  constructor(private readonly taken = new Set<string>()) {}

  /** Names for a part of the query whose reads are its own: free in the query, and not those of the same read outside. */
  apart(): VariableNames {
    return new VariableNames(this.taken);
  }

  take(name: string): void {
    this.taken.add(name);
  }

  of(alias: string, property: string): string {
    const key = `${alias}::${property}`;
    let name = this.names.get(key);
    if (name === undefined) {
      const plain = sanitizeVarName(`${alias}_${propertyLabelOf(property)}`);
      name = plain;
      // With the names of its cells, should it be the head of a list.
      const all = (head: string) => [head, ...Object.values(listCellVars(head))];
      for (let n = 2; all(name).some((one) => this.taken.has(one)); n++) name = `${plain}_${n}`;
      for (const one of all(name)) this.taken.add(one);
      this.names.set(key, name);
    }
    return name;
  }
}

/**
 * Names the fields of a select first, in order, so that the result mapper finds each value by the same name.
 * A computed field has its alias for a name, which no property may take.
 */
export function projectedNames(projection: readonly IRProjectionItem[], names = new VariableNames()): VariableNames {
  for (const {alias, expression} of projection) {
    if (expression.kind !== 'property_expr' && expression.kind !== 'alias_expr') names.take(sanitizeVarName(alias));
  }
  for (const {expression} of projection) {
    if (expression.kind === 'property_expr') names.of(expression.sourceAlias, expression.property);
  }
  return names;
}
