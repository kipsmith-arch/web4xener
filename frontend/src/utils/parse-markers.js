/**
 * Parse `<<cluster:N>>` markers from a text string.
 *
 * @param {string} text - Input text possibly containing cluster markers
 * @returns {Array<{type: string, id: number}>} Array of parsed markers
 *
 * @example
 * parseMarkers('该任务 <<cluster:3>> 显示 T 细胞特征')
 * // => [{type: 'cluster', id: 3}]
 *
 * parseMarkers('cluster <<cluster:0>> 和 <<cluster:5>>')
 * // => [{type: 'cluster', id: 0}, {type: 'cluster', id: 5}]
 *
 * parseMarkers('无标记文本')
 * // => []
 */
const CLUSTER_MARKER_RE = /<<cluster:(\d+)>>/g

export function parseMarkers (text) {
  if (typeof text !== 'string') return []

  const markers = []
  let match
  while ((match = CLUSTER_MARKER_RE.exec(text)) !== null) {
    markers.push({
      type: 'cluster',
      id: Number(match[1])
    })
  }
  return markers
}
