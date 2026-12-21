# smartcompact

A Claude Code mod that compacts the conversation at the right moment with a summary focused on the current task, and then picks the work back up. The [repo README](../../README.md) covers install and requirements.

## What it does

After each turn of the main conversation:

1. When the answer ends with the compact tag, the session asked for a compaction itself. See [When the session asks](#when-the-session-asks).
2. Below the [token floor](#token-floor) it does nothing.
3. While subagents run, it waits.
4. Else a small judge model decides whether this is a good moment to compact. A good moment is a finished piece of work, for example when Claude offers to push or to start the next task. The turn never waits for the judge.
5. On a yes it waits until the prompt box is empty and no dialog is open, then compacts with the instructions `Keep the current goal, the next step and open decisions.`
6. After its own compaction it sends the [continue prompt](#continue-prompt), so Claude goes on with the work.

A waiting compaction is dropped when a new turn starts, on `/clear`, on any other compaction (yours or Claude Code's auto-compact), or when a dialog or busy session holds it up for two minutes. Text in the prompt box holds it until you clear the box. The next finished turn is judged again.

During a busy turn above the floor, the plugin also adds a hidden [nudge](#the-nudge), so the session picks a moment itself.

## Token floor

The floor (`minTokens`, 60k by default) counts only the tokens added since the session started, since a `/clear` or since the last compaction. So a new session does not count its startup context, and one compaction cannot follow right after another. A resumed session keeps its count.

## When the session asks

The plugin adds a short rule to the context. When a piece of work is done and the next piece of the same task can start right away without the details so far, Claude ends its answer with `<smartcompact>the prompt for the next piece</smartcompact>` and stops. Claude leaves the tag out when it waits for other sessions or agents, when all work is done, or when it waits for you on a question that needs the current context.

Only a tag at the very end of a main answer counts. Then:

- Below the floor, nothing is compacted and the continue prompt is sent at once.
- Above the floor, the compaction waits as after a judge yes, with the instructions `Keep the current goal, open decisions and what this next step needs: <text>`. When Claude Code skips the compaction, the continue prompt is still sent.
- While subagents run, the tag must name each running agent id. Else the request is ignored and a hidden note asks Claude to tag again with each id, or to wait until they finish.
- A tag right after a continue prompt that followed no compaction is ignored, so a session cannot loop.

The text in the tag fills `{next}` in the continue prompt.

### The nudge

Once the conversation has grown past the floor, a tool result of the main conversation can be followed by a hidden note:

> smartcompact: this conversation grew 64k tokens since smartcompact started counting. Plan a compaction at the next good moment. Start no new subagents. Then end your answer with <smartcompact>the prompt to start the next piece with</smartcompact>. Leave the tag out while a question about the work is open, one whose answer needs the current context, while a design, spec or plan is still being worked out with the user, and when the user must confirm an action that is hard to undo, such as a push, a delete or a publish.

While subagents run, the note lists their ids and says the tag must name each of them. The next note follows each time the conversation grows another half floor, at least 10k.

## Status line

A line under the prompt box shows what the plugin is doing, for example `⚠ smartcompact: judge in 48k`. A custom `statusLine` script does not show it.

![The status line during one compaction: judge in 15k, nudged, compacting, continued](../../docs/images/status-steps.png)

| Status | Meaning |
| --- | --- |
| `judge in 48k` | Below the floor. The judge is asked once the conversation has grown 48k more tokens. |
| `judge after next turn` | The floor is reached. The judge is asked when the next turn ends. |
| `waiting for subagents` | Subagents still run, so the judge was not asked. |
| `nudged 14:02` | The session was asked to compact at the next good moment. |
| `judging...` | The judge model is asked. |
| `keep going 14:02` | The judge said this is no good moment. |
| `will compact 14:02` | The judge said yes or the session asked. The compaction follows when the session is free. |
| `yes cancelled 14:02` | The judge said yes, but a new turn or subagent started meanwhile. |
| `request ignored 14:02` | The session asked, but the tag missed a running agent id or would loop. The log says why. |
| `waiting for empty prompt` | A compaction waits until you clear the prompt box. |
| `waiting for idle` | A compaction waits for a dialog to close or for the session to be free. |
| `compacting...`, `compacted 14:03` | The compaction runs or has finished. |
| `compact skipped 14:03` | Claude Code skipped the compaction, for example because a hook blocked it. |
| `continued 14:03` | The continue prompt was sent. |
| `dropped 14:03` | A waiting compaction or continue prompt was dropped, see [What it does](#what-it-does). |
| `error 14:02` | A judge call or a compaction failed. The log says why. |

## Options

Set them with `/plugin configure smartcompact@smartcompact` in a session, or in `settings.json`:

```json
{ "pluginConfigs": { "smartcompact@smartcompact": { "options": { "minTokens": 80000 } } } }
```

A plugin loaded with `--plugin-dir` uses the key `smartcompact` instead of `smartcompact@smartcompact`.

| Option | Default | What it does |
| --- | --- | --- |
| `minTokens` | `60000` | The [token floor](#token-floor). |
| `claudeModel` | `haiku` | Model alias or id for the judge. It runs through Claude Code's own model call and needs no setup. |

## Continue prompt

The plugin sends a continue prompt after its own compaction and after a tag below the floor. It reads the text each time, so an edit works at once, from the first of these that exists:

1. The file named by the `SMARTCOMPACT_CONTINUE_PROMPT` environment variable.
2. `~/.claude/smartcompact/continue-prompt.md`, your own copy.
3. `continue-prompt.md` in the plugin folder, the shipped default.

An empty file turns the continue prompt off. Run `/smartcompact-prompt` to copy the default to your own copy in step 2. It leaves a file that exists as it is. When `SMARTCOMPACT_CONTINUE_PROMPT` is set, it names that file instead, and says so when the file is missing.

The shipped prompt asks Claude to ask an open question again. To let Claude decide and go on without you, add a line like this to your own file. A yes or no on an action that is hard to undo stays a normal stop for you to answer.

```
- If you were waiting on a choice from me, make the best decision and go on.
```

The first line `Context was compacted automatically.` is left out when nothing was compacted. These placeholders are filled each time:

| Placeholder | Replaced with |
| --- | --- |
| `{next}` | The text in the session's tag. After a judge yes: `Continue where you left off. If the next step is clear, do it.` Keep it in your own file, else the session's prompt for the next piece is lost. |
| `{choicesFile}` | The absolute path of the choices file. |
| `{choicesHeading}` | One line `## <ISO time> \| <cwd> \| <session id>`. |

### Choices file

Your own continue prompt can ask Claude to write down the choices it made for you. The file is `~/.claude/smartcompact/choices.md`, or next to the log when `SMARTCOMPACT_LOG` is set. For example:

```
Append your choices to {choicesFile}. Create the file if it is missing and never overwrite earlier text. Start with this line:
{choicesHeading}
Then write one bullet per choice you made for me, with what you chose and why.
```

## What it reads, sends and writes

The mod sends nothing to the author or to any server of its own. The only call that leaves the session is the judge, through Claude Code's own model call (`claudeModel`), on your own login. The mod reads no credentials. After a turn above the floor, the judge gets:

- up to 2000 characters of your last prompt, head and tail kept when it is longer
- the last 4000 characters of the last answer
- a one-line summary of the last 40 tool calls since that prompt, 150 characters each

In the session it adds the `smartcompact` rule to the context, may add the hidden nudge and subagent notes, runs `/compact` and sends the continue prompt. It changes no stored message.

It writes, under `~/.claude/smartcompact/`:

- `logs/<session id>.jsonl`, see [Log](#log).
- `continue-prompt.md`, only when you run `/smartcompact-prompt`.

It also saves its token count per session in Claude Code's plugin store, and deletes entries older than 30 days. It edits no settings, instructions or hooks. To tell whether subagents still run, it reads their `agent-*.meta.json` files and the modification time of their transcripts, never the transcript content.

## Log

Each decision is one JSON line in `~/.claude/smartcompact/logs/<session id>.jsonl`, capped at 300 KB and trimmed to the newest 150 KB. `SMARTCOMPACT_LOG` overrides the path, and then all sessions share that file. Old session files stay, because the plugin cannot delete files. A line holds the event, the time, the session id, the working folder and details such as token counts. It keeps no text from the conversation and no text the judge wrote. An error line keeps up to 200 characters of the error message.
