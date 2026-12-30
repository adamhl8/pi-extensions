import type { ActiveRun } from "#runs/attached-run.ts"
import { isNamed } from "#runs/attached-run.ts"
import type { Mark } from "#runs/marks.ts"
import { listEarlierEntries, toMark } from "#runs/marks.ts"
import type { Place } from "#runs/places.ts"
import { listPlaces, listStagePlaces } from "#runs/places.ts"
import type { Item, ListedStage, ListEntry } from "#runs/progress.ts"

/** One list of stages: the whole run, or an item the current stage is in. */
export interface DisplayRow {
  /** The item's label, or an empty string for the whole run. */
  itemLabel: string
  title: string
  entries: DisplayEntry[]
}

export type DisplayEntry = MarkedEntry | LoopEntry

/** A stage, an item, or a loop that has no items yet. */
interface MarkedEntry {
  name: string
  kind: "marked"
  mark: DisplayMark
}

/** Sets skipped optional stages apart, because skipping one doesn't mean that something was missed. */
export type DisplayMark = Mark | "skippedOptional"

interface LoopEntry {
  name: string
  kind: "loop"
  items: MarkedEntry[]
}

const listStagesIn = (item: Item) => listStagePlaces(item).map(({ stage }) => stage)

const toStageMark = (stage: ListedStage, earlierEntries: Set<ListEntry>): DisplayMark => {
  const mark = toMark(stage, earlierEntries)
  return mark === "skipped" && stage.optional ? "skippedOptional" : mark
}

/** The marks an item can get from its stages. The first one that any of them has wins. */
const ITEM_MARKS = ["skipped", "todo", "done", "skippedOptional"] as const satisfies DisplayMark[]

const toItemMark = (item: Item, earlierEntries: Set<ListEntry>): DisplayMark => {
  const stages = listStagesIn(item)
  if (stages.some(({ current }) => current)) return "current"
  const requiredStages = stages.filter(({ optional }) => !optional)
  // Go by the optional stages only when the item has no others.
  const countedStages = requiredStages.length === 0 ? stages : requiredStages
  const stageMarks = new Set(countedStages.map((stage) => toStageMark(stage, earlierEntries)))
  return ITEM_MARKS.find((mark) => stageMarks.has(mark)) ?? "todo"
}

const toMarkedEntry = (name: string, mark: DisplayMark): MarkedEntry => ({ name, kind: "marked", mark })

/** Converts the places of one list. All its items go into the same loop, because a list has one loop at most. */
const toDisplayEntries = (places: Place[], earlierEntries: Set<ListEntry>): DisplayEntry[] => {
  const items = places
    .filter((place) => place.kind === "item")
    .map(({ label, item }) => toMarkedEntry(label, toItemMark(item, earlierEntries)))

  return places.flatMap((place): DisplayEntry[] => {
    if (place.kind === "item") return []
    if (place.kind === "stage") return [toMarkedEntry(place.stage.name, toStageMark(place.stage, earlierEntries))]

    const { loop } = place
    if (loop.items.length > 0) return [{ name: loop.forEach, kind: "loop", items }]
    return [toMarkedEntry(loop.forEach, toMark(loop, earlierEntries))]
  })
}

const WHITESPACE = /\s+/gv

export const toDisplayRows = (run: ActiveRun): DisplayRow[] => {
  const { workflow, progress, currentStage } = run
  const places = listPlaces(progress)
  const earlierEntries = listEarlierEntries(progress)
  const toDisplayRow = (itemLabel: string, title: string): DisplayRow => {
    const placesInList = places.filter((place) => place.itemLabel === itemLabel)
    return { itemLabel, title, entries: toDisplayEntries(placesInList, earlierEntries) }
  }

  const itemRows = places
    .filter((place) => place.kind === "item")
    .filter(({ item }) => listStagesIn(item).includes(currentStage.stage))
    // Replace line breaks in the title, because Pi draws the next line over the text after one.
    .map(({ label, item }) => toDisplayRow(label, item.title.replaceAll(WHITESPACE, " ")))
  const runTitle = isNamed(run) ? run.name : `${workflow} (no name yet)`
  return [toDisplayRow("", runTitle), ...itemRows]
}
