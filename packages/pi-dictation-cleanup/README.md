# pi-dictation-cleanup

Cleans up what you dictate in [Pi](https://pi.dev) before it reaches the prompt. It removes filler words and false starts, fixes punctuation, and spells the names in your project the way they're written.

```sh
pi install npm:pi-dictation-cleanup
```

## What it needs

- [Pi Voice](https://www.npmjs.com/package/@earendil-works/pi-voice), or another extension that pastes what you dictate into the prompt.
- Anthropic set up in Pi, because Claude Haiku 5.5 does the cleanup. You can't pick another model yet.

If the cleanup fails or takes longer than 15 seconds, you get the dictation as you said it, with a warning.

## What it sends

Each dictation goes to Anthropic, along with names to help with the spelling:

- The names of up to 1,000 files in the project's git repo
- Anything short in `backticks` in Pi's instructions, like your `AGENTS.md`, and in the recent conversation

If it keeps getting a name wrong, put that name in backticks in the project's `AGENTS.md`.

## Limitations

It treats any text that an extension pastes into the prompt as dictation, because Pi doesn't say where the text came from. Text you paste yourself is left alone.

## License

[MIT](LICENSE)
