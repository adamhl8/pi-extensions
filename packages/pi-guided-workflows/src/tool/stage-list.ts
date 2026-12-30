import { listEarlierEntries, toMark } from "#runs/marks.ts"
import type { Place } from "#runs/places.ts"
import { listPlaces } from "#runs/places.ts"
import type { ListedStage, ListEntry, Progress } from "#runs/progress.ts"
import { isListedLoop } from "#runs/progress.ts"

const fitsOnOneLine = (stages: ListEntry[]): stages is ListedStage[] => !stages.some(isListedLoop)

const formatPlace = (place: Place, earlierEntries: Set<ListEntry>): string | undefined => {
  const formatStage = (name: string, stage: ListedStage) => {
    const mark = toMark(stage, earlierEntries)
    const notes = [stage.optional && "optional", mark !== "todo" && mark].filter(Boolean)
    return notes.length === 0 ? name : `${name} (${notes.join(", ")})`
  }

  if (place.kind === "loop") return place.loop.items.length === 0 ? `(no ${place.loop.forEach} yet)` : undefined
  if (place.kind === "stage") {
    const isOnItemLine = place.depth > 0 && fitsOnOneLine(place.siblings)
    return isOnItemLine ? undefined : formatStage(place.label, place.stage)
  }

  const { label, item } = place
  const heading = `${label} ${item.title}`
  if (item.stages.length === 0 || !fitsOnOneLine(item.stages)) return heading
  return `${heading}: ${item.stages.map((stage) => formatStage(stage.name, stage)).join(", ")}`
}

export const formatStageList = (progress: Progress): string => {
  const earlierEntries = listEarlierEntries(progress)
  return listPlaces(progress)
    .flatMap((place) => {
      const line = formatPlace(place, earlierEntries)
      return line === undefined ? [] : [`${"  ".repeat(place.depth)}${line}`]
    })
    .join("\n")
}
