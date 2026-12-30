import { messageChain } from "ts-explicit-errors"

import type { NextPlace, StageDetails } from "#agent-messages/stage-details.ts"
import { isOptional } from "#agent-messages/stage-details.ts"
import { joinLines, joinParagraphs } from "#utils.ts"
import type { Instructions } from "#workflows/instructions.ts"

export const STOP_MESSAGE = "The workflow run has stopped. The workflow's instructions above no longer apply."

export const formatErrorMessage = (error: Error): string =>
  `The workflow run can't go on until the user fixes this problem. Tell the user about it: ${messageChain(error)}`

export const formatPromptMessage = (workflow: string, prompt: string): string =>
  joinParagraphs(`These instructions apply to every stage of the workflow "${workflow}":`, prompt)

const NAME_REMINDER = `Name the run with the \`guided-workflows\` tool's \`name\` action as soon as it's clear what the run is about, and before you go to the next stage or finish the run. Use two to four words with dashes between them that say what the work is, like "csv-export". If the user gives you a name, use that one.`

const OPTIONAL_REMINDER = "Ask the user which optional stages to do, unless they already said."

const formatPlace = (place: NextPlace): string => {
  if (place.kind === "end") return "the end of the run"
  if (place.kind === "stage") return isOptional(place) ? `${place.label} (optional)` : place.label
  const parent = place.itemLabel === "" ? "" : ` in item ${place.itemLabel}`
  return `the first ${place.loop.forEach}${parent}, which you haven't added yet`
}

const formatInstructions = (instructions: Instructions): string => {
  const { name, args, path } = instructions
  if (path === undefined) return `- "${name}", but Pi has no skill or prompt template with that name. Tell the user.`
  return joinLines(`- ${path}`, args && `  - Arguments: ${args}`)
}

export const formatStageMessage = (details: StageDetails): string => {
  const { workflow, currentStage, nextPlaces, namedRun, task } = details
  const { itemTitles } = currentStage
  const hasOptionalStage = [currentStage, ...nextPlaces].some(isOptional)
  const instructions = task?.instructions ?? []

  return joinParagraphs(
    joinLines(
      "Where the workflow run is now:",
      `- Workflow: ${workflow}`,
      `- Run: ${namedRun ? namedRun.name : "no name or folder yet"}`,
      namedRun && `- Run folder: ${namedRun.dir}`,
      `- Current stage: ${formatPlace(currentStage)}`,
      itemTitles.length > 0 && `- Item: ${itemTitles.join(" > ")}`,
      `- Next: ${nextPlaces.map(formatPlace).join(", ")}`,
    ),
    !namedRun && NAME_REMINDER,
    hasOptionalStage && OPTIONAL_REMINDER,
    task
      ? "Instructions for this stage:"
      : "The workflow's file doesn't have this stage anymore, so there are no instructions for it. Ask the user what to do.",
    task?.prompt,
    instructions.length > 0 && joinLines("Read and follow:", ...instructions.map(formatInstructions)),
  )
}
