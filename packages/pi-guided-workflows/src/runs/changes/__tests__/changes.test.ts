import { describe, expect, it } from "bun:test"

import type { Result } from "ts-explicit-errors"
import { isErr, messageChain } from "ts-explicit-errors"

import { CONFIG, unwrap } from "#__tests__/utils.ts"
import type { NewItems } from "#runs/changes/items.ts"
import { addItems, removeItem, renameItem } from "#runs/changes/items.ts"
import type { NewStage } from "#runs/changes/stages.ts"
import { addStage, finishRun, goToStage, removeStage } from "#runs/changes/stages.ts"
import { startProgress } from "#runs/new-stages.ts"
import type { Progress } from "#runs/progress.ts"
import { formatStageList } from "#tool/stage-list.ts"
import type { WorkflowConfig } from "#workflows/config.ts"

type Change = (progress: Progress) => Result<Progress>

const go =
  (stage: string, skipped = false): Change =>
  (progress) =>
    goToStage(progress, { stage, skipped })

const add =
  (newItems: NewItems, config: WorkflowConfig = CONFIG): Change =>
  (progress) =>
    addItems(progress, newItems, config)

const addOne =
  (newStage: NewStage, config: WorkflowConfig = CONFIG): Change =>
  (progress) =>
    addStage(progress, newStage, config)

const addTopLevel = (stage: string) => addOne({ stage, prompt: "Do it.", after: "Final review" })

const rename =
  (item: string, title: string): Change =>
  (progress) =>
    renameItem(progress, { item, title })

const removeOneStage =
  (stage: string): Change =>
  (progress) =>
    removeStage(progress, stage)

const removeOneItem =
  (item: string): Change =>
  (progress) =>
    removeItem(progress, item)

const applyChanges = (progress: Progress, ...changes: Change[]) => {
  let changedProgress = progress
  for (const change of changes) changedProgress = unwrap(change(changedProgress))
  return changedProgress
}

const NEW = startProgress(CONFIG)

const BUILDING_1B = applyChanges(
  NEW,
  add({
    items: [
      { title: "Output", items: [{ title: "Return" }, { title: "Print" }, { title: "Color" }] },
      { title: "Errors", items: [{ title: "Catch" }] },
    ],
  }),
  go("1a Rundown"),
  go("1a Build"),
  go("1b Rundown"),
  go("1b Build"),
)

const showAfter = (progress: Progress, ...changes: Change[]) =>
  `\n${formatStageList(applyChanges(progress, ...changes))}\n`

const getRefusal = (progress: Progress, change: Change) => {
  const result = change(progress)
  if (!isErr(result)) throw new Error("the change was accepted")
  return messageChain(result)
}

