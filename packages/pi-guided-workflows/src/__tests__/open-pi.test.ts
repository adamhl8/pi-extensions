import { describe, expect, it, setDefaultTimeout } from "bun:test"

import { PI_TEST_TIMEOUT_MS } from "@adamhl8/pi-shared/__tests__/prepare-pi.ts"
import { stripANSI } from "bun"

import { createProject } from "#__tests__/create-project.ts"

const BUILD_LINE = "one  ✓ Plan  ● Build"

setDefaultTimeout(PI_TEST_TIMEOUT_MS)

describe("openPi", () => {
  it("should read the whole screen while Pi is still drawing a reply", async () => {
    const { open, writeProgress } = await createProject()
    await using pi = await open()

    pi.send("/workflow start feature one")
    await pi.waitFor("● Plan")
    await writeProgress("one", [
      { name: "Plan", done: true, current: false },
      { name: "Build", done: false, current: true },
    ])
    pi.send("Hi")
    await pi.waitFor(BUILD_LINE)
    const { rows } = await pi.readRows()

    expect(stripANSI(rows.join("\n"))).toContain(BUILD_LINE)
  })
})
