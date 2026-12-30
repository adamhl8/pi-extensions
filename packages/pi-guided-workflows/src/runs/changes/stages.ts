import type { Result } from "ts-explicit-errors"
import { err, isErr } from "ts-explicit-errors"

import type { Position, Slot } from "#runs/changes/position.ts"
import { toSlotNextTo } from "#runs/changes/position.ts"
import { findConfigStage, listAvailableNames } from "#runs/config-stages.ts"
import { toListedStage } from "#runs/new-stages.ts"
import { checkLabels, findCurrentStage, findItem, findStage, listStagePlaces } from "#runs/places.ts"
import type { ListedStage, ListEntry, Progress } from "#runs/progress.ts"
import type { WorkflowConfig } from "#workflows/config.ts"

/** The stage to add. It comes from the config, unless it has a `prompt` of its own. */
export interface NewStage extends Position {
  stage: string
  prompt?: string
}

const leaveCurrentStage = (progress: Progress, isDone: boolean) => {
  const currentStage = findCurrentStage(progress)
  if (!currentStage) return
  currentStage.stage.current = false
  if (isDone) currentStage.stage.done = true
}

export const goToStage = (progress: Progress, target: { stage: string; skipped?: boolean }): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const place = findStage(changedProgress, target.stage)
  if (isErr(place)) return place

  const stages = listStagePlaces(changedProgress).map(({ stage }) => stage)
  const isForward = stages.indexOf(place.stage) > stages.findIndex(({ current }) => current)
  leaveCurrentStage(changedProgress, isForward && !target.skipped)
  place.stage.current = true
  return changedProgress
}

export const finishRun = (progress: Progress, options: { skipped?: boolean }): Progress => {
  const changedProgress = structuredClone(progress)
  leaveCurrentStage(changedProgress, !options.skipped)
  return changedProgress
}

const findStageSlot = (progress: Progress, position: Position): Result<Slot<ListEntry>> => {
  const neighborLabel = position.before ?? position.after
  if (neighborLabel !== undefined) {
    const neighbor = findStage(progress, neighborLabel)
    if (isErr(neighbor)) return neighbor
    const { stage, siblings, depth } = neighbor
    return toSlotNextTo<ListEntry>({ entry: stage, siblings, depth }, position)
  }

  const parent = position.in === undefined ? undefined : findItem(progress, position.in)
  if (isErr(parent)) return parent
  const { stages } = parent?.item ?? progress
  return { siblings: stages, index: stages.length, depth: parent ? parent.depth + 1 : 0 }
}

const createStage = (newStage: NewStage, slot: Slot<ListEntry>, config: WorkflowConfig): Result<ListedStage> => {
  const { stage: name, prompt } = newStage
  if (prompt !== undefined) return { name, done: false, current: false, prompt }
  const configStage = findConfigStage(config, slot.depth, name)
  if (configStage) return toListedStage(configStage)

  const availableNames = listAvailableNames(config, slot)
  const problem = `the workflow's file doesn't have a stage named '${name}' there. To add a new stage, set \`prompt\``
  const hint =
    availableNames.length === 0 ? "" : `. Removed stages you can bring back there: ${availableNames.join(", ")}`
  return err(`${problem}${hint}`, undefined)
}

export const addStage = (progress: Progress, newStage: NewStage, config: WorkflowConfig): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const slot = findStageSlot(changedProgress, newStage)
  if (isErr(slot)) return slot
  const stage = createStage(newStage, slot, config)
  if (isErr(stage)) return stage
  slot.siblings.splice(slot.index, 0, stage)
  return checkLabels(changedProgress)
}

export const removeStage = (progress: Progress, label: string): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const place = findStage(changedProgress, label)
  if (isErr(place)) return place
  const { stage, siblings } = place
  if (stage.current) return err(`${label} is the current stage, go to another stage first`, undefined)
  siblings.splice(siblings.indexOf(stage), 1)
  return changedProgress
}
