import { useEffect } from "react"

export type KeyboardShortcutConfig = {
  combo?: string
  key?: string
  description?: string
  onTrigger?: () => void
  onKeyPress?: () => void
  enabled?: boolean
  allowInEditableMode?: boolean
  preventDefault?: boolean
}

/**
 * Parse keyboard combo string into individual key checks.
 * Supports: Ctrl, Cmd, Shift, Alt + letter/number/special
 * Examples: "Ctrl+K", "Cmd+Shift+D", "Alt+M"
 */
function parseCombo(combo: string): {
  ctrl: boolean
  cmd: boolean
  shift: boolean
  alt: boolean
  key: string
} {
  const parts = combo.split("+").map((p) => p.trim().toLowerCase())
  const parsed = {
    ctrl: parts.includes("ctrl"),
    cmd: parts.includes("cmd") || parts.includes("meta"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt"),
    key: parts[parts.length - 1],
  }

  return parsed
}

/**
 * Check if a keyboard event matches the given combo.
 * Works with both Ctrl (Windows) and Cmd (Mac) modifiers.
 */
function matchesCombo(event: KeyboardEvent, combo: string): boolean {
  const parsed = parseCombo(combo)
  const eventKey = event.key.toLowerCase()

  // Check modifiers
  if (parsed.ctrl && !event.ctrlKey) return false
  if (parsed.cmd && !event.metaKey) return false
  if (parsed.shift && !event.shiftKey) return false
  if (parsed.alt && !event.altKey) return false

  // Check main key
  return eventKey === parsed.key || eventKey === parsed.key.toUpperCase()
}

/**
 * Hook for registering keyboard shortcuts.
 * Automatically cleans up on unmount.
 * Respects contentEditable elements by default.
 */
export function useKeyboardShortcut(config: KeyboardShortcutConfig) {
  const {
    combo,
    key,
    onTrigger,
    onKeyPress,
    enabled = true,
    allowInEditableMode = false,
    preventDefault = true,
  } = config
  const shortcut = combo ?? key

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!enabled || !shortcut) return
      // Skip if inside an editable element (unless explicitly allowed)
      if (!allowInEditableMode) {
        const target = event.target as HTMLElement
        if (
          target.contentEditable === "true" ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA"
        ) {
          return
        }
      }

      if (matchesCombo(event, shortcut)) {
        if (preventDefault) event.preventDefault()
        ;(onTrigger ?? onKeyPress)?.()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [shortcut, onTrigger, onKeyPress, enabled, allowInEditableMode, preventDefault])
}

/**
 * Global registry of all keyboard shortcuts for discoverability.
 * Apps can use this to build help menus or onboarding.
 */
type RegisteredShortcut = {
  combo: string
  description: string
}

const shortcutRegistry = new Map<string, RegisteredShortcut>()

export function registerShortcut(
  combo: string,
  config: { description: string }
) {
  shortcutRegistry.set(combo, { combo, description: config.description })
}

export function getRegisteredShortcuts() {
  return Array.from(shortcutRegistry.values())
}

export function clearShortcutRegistry() {
  shortcutRegistry.clear()
}
