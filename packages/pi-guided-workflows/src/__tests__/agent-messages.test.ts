import { describe, expect, it, setDefaultTimeout } from "bun:test"
import path from "node:path"

import { PI_TEST_TIMEOUT_MS } from "@adamhl8/pi-shared/__tests__/prepare-pi.ts"
import bun from "bun"

import { createProject } from "#__tests__/create-project.ts"

const STAGES = ["Plan", "Build", "Review"].map((name) => ({ name, prompt: `Do the ${name}.` }))
const PROMPT_MESSAGE = 'These instructions apply to every stage of the workflow "feature":\n\nAsk me first.'
const STOP_MESSAGE = "The workflow run has stopped. The workflow's instructions above no longer apply."
const NAME_REMINDER =
  "Name the run with the `guided-workflows` tool's `name` action as soon as it's clear what the run is about, and before you go to the next stage or finish the run. Use two to four words with dashes between them that say what the work is, like \"csv-export\". If the user gives you a name, use that one."
const COMPACT_TOKENS = 10_000
const LONG_MESSAGE = "long ".repeat(COMPACT_TOKENS)

const call = (name: string, options: object) => ({ name, arguments: options })
const go = (stage: string) => call("guided-workflows", { action: "go", stage })
const echo = (text: string) => call("bash", { command: `printf ${text}` })
const typeMessage = (message: string) => call("type_message", { message })

const STAGE_LINE =
  /^Where the workflow run is now:\n- Workflow: feature\n(?:- Run.*\n)+- Current stage: (?<stage>\w+)\n/v
const SUMMARY_START = "The conversation history before this point was compacted"

const shorten = (text: string) => {
  const stage = STAGE_LINE.exec(text)?.groups?.["stage"]
  if (stage) return `[${stage}]`
  if (text === PROMPT_MESSAGE) return "[prompt]"
  if (text === STOP_MESSAGE) return "[stop]"
  if (text.startsWith(SUMMARY_START)) return "[summary]"
  return text.startsWith("long") ? "long" : text
}

const createPromptProject = async () => {
  const project = await createProject()
  await project.writeConfig(STAGES, { prompt: "Ask me first." })
  const getShortRequests: typeof project.getRequests = async (messages, options) => {
    const requests = await project.getRequests(messages, options)
    return requests.map((texts) => texts.map((text) => shorten(text)))
  }
  return { ...project, getShortRequests }
}

setDefaultTimeout(PI_TEST_TIMEOUT_MS)