describe("goToStage", () => {
  it("should mark the stage it leaves as done when it goes forward", () => {
    expect(showAfter(BUILDING_1B, go("1c Rundown"))).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (done), Build (done), Comments (optional, skipped)
  1b Print: Rundown (done), Build (done), Comments (optional, skipped)
  1c Color: Rundown (current), Build, Comments (optional)
  1 Commit
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
PR (optional)
`)
  })

  it("should not mark a skipped stage as done, or the ones it passes", () => {
    expect(showAfter(BUILDING_1B, go("1 Commit", true))).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (done), Build (done), Comments (optional, skipped)
  1b Print: Rundown (done), Build (skipped), Comments (optional, skipped)
  1c Color: Rundown (skipped), Build (skipped), Comments (optional, skipped)
  1 Commit (current)
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
PR (optional)
`)
  })

  it("should keep every mark when it goes back", () => {
    expect(showAfter(BUILDING_1B, go("1a Rundown"))).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (current), Build (done), Comments (optional)
  1b Print: Rundown (done), Build, Comments (optional)
  1c Color: Rundown, Build, Comments (optional)
  1 Commit
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
PR (optional)
`)
    // Skip the stage it went back to, so only the mark from before can make it done.
    expect(applyChanges(BUILDING_1B, go("1a Rundown"), go("1b Build", true))).toStrictEqual(BUILDING_1B)
  })

  it("should change nothing when it's already there", () => {
    expect(applyChanges(BUILDING_1B, go("1b Build"))).toStrictEqual(BUILDING_1B)
  })
})

describe("finishRun", () => {
  it.each([
    ["done", false, "Final review (done)"],
    ["skipped", true, "Final review (skipped)"],
  ])("should leave no current stage, and the last one %s", (_case, skipped, expected) => {
    const progress = finishRun(applyChanges(NEW, go("Final review")), { skipped })

    expect(formatStageList(progress)).toBe(`Plan (done)\n(no piece yet)\n${expected}\nPR (optional, skipped)`)
  })
})

describe("addItems", () => {
  it("should split the item the run is on, and stay on the same stage", () => {
    expect(
      showAfter(
        BUILDING_1B,
        rename("1b", "Print one"),
        add({ items: [{ title: "Print two" }, { title: "Print three" }], after: "1b" }),
      ),
    ).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (done), Build (done), Comments (optional, skipped)
  1b Print one: Rundown (done), Build (current), Comments (optional)
  1c Print two: Rundown, Build, Comments (optional)
  1d Print three: Rundown, Build, Comments (optional)
  1e Color: Rundown, Build, Comments (optional)
  1 Commit
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
PR (optional)
`)
  })

  it("should move the marks with their items when it adds one before them", () => {
    expect(showAfter(BUILDING_1B, add({ items: [{ title: "Setup" }], before: "1" }))).toBe(`
Plan (done)
1 Setup
  (no sub-piece yet)
  1 Commit (skipped)
2 Output
  2a Return: Rundown (done), Build (done), Comments (optional, skipped)
  2b Print: Rundown (done), Build (current), Comments (optional)
  2c Color: Rundown, Build, Comments (optional)
  2 Commit
3 Errors
  3a Catch: Rundown, Build, Comments (optional)
  3 Commit
Final review
PR (optional)
`)
  })

  it("should add to the end, and inside an item with and without others in it", () => {
    expect(
      showAfter(
        NEW,
        add({ items: [{ title: "Output" }] }),
        add({ items: [{ title: "Errors" }] }),
        add({ items: [{ title: "Return" }], in: "1" }),
        add({ items: [{ title: "Print" }], in: "1" }),
      ),
    ).toBe(`
Plan (current)
1 Output
  1a Return: Rundown, Build, Comments (optional)
  1b Print: Rundown, Build, Comments (optional)
  1 Commit
2 Errors
  (no sub-piece yet)
  2 Commit
Final review
PR (optional)
`)
  })

  it("should use the stages the config has now", () => {
    const config: WorkflowConfig = {
      stages: [{ forEach: "part", stages: [{ name: "Do", prompt: "Do it.", use: [], optional: false }] }],
    }

    expect(showAfter(NEW, add({ items: [{ title: "Output" }] }, config))).toBe(`
Plan (current)
1 Output: Do
Final review
PR (optional)
`)
  })

  const items = [{ title: "A" }]

  it.each<[string, Change, string]>([
    ["next to an item that doesn't exist", add({ items, after: "1d" }), "there's no item 1d"],
    ["in an item that doesn't exist", add({ items, in: "3" }), "there's no item 3"],
    ["in an item without a loop", add({ items, in: "1a" }), "item 1a can't have items in it"],
    [
      "that are nested too deep",
      add({ items: [{ title: "A", items: [{ title: "B", items }] }] }),
      "'B' can't have items in it",
    ],
    [
      "to a loop the config doesn't have anymore",
      add({ items, in: "1" }, { stages: [{ forEach: "piece", stages: [] }] }),
      "the workflow's file doesn't have stages that repeat for each item there anymore",
    ],
  ])("should refuse items %s", (_case, change, reason) => {
    expect(getRefusal(BUILDING_1B, change)).toBe(reason)
  })

  it("should refuse items when the run has no loop", () => {
    expect(getRefusal({ stages: [] }, add({ items }))).toBe(
      "this workflow doesn't have stages that repeat for each item",
    )
  })
})

describe("renameItem", () => {
  it("should refuse an item that doesn't exist", () => {
    expect(getRefusal(BUILDING_1B, rename("1d", "Print"))).toBe("there's no item 1d")
  })
})

