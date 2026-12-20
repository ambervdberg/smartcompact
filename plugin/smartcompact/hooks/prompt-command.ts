import type { CommandSpec } from 'claude-code';
import { envPromptFile, overridePromptPath, shippedPromptPath } from './continue-prompt-file.ts';
import type { Engine } from './engine.ts';

/** The engine runs a registered command by its bare name, so the plugin name goes into the name itself. */
export const PROMPT_COMMAND: CommandSpec = {
  name: 'smartcompact-prompt',
  description: 'Shows your continue prompt file and copies the default to your own file when needed.',
};

/** Shows the env file or copies the shipped prompt when no override exists. Returns what the command prints. */
export async function createOverrideIfMissing(engine: Engine): Promise<string> {
  const envFile = await envPromptFile(engine);

  if (envFile?.exists) {
    return `Your continue prompt comes from ${envFile.path}, set by SMARTCOMPACT_CONTINUE_PROMPT.`;
  }

  const missingNote = envFile ? ` SMARTCOMPACT_CONTINUE_PROMPT names ${envFile.path}, which is missing.` : '';
  const override = await overridePromptPath(engine);

  // An empty override turns the prompt off on purpose, so a file that exists always stays as it is.
  if (await engine.fs.exists(override)) {
    return `Your continue prompt is ${override}${missingNote}`;
  }

  await engine.fs.write(override, await engine.fs.read(shippedPromptPath(engine)));

  return `Created ${override} from the default. Edit it to change the continue prompt. An empty file turns it off.${missingNote}`;
}