describe("adding the messages", () => {
  it("should give the agent the whole message of the workflow and the stage", async () => {
    const { cwd, getRequests } = await createPromptProject()

    expect(await getRequests(["/workflow start feature one", "Hi"])).toStrictEqual([
      [
        PROMPT_MESSAGE,
        `Where the workflow run is now:\n- Workflow: feature\n- Run: one\n- Run folder: ${cwd}/.guided-workflows/one\n- Current stage: Plan\n- Next: Build\n\nInstructions for this stage:\n\nDo the Plan.`,
        "Hi",
      ],
    ])
  })

  it("should ask the agent to name the run, and add only the stage's message again once it did", async () => {
    const { cwd, getRequests } = await createPromptProject()
    const requests = await getRequests(["/workflow start feature", "Hi"], {
      replies: [[call("guided-workflows", { action: "name", name: "one" })]],
    })

    expect(requests.at(-1)).toStrictEqual([
      PROMPT_MESSAGE,
      `Where the workflow run is now:\n- Workflow: feature\n- Run: no name or folder yet\n- Current stage: Plan\n- Next: Build\n\n${NAME_REMINDER}\n\nInstructions for this stage:\n\nDo the Plan.`,
      "Hi",
      "Named the run one.",
      `Where the workflow run is now:\n- Workflow: feature\n- Run: one\n- Run folder: ${cwd}/.guided-workflows/one\n- Current stage: Plan\n- Next: Build\n\nInstructions for this stage:\n\nDo the Plan.`,
    ])
  })

  it("should say what's wrong when the config of a run without a name breaks", async () => {
    const { configPath, getRequests, writeConfig } = await createPromptProject()
    const requests = await getRequests(["/workflow start feature", "Hi", "Bye"], {
      replies: [
        async () => {
          await writeConfig([])
          return []
        },
      ],
    })

    expect(requests.at(-1)?.at(-2)).toStartWith(
      `The workflow run can't go on until the user fixes this problem. Tell the user about it: failed to validate the workflow config at '${configPath}'`,
    )
  })

  it("should show them to the user too", async () => {
    const { open } = await createPromptProject()
    await using pi = await open()

    pi.send("/workflow start feature one")
    await pi.waitFor("Ask me first.")
    await pi.waitFor("Current stage: Plan")
  })

  it("should add each one once, and only the last stage after two changes in one reply", async () => {
    const { getShortRequests } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi", "Go"], {
      replies: [[], [go("Build"), go("Review")]],
    })

    expect(requests.at(-1)).toStrictEqual([
      "[prompt]",
      "[Plan]",
      "Hi",
      "Done.",
      "Go",
      "Now at Build.",
      "Now at Review.",
      "[Review]",
    ])
  })

  it("should add the message of an earlier stage again when the agent goes back to it", async () => {
    const { getShortRequests } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi"], {
      replies: [[go("Build")], [go("Plan")]],
    })

    expect(requests.at(-1)).toStrictEqual([
      "[prompt]",
      "[Plan]",
      "Hi",
      "Now at Build.",
      "[Build]",
      "Now at Plan.",
      "[Plan]",
    ])
  })

  it("should add the new stage's message before a message that's waiting", async () => {
    const { getShortRequests } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi"], {
      replies: [[typeMessage("One more thing"), go("Build")]],
    })

    expect(requests).toStrictEqual([
      ["[prompt]", "[Plan]", "Hi"],
      ["[prompt]", "[Plan]", "Hi", "Typed it.", "Now at Build.", "[Build]", "One more thing"],
    ])
  })

  it("should replace the prompt when it changes, and say what's wrong while the config is broken", async () => {
    const { configPath, getShortRequests, writeConfig } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi", "Is it broken?", "Is it fixed?"], {
      replies: [
        async () => {
          await writeConfig([])
          return []
        },
        async () => {
          await writeConfig(STAGES, { prompt: "Go on by yourself." })
          return []
        },
      ],
    })

    expect(requests.at(-1)).toStrictEqual([
      "[prompt]",
      "[Plan]",
      "Hi",
      "Done.",
      `The workflow run can't go on until the user fixes this problem. Tell the user about it: failed to validate the workflow config at '${configPath}' -> stages[0] must be a stage, because a run starts there`,
      "Is it broken?",
      "Done.",
      'These instructions apply to every stage of the workflow "feature":\n\nGo on by yourself.',
      "[Plan]",
      "Is it fixed?",
    ])
  })

  it("should add the new text of a prompt's file when only the file changes", async () => {
    const { configPath, getShortRequests, writeConfig } = await createPromptProject()
    const promptFile = bun.file(path.join(path.dirname(configPath), "every-stage.md"))
    await writeConfig(STAGES, { prompt: "every-stage.md" })
    await promptFile.write("Ask me first.")
    const requests = await getShortRequests(["/workflow start feature one", "Hi", "Bye"], {
      replies: [
        async () => {
          await promptFile.write("Go on by yourself.")
          return []
        },
      ],
    })

    expect(requests.at(-1)).toStrictEqual([
      "[prompt]",
      "[Plan]",
      "Hi",
      "Done.",
      'These instructions apply to every stage of the workflow "feature":\n\nGo on by yourself.',
      "Bye",
    ])
  })

  it("should say what's wrong when the progress is broken", async () => {
    const { getRequests, writeProgress } = await createPromptProject()
    const requests = await getRequests(["/workflow start feature one", "Hi", "Bye"], {
      replies: [
        async () => {
          await writeProgress("one", [{ name: "Plan" }])
          return []
        },
      ],
    })

    expect(requests.at(-1)?.at(-2)).toStartWith(
      "The workflow run can't go on until the user fixes this problem. Tell the user about it: failed to load the run 'one' -> failed to validate the progress at ",
    )
  })

  it("should add nothing to a session that was never on a run", async () => {
    const { getRequests } = await createPromptProject()

    expect(await getRequests(["Hi", "/add-note", "/workflow stop", "/workflow resume", "Bye"])).toStrictEqual([
      ["Hi"],
      ["Hi", "Done.", "A note.", "Bye"],
    ])
  })
})

