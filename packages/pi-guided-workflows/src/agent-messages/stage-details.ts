import type { SlashCommandInfo } from "@earendil-works/pi-coding-agent"

import type { ActiveRun } from "#runs/attached-run.ts"
import { isNamed } from "#runs/attached-run.ts"
import { findConfigStage } from "#runs/config-stages.ts"
import type { LoopPlace, Place, StagePlace } from "#runs/places.ts"
import { listPlaces } from "#runs/places.ts"
import type { UnfinishedRun } from "#runs/saved-runs.ts"
import type { WorkflowConfig } from "#workflows/config.ts"
import type { Instructions } from "#workflows/instructions.ts"
import { findInstructions } from "#workflows/instructions.ts"

/** What the message about the current stage says. */
export interface StageDetails {
  workflow: string
  currentStage: StagePlace
  /** What comes after the current stage, in order, up to the first one that isn't optional. */
  nextPlaces: NextPlace[]
  namedRun: UnfinishedRun | undefined
  /** What to do in the stage, unless the config doesn't have it anymore. */
  task: Task | undefined
}

/** A stage, a loop that has no items yet, or the end of the run. */
export type NextPlace = StagePlace | LoopPlace | { kind: "end" }

interface Task {
  prompt: string | undefined
  instructions: Instructions[]
}

const isNextPlace = (place: Place): place is StagePlace | LoopPlace =>
  place.kind === "stage" || (place.kind === "loop" && place.loop.items.length === 0)

export const isOptional = (place: NextPlace): boolean => place.kind === "stage" && place.stage.optional === true

const findNextPlaces = (run: ActiveRun): NextPlace[] => {
  const { progress, currentStage } = run
  const places = listPlaces(progress)
  const currentIndex = places.findIndex((place) => place.kind === "stage" && place.stage === currentStage.stage)
  const laterPlaces: NextPlace[] = [...places.slice(currentIndex + 1).filter(isNextPlace), { kind: "end" }]
  const requiredIndex = laterPlaces.findIndex((place) => !isOptional(place))
  return laterPlaces.slice(0, requiredIndex + 1)
}

const findTask = (currentStage: StagePlace, config: WorkflowConfig, commands: SlashCommandInfo[]): Task | undefined => {
  const { stage, depth } = currentStage
  if (stage.prompt !== undefined) return { prompt: stage.prompt, instructions: [] }
  const configStage = findConfigStage(config, depth, stage.name)
  if (!configStage) return undefined
  const { prompt, use } = configStage
  return { prompt, instructions: use.map((entry) => findInstructions(entry, commands)) }
}

export const findStageDetails = (
  run: ActiveRun,
  config: WorkflowConfig,
  commands: SlashCommandInfo[],
): StageDetails => {
  const { workflow, currentStage } = run
  return {
    workflow,
    currentStage,
    nextPlaces: findNextPlaces(run),
    namedRun: isNamed(run) ? run : undefined,
    task: findTask(currentStage, config, commands),
  }
}
