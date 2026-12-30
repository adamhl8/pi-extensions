import { describe, expect, it } from "bun:test"

import { findCurrentStage, listPlaces } from "#runs/places.ts"
import type { Item, ListEntry } from "#runs/progress.ts"

const buildStage = (name: string) => ({ name, done: false, current: false })
const buildLoop = (forEach: string, items: Item[]) => ({ forEach, items })
const buildItems = (count: number, stages: ListEntry[]): Item[] =>
  Array.from({ length: count }, () => ({ title: "An item", stages }))

const listLabels = (stages: ListEntry[]) =>
  listPlaces({ stages }).flatMap((place) => (place.kind === "loop" ? [] : [place.label]))

describe("listPlaces", () => {
  it("should take turns between numbers and letters, in the order the stages run", () => {
    const tasks = buildLoop("task", buildItems(1, [buildStage("Test")]))
    const subPieces = buildLoop("sub-piece", buildItems(2, [tasks, buildStage("Build")]))
    const pieces = buildLoop("piece", buildItems(1, [subPieces, buildStage("Commit")]))

    expect(listLabels([buildStage("Plan"), pieces])).toStrictEqual([
      "Plan",
      "1",
      "1a",
      "1a1",
      "1a1 Test",
      "1a Build",
      "1b",
      "1b1",
      "1b1 Test",
      "1b Build",
      "1 Commit",
    ])
  })

  it("should keep counting in letters after z", () => {
    const subPieces = buildLoop("sub-piece", buildItems(703, []))
    const pieces = buildLoop("piece", buildItems(1, [subPieces]))
    const [, ...labels] = listLabels([pieces])

    expect([0, 25, 26, 52, 702].map((index) => labels[index])).toStrictEqual(["1a", "1z", "1aa", "1ba", "1aaa"])
  })
})

describe("findCurrentStage", () => {
  it("should find a stage inside an item", () => {
    const stage = { ...buildStage("Build"), current: true }
    const pieces = buildLoop("piece", buildItems(1, [stage]))

    expect(findCurrentStage({ stages: [pieces] })).toMatchObject({
      label: "1 Build",
      stage,
    })
  })

  it("should find nothing in a finished run", () => {
    expect(findCurrentStage({ stages: [buildStage("Plan")] })).toBeUndefined()
  })
})