describe("stopping", () => {
  it("should say so once, and add both messages again when the run is resumed", async () => {
    const { getShortRequests } = await createPromptProject()
    const requests = await getShortRequests([
      "/workflow start feature one",
      "/workflow stop",
      "/workflow stop",
      "Hi",
      "/workflow resume",
      "Bye",
    ])

    expect(requests.at(-1)).toStrictEqual(["[prompt]", "[Plan]", "[stop]", "Hi", "Done.", "[prompt]", "[Plan]", "Bye"])
  })

  it.each([
    [
      "the agent finishes the run",
      call("guided-workflows", { action: "finish", folder: "keep" }),
      ["Finished the run one and kept its folder."],
    ],
    ["the user stops it during a reply", typeMessage("/workflow stop"), ["Typed it."]],
  ])("should say so before the next request when %s", async (_case, toolCall, results) => {
    const { getShortRequests } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi"], { replies: [[toolCall]] })

    expect(requests.at(-1)).toStrictEqual(["[prompt]", "[Plan]", "Hi", ...results, "[stop]"])
  })

  it("should say so when another session finishes the run", async () => {
    const { getShortRequests, writeProgress } = await createPromptProject()
    const requests = await getShortRequests(["/workflow start feature one", "Hi", "Bye"], {
      replies: [
        async () => {
          await writeProgress("one", [{ name: "Plan", done: true, current: false }])
          return []
        },
      ],
    })

    expect(requests.at(-1)).toStrictEqual(["[prompt]", "[Plan]", "Hi", "Done.", "[stop]", "Bye"])
  })

  it("should add only the stage's message when the user switches to another run of the same workflow", async () => {
    const { cwd, getRequests } = await createPromptProject()
    const requests = await getRequests(["/workflow start feature one", "/workflow start feature two", "Hi"])
    const stageMessages = ["one", "two"].map(
      (name) =>
        `Where the workflow run is now:\n- Workflow: feature\n- Run: ${name}\n- Run folder: ${cwd}/.guided-workflows/${name}\n- Current stage: Plan\n- Next: Build\n\nInstructions for this stage:\n\nDo the Plan.`,
    )

    expect(requests.at(-1)).toStrictEqual([PROMPT_MESSAGE, ...stageMessages, "Hi"])
  })

  it("should add both messages of the other workflow when the user switches to a run of that one", async () => {
    const { cwd, getShortRequests, writeConfig } = await createPromptProject()
    await writeConfig([{ name: "Read", prompt: "Read about it." }], { workflow: "research", prompt: "Take notes." })
    const requests = await getShortRequests(["/workflow start feature one", "/workflow start research two", "Hi"])

    expect(requests.at(-1)).toStrictEqual([
      "[prompt]",
      "[Plan]",
      'These instructions apply to every stage of the workflow "research":\n\nTake notes.',
      `Where the workflow run is now:\n- Workflow: research\n- Run: two\n- Run folder: ${cwd}/.guided-workflows/two\n- Current stage: Read\n- Next: the end of the run\n\nInstructions for this stage:\n\nRead about it.`,
      "Hi",
    ])
  })
})

describe("compacting", () => {
  it("should add both messages again when it happens between replies", async () => {
    const { compactAt, getShortRequests } = await createPromptProject()
    await compactAt(COMPACT_TOKENS)
    const requests = await getShortRequests(["/workflow start feature one", LONG_MESSAGE, "Hi", "Bye"])

    expect(requests.slice(-2)).toStrictEqual([
      ["[summary]", "Done.", "[prompt]", "[Plan]", "Hi"],
      ["[summary]", "Done.", "[prompt]", "[Plan]", "Hi", "Done.", "Bye"],
    ])
  })

  it("should add them to the next request when it happens in the middle of a reply, and keep them", async () => {
    const { compactAt, getShortRequests } = await createPromptProject()
    await compactAt(COMPACT_TOKENS)
    const requests = await getShortRequests(["/workflow start feature one", LONG_MESSAGE, "Bye"], {
      replies: [[echo("first")], [echo("second")]],
    })

    expect(requests).toStrictEqual([
      ["[prompt]", "[Plan]", "long"],
      ["[summary]", "first", "[prompt]", "[Plan]"],
      ["[summary]", "first", "second", "[prompt]", "[Plan]"],
      ["[summary]", "first", "second", "[prompt]", "[Plan]", "Done.", "Bye"],
    ])
  })

  it("should say that the run has stopped even when the user compacts right after", async () => {
    const { compactAt, getShortRequests } = await createPromptProject()
    await compactAt(COMPACT_TOKENS)
    const requests = await getShortRequests([
      "/workflow start feature one",
      "Hi",
      "/workflow stop",
      "/compact-now",
      "Bye",
    ])

    expect(requests.at(-1)).toStrictEqual(["[summary]", "[stop]", "Bye"])
  })

  it("should say once that the run has stopped when the user compacts right before", async () => {
    const { compactAt, getShortRequests } = await createPromptProject()
    await compactAt(COMPACT_TOKENS)
    const requests = await getShortRequests([
      "/workflow start feature one",
      "Hi",
      "/compact-now",
      "/workflow stop",
      "Bye",
      "Bye again",
    ])

    expect(requests.at(-1)).toStrictEqual(["[summary]", "Done.", "[stop]", "Bye", "Done.", "Bye again"])
  })
})
