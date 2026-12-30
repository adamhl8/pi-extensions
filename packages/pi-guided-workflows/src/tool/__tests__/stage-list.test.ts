import { describe, expect, it } from "bun:test"

import type { Item } from "#runs/progress.ts"
import { formatStageList } from "#tool/stage-list.ts"

const buildStage = (name: string) => ({ name, done: false, current: false })
const buildLoop = (forEach: string, items: Item[]) => ({ forEach, items })

describe("formatStageList", () => {
  it("should show the marks, the items, and the loops without any", () => {
    const subPieces = buildLoop("sub-piece", [
      { title: "Returning it", stages: [{ ...buildStage("Rundown"), done: true }, buildStage("Build")] },
      { title: "Printing it", stages: [{ name: "Rundown", done: true, current: true }, buildStage("Build")] },
    ])
    const pieces = buildLoop("piece", [
      { title: "Show the output", stages: [subPieces, buildStage("Commit")] },
      { title: "Show the errors", stages: [buildLoop("sub-piece", []), buildStage("Commit")] },
    ])
    const stages = [{ ...buildStage("Plan"), done: true }, pieces, buildStage("Final review")]

    expect(formatStageList({ stages })).toBe(
      `
Plan (done)
1 Show the output
  1a Returning it: Rundown (done), Build (skipped)
  1b Printing it: Rundown (current), Build
  1 Commit
2 Show the errors
  (no sub-piece yet)
  2 Commit
Final review
`.trim(),
    )
  })

  it("should show each stage of a run without loops on its own line", () => {
    const stages = [{ ...buildStage("Plan"), current: true }, buildStage("Build")]

    expect(formatStageList({ stages })).toBe("Plan (current)\nBuild")
  })

  it("should show which stages are optional", () => {
    const stages = [
      { ...buildStage("Discuss"), optional: true as const },
      { ...buildStage("Plan"), current: true },
      { ...buildStage("PR"), optional: true as const },
    ]

    expect(formatStageList({ stages })).toBe("Discuss (optional, skipped)\nPlan (current)\nPR (optional)")
  })

  it("should show an item that has no stages left", () => {
    const pieces = buildLoop("piece", [{ title: "An item", stages: [] }])

    expect(formatStageList({ stages: [pieces] })).toBe("1 An item")
  })
})
