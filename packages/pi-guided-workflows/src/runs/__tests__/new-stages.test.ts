import { describe, expect, it } from "bun:test"

import { CONFIG } from "#__tests__/utils.ts"
import { startProgress } from "#runs/new-stages.ts"

describe("startProgress", () => {
  it("should start at the first stage, and have every stage, with the optional ones marked", () => {
    expect(startProgress(CONFIG)).toStrictEqual({
      stages: [
        { name: "Plan", done: false, current: true },
        { forEach: "piece", items: [] },
        { name: "Final review", done: false, current: false },
        { name: "PR", optional: true, done: false, current: false },
      ],
    })
  })
})
