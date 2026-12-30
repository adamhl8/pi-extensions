import type { Theme } from "@earendil-works/pi-coding-agent"
import type { Component, TUI } from "@earendil-works/pi-tui"

import { formatDisplay } from "#display/lines.ts"
import type { AttachedRun } from "#runs/attached-run.ts"

/** Draws the run's stages. */
export const createDisplay = () => {
  let run: AttachedRun
  let requestRender: (() => void) | undefined

  return {
    createWidget: (tui: TUI, theme: Theme): Component => {
      requestRender = () => {
        tui.requestRender()
      }
      return {
        render: (width) => formatDisplay(run, theme, width),
        invalidate: () => {
          // `render` caches nothing, so there's nothing to clear.
        },
      }
    },
    update: (newRun: AttachedRun) => {
      run = newRun
      requestRender?.()
    },
  }
}
