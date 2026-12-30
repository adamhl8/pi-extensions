import { listStagePlaces } from "#runs/places.ts"
import type { ListedStage, ListEntry, Progress } from "#runs/progress.ts"
import type { Entry, Stage, WorkflowConfig } from "#workflows/config.ts"
import { isLoop } from "#workflows/config.ts"

export const toListedStage = (stage: Stage): ListedStage => {
  const { name, optional } = stage
  return { name, ...(optional && { optional }), done: false, current: false }
}

export const createStageList = (entries: Entry[]): ListEntry[] =>
  entries.map((entry) => (isLoop(entry) ? { forEach: entry.forEach, items: [] } : toListedStage(entry)))

export const startProgress = (config: WorkflowConfig): Progress => {
  const stages = createStageList(config.stages)
  const [firstStage] = listStagePlaces({ stages })
  if (firstStage) firstStage.stage.current = true
  return { stages }
}
