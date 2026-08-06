/**
 * extractBlock — return the body of the first `header { ... }` block in a
 * CSS source string, balancing braces. Robust to indentation, nested blocks,
 * and optional whitespace between the header and `{` (so a minifier that
 * rewrites `@media (min-width:768px){` still matches). Returns null when the
 * header is absent. Used by the mobile-adaptation unit tests (happy-dom does
 * not apply media queries).
 */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function extractBlock(src, header) {
  const re = new RegExp(`${escapeRegex(header)}\\s*\\{`)
  const match = re.exec(src)
  if (!match) return null
  let depth = 0
  let i = match.index + match[0].length
  const bodyStart = i
  while (i < src.length) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      if (depth === 0) return src.slice(bodyStart, i)
      depth--
    }
    i++
  }
  return null
}
