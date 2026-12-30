import { takeWhile } from "es-toolkit"

import { listPlaces } from "#runs/places.ts"
import type { ListEntry, Progress } from "#runs/progress.ts"
import { isListedLoop } from "#runs/progress.ts"

/** How far the run is with something. What it passed without doing is skipped. */
export type Mark = "done" | "current" | "skipped" | "todo"

/** Lists the stages and loops before the current stage. */
export const listEarlierEntries = (progress: Progress): Set<ListEntry> => {
  const earlierPlaces = takeWhile(listPlaces(progress), (place) => place.kind !== "stage" || !place.stage.current)
  const entries = earlierPlaces.flatMap((place): ListEntry[] => {
    if (place.kind === "item") return []
    return [place.kind === "stage" ? place.stage : place.loop]
  })
  return new Set(entries)
}

/** Marks a stage, or a loop without items. */
export const toMark = (entry: ListEntry, earlierEntries: Set<ListEntry>): Mark => {
  if (!isListedLoop(entry)) {
    if (entry.current) return "current"
    if (entry.done) return "done"
  }
  return earlierEntries.has(entry) ? "skipped" : "todo"
}
