/**
 * clipboard.js — Clipboard write utility
 *
 * Provides copyText() for writing strings to the system clipboard.
 * Uses the async Clipboard API when available in a secure context,
 * with a textarea + execCommand fallback for older browsers or
 * insecure contexts (e.g. plain-HTTP dev).
 *
 * Architecture: Pure utility module with no Pinia, Vue, or component
 * dependencies. All functions are stateless.
 */

/**
 * Write text to the system clipboard.
 * @param {string} text - The text to copy
 * @returns {Promise<boolean>} true if the copy succeeded, false otherwise
 */
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // fall through to legacy fallback
    }
  }
  return legacyCopy(text)
}

/**
 * Legacy fallback: hidden textarea + document.execCommand('copy').
 * Works in non-secure contexts and older browsers without the async API.
 */
function legacyCopy(text) {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.top = '-9999px'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(ta)
  return ok
}

export default copyText
