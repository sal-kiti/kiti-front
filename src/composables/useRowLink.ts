import { useRouter, type RouteLocationRaw } from 'vue-router'

// Clicks on these keep their own behavior instead of opening the row's link.
const interactiveSelector = 'a, button, input, select, textarea, label, summary, [role="button"]'

/**
 * Lets a whole table row open the row's main link. The link inside the row stays the keyboard and
 * assistive-technology target; clicking elsewhere in the row is a pointer shortcut to it. Clicks on
 * interactive elements and clicks that end a text selection are ignored, and Ctrl, Cmd or Shift
 * opens the link in a new tab as it would on the link itself.
 */
export function useRowLink() {
  const router = useRouter()

  function openRowLink(event: Event, to: RouteLocationRaw) {
    if (event.defaultPrevented) return
    if (event.target instanceof Element && event.target.closest(interactiveSelector)) return
    if (window.getSelection()?.type === 'Range') return
    if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey)) {
      window.open(router.resolve(to).href, '_blank', 'noopener')
      return
    }
    void router.push(to)
  }

  return { openRowLink }
}
