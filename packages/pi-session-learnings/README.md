# @adamhl8/pi-session-learnings

Looks back over a [Pi](https://pi.dev) session for the preferences behind what you asked for, and suggests rules for your `AGENTS.md` files and skills. That way, you don't have to explain the same thing again in the next session.

**Nothing gets saved until you pick it.** The suggestions open in a checklist, and Pi writes only the ones you choose.

```sh
pi install npm:pi-subagents
pi install npm:@adamhl8/pi-session-learnings
```

It needs [`pi-subagents`](https://www.npmjs.com/package/pi-subagents) with its `delegate` agent turned on.

## Usage

Run `/learn` whenever you like. It also runs by itself once the context has grown by 200,000 tokens since the last time.

1. A subagent reads the conversation, your global `AGENTS.md`, your skills, and the project's `AGENTS.md`.
2. You get a checklist of its suggestions, grouped by the file they would change.
3. Pi writes the ones you picked.

A suggestion can also reword, merge, or remove a rule you already have, which keeps those files short.

The subagent uses the same model as your session, so each `/learn` costs tokens.

## License

[MIT](LICENSE)
