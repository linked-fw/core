/** The `config` layer: the file that names an app's stores, and the variables that place its ontologies and shapes. */
import {graphTargetOptionsFromEnv} from '../../utils/graphTargets';
import {parseDatasetsConfig} from '../../utils/parseDatasetsConfig';
import {type KeptError, keptError} from './errors';

export type ConfigCaseDefinition = {id: string; title: string; note?: string; env?: Record<string, string>} & (
  | {file: unknown}
  | {targets: true}
);

export interface ConfigCaseResult {
  id: string;
  title: string;
  env: Record<string, string>;
  /** The JSON of the file; without it the case is about `env` alone. */
  file?: unknown;
  result?: unknown;
  error?: KeptError;
  note?: string;
}

export async function runConfigCase(id: string, definition: ConfigCaseDefinition): Promise<ConfigCaseResult> {
  const {title, note, env = {}} = definition;
  const given = {id, title, env, ...('file' in definition && {file: definition.file})};
  try {
    const result = 'file' in definition ? parseDatasetsConfig(definition.file, env) : graphTargetOptionsFromEnv(env);
    return {...given, result, ...(note && {note})};
  } catch (error) {
    return {...given, error: keptError(error), ...(note && {note})};
  }
}
