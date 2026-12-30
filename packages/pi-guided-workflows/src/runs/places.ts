import type { Result } from "ts-explicit-errors"
import { err } from "ts-explicit-errors"

import type { Item, ListEntry, ListedLoop, ListedStage, Progress } from "#runs/progress.ts"
import { isListedLoop } from "#runs/progress.ts"

export type Place = StagePlace | ItemPlace | LoopPlace

export interface StagePlace {
  /** The stage's name with its item in front, like `1a Build`. */
  label: string
  kind: "stage"
  stage: ListedStage
  siblings: ListEntry[]
  /** The label of the item the stage is in, or an empty string at the top level. */
  itemLabel: string
  /** The titles of the items it's inside, outermost first. */
  itemTitles: string[]
  depth: number
}

export interface ItemPlace {
  /** The numbers and letters of the item and the ones around it, like `1a`. */
  label: string
  kind: "item"
  item: Item
  siblings: Item[]
  /** The label of the item around it, or an empty string at the top level. */
  itemLabel: string
  depth: number
}

export interface LoopPlace {
  kind: "loop"
  loop: ListedLoop
  itemLabel: string
  depth: number
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz"

/** Counts in letters from 0, so `z` is followed by `aa`. */
const toLetters = (index: number): string => {
  const lastLetter = LETTERS.charAt(index % LETTERS.length)
  const leadingCount = Math.floor(index / LETTERS.length)
  return leadingCount === 0 ? lastLetter : `${toLetters(leadingCount - 1)}${lastLetter}`
}

const listPlacesIn = (entries: ListEntry[], itemLabel: string, itemTitles: string[]): Place[] => {
  const depth = itemTitles.length
  return entries.flatMap((entry): Place[] => {
    if (!isListedLoop(entry)) {
      const label = `${itemLabel} ${entry.name}`.trim()
      return [{ label, kind: "stage", stage: entry, siblings: entries, itemLabel, itemTitles, depth }]
    }

    const itemPlaces = entry.items.flatMap((item, index): Place[] => {
      // Take turns between numbers and letters, so each level is easy to tell apart.
      const position = depth % 2 === 0 ? String(index + 1) : toLetters(index)
      const label = `${itemLabel}${position}`
      const place: ItemPlace = { label, kind: "item", item, siblings: entry.items, itemLabel, depth }
      return [place, ...listPlacesIn(item.stages, label, [...itemTitles, item.title])]
    })
    return [{ kind: "loop", loop: entry, itemLabel, depth }, ...itemPlaces]
  })
}

export const listPlaces = (progress: Progress): Place[] => listPlacesIn(progress.stages, "", [])

export const listStagePlaces = (progress: Progress): StagePlace[] =>
  listPlaces(progress).filter((place) => place.kind === "stage")

export const findCurrentStage = (progress: Progress): StagePlace | undefined =>
  listStagePlaces(progress).find(({ stage }) => stage.current)

export const findStage = (progress: Progress, label: string): Result<StagePlace> => {
  const place = listStagePlaces(progress).find((stagePlace) => stagePlace.label === label)
  return place ?? err(`there's no stage named '${label}'`, undefined)
}

/** Refuses two stages with the same label, like a top-level `1 Build` and the `Build` of item 1. */
export const checkLabels = (progress: Progress): Result<Progress> => {
  const labels = listStagePlaces(progress).map(({ label }) => label)
  const repeatedLabel = labels.find((label, index) => labels.indexOf(label) !== index)
  if (repeatedLabel === undefined) return progress
  return err(`there would be two stages named '${repeatedLabel}'`, undefined)
}

export const findItem = (progress: Progress, label: string): Result<ItemPlace> => {
  const itemPlaces = listPlaces(progress).filter((place) => place.kind === "item")
  return itemPlaces.find((place) => place.label === label) ?? err(`there's no item ${label}`, undefined)
}
