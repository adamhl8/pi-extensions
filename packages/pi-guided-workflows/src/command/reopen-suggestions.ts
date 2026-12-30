import type { ExtensionContext } from "@earendil-works/pi-coding-agent"
import type { Component, Editor, TUI } from "@earendil-works/pi-tui"

/** A `TUI` with a method that its type leaves out. */
interface FocusTui extends TUI {
  getFocusedComponent: () => Component | null
}

/** Pi's editor with a method that's private in its type. */
interface SuggestingEditor extends Component, Pick<Editor, "getText" | "getCursor"> {
  tryTriggerAutocomplete: () => void
}

const isFocusTui = (tui: TUI): tui is FocusTui => "getFocusedComponent" in tui

// Check for the method instead of using `instanceof`, because Pi's `Editor` can come from another copy of `pi-tui`.
const isSuggestingEditor = (component: Component | null): component is SuggestingEditor =>
  component !== null && "tryTriggerAutocomplete" in component

const isBeforeNextWord = (editor: SuggestingEditor): boolean => {
  const text = editor.getText()
  return text.startsWith("/workflow ") && text.endsWith(" ") && editor.getCursor().col === text.length
}

/** Suggests the next word of `/workflow` after Tab or a space, because Pi waits for its first letter. */
export const reopenSuggestions = (ctx: ExtensionContext, tui: TUI): void => {
  if (!isFocusTui(tui)) return

  ctx.ui.onTerminalInput(() => {
    const editor = tui.getFocusedComponent()
    if (!isSuggestingEditor(editor)) return

    const previousText = editor.getText()
    // Wait until the editor has handled the key, because Pi calls the listener first.
    queueMicrotask(() => {
      const hasChanged = editor.getText() !== previousText
      if (hasChanged && isBeforeNextWord(editor)) editor.tryTriggerAutocomplete()
    })
  })
}
