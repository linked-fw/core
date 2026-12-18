/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {createNameSpace} from '../utils/NameSpace.js';

/**
 * The DASH Data Shapes vocabulary (`http://datashapes.org/dash#`): the terms of it core reads and
 * writes. Only the ones core uses are listed.
 */
const base = 'http://datashapes.org/dash#';
export const _ontologyResource: NodeReferenceValue = {id: base};

export const ns = createNameSpace(base);

/**
 * `dash:singleLine` — on a property shape of text values: `false` says a value may span several
 * lines (a form edits it in a text area), `true` that it is one line.
 */
const singleLine = ns('singleLine');

export const dash = {
  singleLine,
};
