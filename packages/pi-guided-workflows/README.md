# pi-guided-workflows

Guides [Pi](https://pi.dev) through the stages of a workflow that you write in YAML, like planning, building, and reviewing a feature. Pi gets the instructions for one stage at a time, and you see where it is above the input.

It guides Pi but never forces it. When to ask you, commit, or skip a stage is up to the instructions you write.

```sh
pi install npm:pi-guided-workflows
```

## Write a workflow

Put each workflow in its own file in `~/.pi/agent/guided-workflows`. The file's name has to be one word, with only letters, numbers, dashes, and underscores. This one would be `feature.yaml`:

```yaml
prompt: Ask me before you go to the next stage.

stages:
  - name: Plan
    prompt: Write a plan and split it into pieces.

  - forEach: piece
    stages:
      - name: Build
        use: [tdd]
        prompt: Build only this piece.

      - name: Review
        optional: true
        use: ["/review the changes in this piece"]

  - name: Final review
    prompt: feature/final-review.md
```

- **`prompt`** is what Pi should do in a stage. The one at the top applies to every stage. A prompt that's a single line ending in `.md` is the path of a file, starting from the workflow's folder. To keep a line like that as text, end it with a period. YAML also joins the lines of a `>` block into one, but not those of a `|` block.
- **`use`** lists skills and prompt templates for the stage. A prompt template starts with a slash. Anything after the name is passed along. A stage needs a `prompt`, a `use`, or both.
- **`forEach`** repeats its stages for each item, like each piece of a feature. Its value is what you call one of them, like `piece`. Pi adds the items once it knows them, and each one gets a title and its own copy of the stages. A loop can hold another loop, but only one loop can sit next to other stages in a list. A workflow can't start with a loop.
- **`optional`** makes Pi ask you whether to do a stage or skip it. If there's one you rarely want, you can tell Pi in the workflow's `prompt` not to ask about it.

## Use it

| Command                             | What it does                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| `/workflow start [workflow] [name]` | Starts a run. Without a name, Pi names it once it knows what you're working on. |
| `/workflow resume [name]`           | Picks up a run you didn't finish, also from a new session.                      |
| `/workflow stop`                    | Takes this session off the run. You can resume it later if it has a name.       |

Pi moves through the stages with a `guided-workflows` tool, which it only has during a run. It asks you before it goes to the next stage, unless your workflow says otherwise. You can ask it to go back, skip ahead, or add and remove stages and items.

Each run is saved in `.guided-workflows/<name>` in the project. That folder is ignored by git, unless you change the `.gitignore` inside it.

## License

[MIT](LICENSE)
