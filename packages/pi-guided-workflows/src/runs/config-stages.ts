import type { ListEntry } from "#runs/progress.ts"
import { isListedLoop } from "#runs/progress.ts"
import type { Entry, Stage, WorkflowConfig } from "#workflows/config.ts"
import { isLoop } from "#workflows/config.ts"

/** Follows the config's loops down to the stages at a depth. That's one path, because a list has one loop at most. */
export const findConfigEntries = (config: WorkflowConfig, depth: number): Entry[] | undefined => {
  let entries: Entry[] | undefined = config.stages
  for (let level = 0; level < depth; level += 1) entries = entries?.find(isLoop)?.stages
  return entries
}

const listConfigStages = (config: WorkflowConfig, depth: number): Stage[] => {
  const entries = findConfigEntries(config, depth) ?? []
  return entries.flatMap((entry) => (isLoop(entry) ? [] : [entry]))
}

export const findConfigStage = (config: WorkflowConfig, depth: number, stageName: string): Stage | undefined =>
  listConfigStages(config, depth).find(({ name }) => name === stageName)

/** One of the run's lists: the whole run's, or an item's. */
interface StageList {
  siblings: ListEntry[]
  depth: number
}

/** Lists the config's stages that a list doesn't have. */
export const listAvailableNames = (config: WorkflowConfig, list: StageList): string[] => {
  const takenNames = new Set(list.siblings.flatMap((entry) => (isListedLoop(entry) ? [] : [entry.name])))
  return listConfigStages(config, list.depth).flatMap(({ name }) => (takenNames.has(name) ? [] : [name]))
}
