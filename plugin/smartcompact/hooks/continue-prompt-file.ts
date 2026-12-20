import type { Engine } from './engine.ts';
import { logEvent } from './event-log.ts';
import { smartcompactFolder } from './log-paths.ts';

const PROMPT_FILE_NAME = 'continue-prompt.md';

/** The default continue prompt in the plugin folder. */
export function shippedPromptPath(engine: Engine): string {
  return `${engine.pluginRoot()}/${PROMPT_FILE_NAME}`;
}

/** The user's own continue prompt. It stays in the home folder, also when SMARTCOMPACT_LOG moves the log. */
export async function overridePromptPath(engine: Engine): Promise<string> {
  return `${await smartcompactFolder(engine)}/${PROMPT_FILE_NAME}`;
}

/** The file named by SMARTCOMPACT_CONTINUE_PROMPT and whether it exists. Undefined when the variable is unset or empty. */
export async function envPromptFile(engine: Engine): Promise<{ path: string; exists: boolean } | undefined> {
  const path = await engine.env.continuePromptFile();

  return path ? { path, exists: await engine.fs.exists(path) } : undefined;
}

/**
 * Reads the env file when set and present, else the user's override, else the shipped default.
 * A missing env file logs one event per read before falling back.
 * Undefined when the text is empty, which turns the continue prompt off.
 */
export async function readContinuePrompt(engine: Engine): Promise<string | undefined> {
  const envFile = await envPromptFile(engine);
  let path = envFile?.exists ? envFile.path : undefined;

  if (envFile && !envFile.exists) {
    logEvent(engine, 'continue-prompt-env-missing', { path: envFile.path });
  }

  if (!path) {
    const override = await overridePromptPath(engine);
    path = (await engine.fs.exists(override)) ? override : shippedPromptPath(engine);
  }

  // An editor on Windows may save CRLF. The prompt goes out with plain newlines.
  const text = (await engine.fs.read(path)).replaceAll('\r\n', '\n').trim();

  return text === '' ? undefined : text;
}