describe("addStage", () => {
  it("should add one-offs, at any depth", () => {
    expect(
      showAfter(
        BUILDING_1B,
        addOne({ stage: "Tests", prompt: "Test it.", after: "1b Build" }),
        addOne({ stage: "Migrate", prompt: "Migrate the data.", before: "1 Commit" }),
        addOne({ stage: "Release", prompt: "Release it.", after: "Final review" }),
      ),
    ).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (done), Build (done), Comments (optional, skipped)
  1b Print: Rundown (done), Build (current), Tests, Comments (optional)
  1c Color: Rundown, Build, Comments (optional)
  1 Migrate
  1 Commit
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
Release
PR (optional)
`)
  })

  it("should add to the end, and to the end of an item, even one without any stages left", () => {
    expect(
      showAfter(
        BUILDING_1B,
        removeOneStage("1c Rundown"),
        removeOneStage("1c Build"),
        removeOneStage("1c Comments"),
        addOne({ stage: "Build", in: "1c" }),
        addOne({ stage: "Tests", prompt: "Test it.", in: "1" }),
        addOne({ stage: "Release", prompt: "Release it." }),
      ),
    ).toBe(`
Plan (done)
1 Output
  1a Return: Rundown (done), Build (done), Comments (optional, skipped)
  1b Print: Rundown (done), Build (current), Comments (optional)
  1c Color: Build
  1 Commit
  1 Tests
2 Errors
  2a Catch: Rundown, Build, Comments (optional)
  2 Commit
Final review
PR (optional)
Release
`)
  })

  it("should keep the prompt of a one-off, because the config doesn't have it", () => {
    const progress = applyChanges(NEW, addOne({ stage: "Migrate", prompt: "Migrate the data.", after: "Plan" }))

    expect(progress.stages[1]).toStrictEqual({
      name: "Migrate",
      done: false,
      current: false,
      prompt: "Migrate the data.",
    })
  })

  it("should bring back a stage that was removed", () => {
    const progress = applyChanges(
      BUILDING_1B,
      removeOneStage("1c Rundown"),
      addOne({ stage: "Rundown", before: "1c Build" }),
      removeOneStage("1c Comments"),
      addOne({ stage: "Comments", in: "1c" }),
    )

    expect(progress).toStrictEqual(BUILDING_1B)
  })

  it.each<[string, Change, string]>([
    [
      "that isn't in the config, and list the ones that could be added",
      (progress) =>
        addOne({ stage: "Review", after: "1b Build" })(applyChanges(progress, removeOneStage("1b Comments"))),
      "the workflow's file doesn't have a stage named 'Review' there. To add a new stage, set `prompt`. Removed stages you can bring back there: Comments",
    ],
    [
      "that isn't in the config when there's nothing to add",
      addOne({ stage: "Review", after: "1 Commit" }),
      "the workflow's file doesn't have a stage named 'Review' there. To add a new stage, set `prompt`",
    ],
    [
      "from a loop the config doesn't have anymore",
      addOne({ stage: "Comments", after: "1b Build" }, { stages: [] }),
      "the workflow's file doesn't have a stage named 'Comments' there. To add a new stage, set `prompt`",
    ],
    [
      "that's already there",
      addOne({ stage: "Rundown", after: "1b Build" }),
      "there would be two stages named '1b Rundown'",
    ],
    ["in an item that doesn't exist", addOne({ stage: "Comments", in: "3" }), "there's no item 3"],
    ["next to one that doesn't exist", addOne({ stage: "Comments", after: "1b" }), "there's no stage named '1b'"],
  ])("should refuse a stage %s", (_case, change, reason) => {
    expect(getRefusal(BUILDING_1B, change)).toBe(reason)
  })

  it("should accept a name that starts like an item's number when no other stage has the same label", () => {
    expect(
      showAfter(
        NEW,
        add({ items: [{ title: "Errors" }] }),
        addOne({ stage: "1 Tests", prompt: "Test it.", after: "Final review" }),
      ),
    ).toBe(`
Plan (current)
1 Errors
  (no sub-piece yet)
  1 Commit
Final review
1 Tests
PR (optional)
`)
  })
})

describe("removing", () => {
  it("should stay on the same stage when an item before it goes", () => {
    expect(showAfter(BUILDING_1B, removeOneItem("1a"), removeOneItem("2"), removeOneStage("1b Rundown"))).toBe(`
Plan (done)
1 Output
  1a Print: Rundown (done), Build (current), Comments (optional)
  1b Color: Build, Comments (optional)
  1 Commit
Final review
PR (optional)
`)
  })

  it.each<[string, Change, string]>([
    ["the current stage", removeOneStage("1b Build"), "1b Build is the current stage, go to another stage first"],
    ["the item it's in", removeOneItem("1b"), "item 1b has the current stage in it, go to a stage outside of it first"],
    [
      "an item further out",
      removeOneItem("1"),
      "item 1 has the current stage in it, go to a stage outside of it first",
    ],
    ["a stage that doesn't exist", removeOneStage("Build"), "there's no stage named 'Build'"],
    ["an item that doesn't exist", removeOneItem("1d"), "there's no item 1d"],
  ])("should refuse to remove %s", (_case, change, reason) => {
    expect(getRefusal(BUILDING_1B, change)).toBe(reason)
  })
})

describe("two stages with the same label", () => {
  it("should be refused when a stage is added", () => {
    expect(getRefusal(BUILDING_1B, addTopLevel("1b Build"))).toBe("there would be two stages named '1b Build'")
  })

  it("should be refused when an item is added", () => {
    const progress = applyChanges(NEW, addTopLevel("1 Commit"))

    expect(getRefusal(progress, add({ items: [{ title: "Errors" }] }))).toBe(
      "there would be two stages named '1 Commit'",
    )
  })

  it("should be refused when removing an item moves the numbers", () => {
    const progress = applyChanges(
      BUILDING_1B,
      go("2 Commit"),
      addOne({ stage: "Tests", prompt: "Test it.", before: "2 Commit" }),
      addTopLevel("1 Tests"),
    )

    expect(getRefusal(progress, removeOneItem("1"))).toBe("there would be two stages named '1 Tests'")
  })
})

describe("every change", () => {
  it.each<[string, Change]>([
    ["goToStage", go("1c Build")],
    ["finishRun", (progress) => finishRun(progress, {})],
    ["addItems", add({ items: [{ title: "A" }], before: "1b" })],
    ["renameItem", rename("1b", "A")],
    ["addStage", addTopLevel("Release")],
    ["removeStage", removeOneStage("1 Commit")],
    ["removeItem", removeOneItem("2")],
  ])("should leave the progress it's given alone in %s", (_name, change) => {
    const before = structuredClone(BUILDING_1B)

    expect(applyChanges(BUILDING_1B, change)).not.toStrictEqual(before)
    expect(BUILDING_1B).toStrictEqual(before)
  })
})
