/**
 * Node display module — shared by graph and table views; centralises node
 * colour, radius, type name, and tooltip rendering (spec-node-display-unify).
 *
 * Design notes:
 *   - Colour and type label are single-sourced; both views already used the
 *     same colour palette, consolidating here prevents drift.
 *   - Radius `getNodeRadius` scales with weight (graph nodes have weight →
 *     size varies); table's parseGeneGraphXml drops weight, so it falls
 *     back to a fixed radius. One code path, two outputs.
 *   - Tooltip text unified: name / type / weight (if present) / related
 *     (with weight appended when present on each entry).
 *   - `createNodeTooltip` is a lifecycle controller for an absolutely-
 *     positioned div on <body>, replacing the duplicated show/hide/move
 *     code that used to live in both views.
 *
 * Spec 1C: type label + tooltip text migrated to i18n (nodeDisplay.*).
 * TYPE_LABEL was previously a const map of Chinese strings; now read from
 * the i18n singleton at call time so locale switches (en-US ⇄ zh-CN)
 * take effect on the next tooltip render. Callers (GeneCelltypeGraph +
 * EvidenceTable) invoke `nodeTooltipHtml(...)` as before — only the
 * internals changed.
 */
import { select } from 'd3'
import i18n from '@/i18n'

// Node type → colour (harmonised with Direction A palette)
export const NODE_COLORS = {
  gene: '#7FC8C9',
  homolo: '#F59E0B',
  celltype: '#E63946',
}

// Node type → localised display name. Reads from i18n at call time so the
// tooltip reflects the current locale (en-US shows "Gene", zh-CN shows
// "基因", etc.). Falls back to the raw type string when the type isn't in
// the catalog (vue-i18n returns the key path itself on miss, so we detect
// that and substitute the input), then to the configured empty placeholder.
export function getTypeLabel(type) {
  const t = i18n.global.t
  const key = `nodeDisplay.typeLabels.${type}`
  const label = t(key)
  if (label && label !== key) return label
  return type || t('nodeDisplay.empty')
}

export function getNodeColor(type, fallback = '#0D7377') {
  return NODE_COLORS[type] || fallback
}

// Escape text injected into tooltip innerHTML (names may contain & < >),
// both for layout integrity and XSS hardening.
export function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Node radius: with weight → clamp(weight*30, min, max) (matches graph's
 * existing behaviour); without weight → fixed value (used by table).
 * @param {{weight?:number}} node
 * @param {{min?:number, max?:number, fixed?:number}} opts
 */
export function getNodeRadius(node, { min = 4, max = 12, fixed = 12 } = {}) {
  const w = node && node.weight
  if (Number.isFinite(w)) return Math.max(min, Math.min(max, w * 20))
  return fixed
}

/**
 * Unified tooltip HTML. Both views call this: graph passes weight + related
 * with weight, table passes weightless related — show when present,
 * omit when absent, same format.
 * @param {{label?:string, name?:string, type?:string, weight?:number,
 *          related?:Array<{label:string, weight?:number}>}} node
 */
export function nodeTooltipHtml({ label, name, type, weight, related = [] } = {}) {
  const t = i18n.global.t
  const title = escapeHtml(label || name || '')
  const typeDisplay = getTypeLabel(type) || escapeHtml(type) || t('nodeDisplay.empty')
  const lines = [`<strong>${title}</strong>`, `${t('nodeDisplay.typeLabel')}: ${typeDisplay}`]
  if (Number.isFinite(weight)) lines.push(`${t('nodeDisplay.weightLabel')}: ${weight.toFixed(3)}`)
  if (related && related.length) {
    const shown = related.slice(0, 8).map(r =>
      Number.isFinite(r.weight) ? `${escapeHtml(r.label)}: ${r.weight.toFixed(3)}` : escapeHtml(r.label)
    )
    const more = related.length > shown.length ? ` …(+${related.length - shown.length})` : ''
    lines.push(`${t('nodeDisplay.related')}(${related.length}): ${shown.join(', ')}${more}`)
  } else {
    lines.push(t('nodeDisplay.noRelated'))
  }
  return lines.join('<br>')
}

/**
 * Tooltip 控制器：在 <body> 上挂一个绝对定位 div，提供 show/move/hide/remove。
 * 两视图各自持有一个实例，组件卸载时 remove() 防泄漏。
 */
export function createNodeTooltip() {
  let el = null
  function ensure() {
    if (!el) {
      el = select('body').append('div')
        .attr('class', 'node-display-tooltip')
        .style('position', 'absolute')
        .style('visibility', 'hidden')
        .style('background', '#0F172A')
        .style('color', '#fff')
        .style('padding', '8px 12px')
        .style('border-radius', '6px')
        .style('font-size', 'var(--font-size-xs, 12px)')
        .style('line-height', '1.5')
        .style('max-width', '260px')
        .style('pointer-events', 'none')
        .style('z-index', '3000')
    }
    return el
  }
  // Clamp the tooltip inside the viewport (24.0 review deferred: pageX+12 /
  // pageY-10 overflowed the right/bottom edge on tap + mobile). Measure the
  // rendered box after content is set, then pull back any overflow.
  function position(x, y) {
    const node = el.node()
    if (!node) return { left: x + 12, top: y - 10 }
    const tw = node.offsetWidth
    const th = node.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    let left = x + 12
    let top = y - 10
    if (left + tw > vw) left = Math.max(0, vw - tw - 8)
    if (top + th > vh) top = Math.max(0, vh - th - 8)
    if (top < 0) top = 0
    return { left, top }
  }
  return {
    show(event, html) {
      ensure().html(html).style('visibility', 'visible')
      const p = position(event.pageX, event.pageY)
      el.style('left', p.left + 'px').style('top', p.top + 'px')
    },
    move(event) {
      if (el) {
        const p = position(event.pageX, event.pageY)
        el.style('left', p.left + 'px').style('top', p.top + 'px')
      }
    },
    hide() {
      if (el) el.style('visibility', 'hidden')
    },
    remove() {
      if (el) { el.remove(); el = null }
    },
  }
}
