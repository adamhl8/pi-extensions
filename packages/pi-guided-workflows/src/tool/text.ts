import type { Progress } from "#runs/progress.ts"
import type { WorkflowCall } from "#tool/call.ts"
import { formatStageList } from "#tool/stage-list.ts"
import { joinLines, joinParagraphs } from "#utils.ts"

const ACTIONS: Record<WorkflowCall["action"], string> = {
  name: "give the workflow run a `name`, which creates the run's folder. You can keep files that belong to the run in that folder, like a plan. Don't edit `progress.json` in it, because this tool updates that file. Until the run has a name, only `name` and `list` work. The name can't be changed later.",
  go: "make `stage` the current stage. You can go to any stage, earlier or later. Going to a later stage marks the stage you leave as done. If the user decided to skip that stage, set `skipped`, so it isn't marked as done. To skip optional stages, go straight to the stage after them.",
  "add-items":
    "add `items`, each with its own copy of the group's stages. Use `in` with an item's number to put the new items inside that item, after any items it already has. Use `before` or `after` with an item's number to put the new items next to that item. Use only one of these. Without any of them, the new items go after the last top-level item.",
  rename:
    "change the `title` of an `item`. To split an item, rename it for its first part, then add the other parts as new items after it.",
  "add-stage":
    "add a `stage`. For a new stage, set `prompt` to the stage's instructions. To bring back a removed stage that came from the workflow, leave out `prompt`, because the workflow already has that stage's instructions. Use `in` with an item's number to put the stage at the end of that item. Use `before` or `after` with another stage, like \"Plan\" or \"1 Test\", to put the stage next to it. Use only one of these. Without any of them, the stage goes at the end of the run. When the stage goes in an item, leave the item's number out of the stage's name, because the number is added for you.",
  remove: "remove a `stage`, or an `item` with all its stages.",
  list: "show every stage and item. You also get this list after you change stages or items. It shows which stages are done, current, or skipped, and which ones are optional. Stages that aren't marked as done, current, or skipped are still to come.",
  finish:
    "end the whole run, even if there are stages left. A finished run can't be resumed. Don't use `finish` to pause. The run is saved, so the user can stop with `/workflow stop` and continue later with `/workflow resume`. The current stage is marked as done. If the user decided to skip that stage, set `skipped`, so it isn't marked as done. Set `folder` to \"keep\" or \"delete\" to choose what happens to the run's folder. Deleting is permanent. Ask the user whether to keep or delete the folder, and wait for their answer before you call `finish`.",
}

const ACTION_LIST = Object.entries(ACTIONS)
  .map(([action, description]) => `- ${action}: ${description}`)
  .join("\n")

export const TOOL_DESCRIPTION = `
The user started a run of a workflow. A workflow is a list of stages that you and the user go through together, in order. Each stage has its own instructions, which you get when you go to that stage. This lets the user decide how each stage is done and see how far along the work is. Do only the current stage, then use \`go\` to move to the next stage. Ask the user before you move on, unless the workflow's instructions say otherwise. Stages can be optional. If there are optional stages, ask the user which ones to do before you get to them, unless they already said.

A workflow can also have a group of stages that repeats for each item. You add the items with \`add-items\` once you know what they are. Each item has a title and its own copy of the group's stages. For example, this workflow repeats the stages Build and Test for each API endpoint, and two endpoints were added as items:

Plan (done)
1 Create a user: Build (done), Test (current)
2 Delete a user: Build, Test
Release

You only give an item's title. Its number is added for you, based on its position. To refer to an item, use its number, like "1" for "Create a user". To refer to a stage in an item, put the item's number before the stage's name, like "1 Test". Items can also contain items: the ones in item 1 are 1a and 1b, and the ones in item 1a are 1a1 and 1a2.

The tool's actions:
${ACTION_LIST}

Adding or removing an item can change the numbers of the items after it. For example, when you remove item 1, item 2 becomes item 1. To remove several items in one reply, remove the last one first, so the numbers of the others stay the same. Always use the numbers from the latest list of stages. After you change stages or items, update any document that describes them.
`.trim()

type CallFor<Action extends WorkflowCall["action"]> = Extract<WorkflowCall, { action: Action }>

/** The calls that change which stages and items the run has. */
type ListChange = CallFor<"add-items" | "add-stage" | "rename" | "remove">

export const formatNameResult = (runName: string): string => `Named the run ${runName}.`

export const formatGoResult = (call: CallFor<"go">, previousLabel: string): string =>
  call.stage === previousLabel ? `Already at ${call.stage}.` : `Now at ${call.stage}.`

export const formatFinishResult = (call: CallFor<"finish">, runName: string): string =>
  `Finished the run ${runName} and ${call.folder === "keep" ? "kept" : "deleted"} its folder.`

const describeChange = (change: ListChange): string => {
  if (change.action === "add-items") return "Added the items."
  if (change.action === "add-stage") return "Added the stage."
  if (change.action === "rename") return `Renamed item ${change.item}.`
  return "item" in change ? `Removed item ${change.item}.` : `Removed ${change.stage}.`
}

/** Gives the whole list again, because a change can move the numbers. */
export const formatChangeResult = (change: ListChange, progress: Progress): string =>
  joinParagraphs(describeChange(change), joinLines("The stages are now:", formatStageList(progress)))
