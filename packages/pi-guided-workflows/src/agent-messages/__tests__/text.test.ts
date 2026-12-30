import { describe, expect, it } from "bun:test"

import type { SlashCommandInfo } from "@earendil-works/pi-coding-agent"

import { CONFIG, unwrap } from "#__tests__/utils.ts"
import { findStageDetails } from "#agent-messages/stage-details.ts"
import { formatStageMessage } from "#agent-messages/text.ts"
import { addItems } from "#runs/changes/items.ts"
import { addStage, goToStage, removeStage } from "#runs/changes/stages.ts"
import { startProgress } from "#runs/new-stages.ts"
import { findCurrentStage } from "#runs/places.ts"
import type { Progress } from "#runs/progress.ts"
import type { WorkflowConfig } from "#workflows/config.ts"

const NEW = startProgress(CONFIG)
const ITEMS = [{ title: "Output", items: [{ title: "Return" }, { title: "Print" }] }, { title: "Errors" }]
const WITH_ITEMS = unwrap(addItems(NEW, { items: ITEMS }, CONFIG))

const buildCommand = (source: "skill" | "prompt", name: string, filePath: string): SlashCommandInfo => ({
  name,
  source,
  sourceInfo: { path: filePath, source: "local", scope: "user", origin: "top-level" },
})
const COMMANDS = [
  buildCommand("skill", "skill:brainstorming", "/skills/brainstorming/SKILL.md"),
  buildCommand("prompt", "cleanup-comments", "/prompts/cleanup-comments.md"),
]

interface Resources {
  config?: WorkflowConfig
  commands?: SlashCommandInfo[]
}

const formatMessageAt = (progress: Progress, stage: string, resources: Resources = {}) => {
  const { config = CONFIG, commands = COMMANDS } = resources
  const changedProgress = unwrap(goToStage(progress, { stage }))
  const currentStage = findCurrentStage(changedProgress)
  if (!currentStage) throw new Error("the run is finished")
  const run = {
    name: "one",
    workflow: "feature",
    dir: "/project/.guided-workflows/one",
    progress: changedProgress,
    currentStage,
  }
  return `\n${formatStageMessage(findStageDetails(run, config, commands))}\n`
}

const getNextLine = (progress: Progress, stage: string) =>
  formatMessageAt(progress, stage)
    .split("\n")
    .find((line) => line.startsWith("- Next: "))

describe("formatStageMessage", () => {
  it("should say where the run is, what to do, and what to follow", () => {
    expect(formatMessageAt(NEW, "Plan")).toBe(`
Where the workflow run is now:
- Workflow: feature
- Run: one
- Run folder: /project/.guided-workflows/one
- Current stage: Plan
- Next: the first piece, which you haven't added yet

Instructions for this stage:

Write the plan.

Read and follow:
- /skills/brainstorming/SKILL.md
`)
  })

  it("should name the items the stage is in, and leave out what the stage doesn't have", () => {
    expect(formatMessageAt(WITH_ITEMS, "1b Rundown")).toBe(`
Where the workflow run is now:
- Workflow: feature
- Run: one
- Run folder: /project/.guided-workflows/one
- Current stage: 1b Rundown
- Item: Output > Print
- Next: 1b Build

Instructions for this stage:

Write the rundown.
`)
  })

  it("should give the arguments of what the stage uses, and say that the stage is optional", () => {
    expect(formatMessageAt(WITH_ITEMS, "1b Comments")).toBe(`
Where the workflow run is now:
- Workflow: feature
- Run: one
- Run folder: /project/.guided-workflows/one
- Current stage: 1b Comments (optional)
- Item: Output > Print
- Next: 1 Commit

Ask the user which optional stages to do, unless they already said.

Instructions for this stage:

Read and follow:
- /prompts/cleanup-comments.md
  - Arguments: everything since the last commit
`)
  })

  it.each([
    ["the first stage of the items", "Plan", "- Next: 1a Rundown"],
    ["a stage in the same item", "1a Rundown", "- Next: 1a Build"],
    ["a stage in the next item", "1a Build", "- Next: 1a Comments (optional), 1b Rundown"],
    ["an item that has no items yet", "1 Commit", "- Next: the first sub-piece in item 2, which you haven't added yet"],
    ["a stage after the items", "2 Commit", "- Next: Final review"],
    ["only an optional stage", "Final review", "- Next: PR (optional), the end of the run"],
  ])("should say that %s is next", (_case, stage, expected) => {
    expect(getNextLine(WITH_ITEMS, stage)).toBe(expected)
  })

  it("should say so when nothing is next", () => {
    const progress = unwrap(removeStage(WITH_ITEMS, "PR"))

    expect(getNextLine(progress, "Final review")).toBe("- Next: the end of the run")
  })

  it("should list every optional stage before the next one that isn't, and tell the agent to ask", () => {
    const stages = ["Review", "Conventions"].map((name) => ({ name, prompt: "Do it.", use: [], optional: true }))
    const plan = { name: "Plan", prompt: "Plan it.", use: [], optional: false }
    const config: WorkflowConfig = { stages: [plan, ...stages, { forEach: "piece", stages: [plan] }] }

    expect(formatMessageAt(startProgress(config), "Plan", { config })).toBe(`
Where the workflow run is now:
- Workflow: feature
- Run: one
- Run folder: /project/.guided-workflows/one
- Current stage: Plan
- Next: Review (optional), Conventions (optional), the first piece, which you haven't added yet

Ask the user which optional stages to do, unless they already said.

Instructions for this stage:

Plan it.
`)
  })

  it("should use the prompt of a one-off as text, even when it ends like a path", () => {
    const newStage = { stage: "Migrate", prompt: "Follow docs/migrate.md", after: "Plan" }
    const progress = unwrap(addStage(NEW, newStage, CONFIG))

    expect(formatMessageAt(progress, "Migrate")).toContain("\n\nFollow docs/migrate.md\n")
  })

  it("should say so when the config doesn't have the stage anymore", () => {
    const message = formatMessageAt(NEW, "Plan", { config: { stages: [] } })

    expect(message).toContain(
      "\n\nThe workflow's file doesn't have this stage anymore, so there are no instructions for it. Ask the user what to do.\n",
    )
  })

  it("should say so when Pi doesn't have what the stage uses", () => {
    const message = formatMessageAt(NEW, "Plan", { commands: [] })

    expect(message).toContain(
      '\n\nRead and follow:\n- "brainstorming", but Pi has no skill or prompt template with that name. Tell the user.\n',
    )
  })
})
