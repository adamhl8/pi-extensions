import type { Result } from "ts-explicit-errors"
import { err, isErr } from "ts-explicit-errors"

import type { Position, Slot } from "#runs/changes/position.ts"
import { toSlotNextTo } from "#runs/changes/position.ts"
import { findConfigEntries } from "#runs/config-stages.ts"
import { createStageList } from "#runs/new-stages.ts"
import { checkLabels, findCurrentStage, findItem } from "#runs/places.ts"
import type { Item, Progress } from "#runs/progress.ts"
import { isListedLoop } from "#runs/progress.ts"
import type { WorkflowConfig } from "#workflows/config.ts"

export interface NewItems extends Position {
  items: NewItem[]
}

interface NewItem {
  title: string
  items?: NewItem[]
}

const createItems = (newItems: NewItem[], config: WorkflowConfig, depth: number): Result<Item[]> => {
  const entries = findConfigEntries(config, depth + 1)
  if (!entries) return err("the workflow's file doesn't have stages that repeat for each item there anymore", undefined)

  const items: Item[] = []
  for (const { title, items: nestedItems = [] } of newItems) {
    const stages = createStageList(entries)
    if (nestedItems.length > 0) {
      const loop = stages.find(isListedLoop)
      if (!loop) return err(`'${title}' can't have items in it`, undefined)
      const createdItems = createItems(nestedItems, config, depth + 1)
      if (isErr(createdItems)) return createdItems
      loop.items = createdItems
    }
    items.push({ title, stages })
  }
  return items
}

const findItemSlot = (progress: Progress, position: Position): Result<Slot<Item>> => {
  const neighborLabel = position.before ?? position.after
  if (neighborLabel !== undefined) {
    const neighbor = findItem(progress, neighborLabel)
    if (isErr(neighbor)) return neighbor
    const { item, siblings, depth } = neighbor
    return toSlotNextTo({ entry: item, siblings, depth }, position)
  }

  const parent = position.in === undefined ? undefined : findItem(progress, position.in)
  if (isErr(parent)) return parent
  const loop = (parent?.item ?? progress).stages.find(isListedLoop)
  if (!loop) {
    const problem = parent
      ? `item ${parent.label} can't have items in it`
      : "this workflow doesn't have stages that repeat for each item"
    return err(problem, undefined)
  }
  return { siblings: loop.items, index: loop.items.length, depth: parent ? parent.depth + 1 : 0 }
}

export const addItems = (progress: Progress, newItems: NewItems, config: WorkflowConfig): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const slot = findItemSlot(changedProgress, newItems)
  if (isErr(slot)) return slot
  const items = createItems(newItems.items, config, slot.depth)
  if (isErr(items)) return items
  slot.siblings.splice(slot.index, 0, ...items)
  return checkLabels(changedProgress)
}

export const renameItem = (progress: Progress, target: { item: string; title: string }): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const place = findItem(changedProgress, target.item)
  if (isErr(place)) return place
  place.item.title = target.title
  return changedProgress
}

export const removeItem = (progress: Progress, label: string): Result<Progress> => {
  const changedProgress = structuredClone(progress)
  const place = findItem(changedProgress, label)
  if (isErr(place)) return place
  const { item, siblings } = place
  if (findCurrentStage(item))
    return err(`item ${label} has the current stage in it, go to a stage outside of it first`, undefined)
  siblings.splice(siblings.indexOf(item), 1)
  // Check here too, because the items after this one get new numbers.
  return checkLabels(changedProgress)
}
