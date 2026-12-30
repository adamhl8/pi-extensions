import { describe, expect, it } from "bun:test"

import { formatStageList } from "#tool/stage-list.ts"
import { TOOL_DESCRIPTION } from "#tool/text.ts"

const buildStage = (name: string) => ({ name, done: false, current: false })

describe("TOOL_DESCRIPTION", () => {
  it("should show its example the way the agent gets the list", () => {
    const endpoints = {
      forEach: "endpoint",
      items: [
        {
          title: "Create a user",
          stages: [
            { ...buildStage("Build"), done: true },
            { ...buildStage("Test"), current: true },
          ],
        },
        { title: "Delete a user", stages: [buildStage("Build"), buildStage("Test")] },
      ],
    }
    const stages = [{ ...buildStage("Plan"), done: true }, endpoints, buildStage("Release")]

    expect(TOOL_DESCRIPTION).toContain(`\n\n${formatStageList({ stages })}\n\n`)
  })
})
