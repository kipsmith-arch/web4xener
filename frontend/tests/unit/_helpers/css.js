/**
 * extractBlock — return the body of the first `header { ... }` block in a
 * CSS source string, balancing braces. Robust to indentation and nested
 * blocks, and returns null when the header is absent. Used by the
 * mobile-adaptation unit tests (happy-dom does not apply media queries).
 */
export function extractBlock(src, header) {
  const marker = `${header} {`
  const start = src.indexOf(marker)
  if (start === -1) return null
  let depth = 0
  let i = start + marker.length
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
