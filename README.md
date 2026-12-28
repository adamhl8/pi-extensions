# pi-extensions

Extensions for [Pi](https://pi.dev), the coding agent. I use all of them every day, and each one works on its own.

## Look and feel

| Package                                       | What it does                                                            | npm                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [`pi-chat-divider`](packages/pi-chat-divider) | A line between the chat and the input that fades out at both ends.      | [![npm](https://img.shields.io/npm/v/pi-chat-divider)](https://www.npmjs.com/package/pi-chat-divider)       |
| [`pi-footer`](packages/pi-footer)             | A footer that wraps onto more lines instead of hiding what doesn't fit. | [![npm](https://img.shields.io/npm/v/@adamhl8/pi-footer)](https://www.npmjs.com/package/@adamhl8/pi-footer) |
| [`pi-notify`](packages/pi-notify)             | A notification from Ghostty or Zed when Pi finishes or has a question.  | [![npm](https://img.shields.io/npm/v/@adamhl8/pi-notify)](https://www.npmjs.com/package/@adamhl8/pi-notify) |

## Workflow

| Package                                                 | What it does                                                                                                    | npm                                                                                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [`pi-guided-workflows`](packages/pi-guided-workflows)   | Guides Pi through the stages of a workflow you write in YAML.                                                   | [![npm](https://img.shields.io/npm/v/pi-guided-workflows)](https://www.npmjs.com/package/pi-guided-workflows)                     |
| [`pi-dictation-cleanup`](packages/pi-dictation-cleanup) | Cleans up what you dictate before it reaches the prompt.                                                        | [![npm](https://img.shields.io/npm/v/pi-dictation-cleanup)](https://www.npmjs.com/package/pi-dictation-cleanup)                   |
| [`pi-session-learnings`](packages/pi-session-learnings) | Suggests rules for your `AGENTS.md` and skills from what you told Pi in a session. You pick which ones to save. | [![npm](https://img.shields.io/npm/v/@adamhl8/pi-session-learnings)](https://www.npmjs.com/package/@adamhl8/pi-session-learnings) |

## Install

```sh
pi install npm:pi-chat-divider
pi install npm:@adamhl8/pi-footer
pi install npm:@adamhl8/pi-notify
pi install npm:pi-guided-workflows
pi install npm:pi-dictation-cleanup
pi install npm:@adamhl8/pi-session-learnings
```

Some of them need another extension or a certain terminal. Each package's README says what it needs.

## Development

```sh
bun install
bunx bask lint
bunx bask bundle
```

To try an extension without installing it, start Pi with its source:

```sh
pi -e ./packages/pi-notify/src/index.ts
```

If you already have the extension installed, add `-ne` so that only this copy loads. It turns off your other extensions too.

## License

[MIT](LICENSE)
