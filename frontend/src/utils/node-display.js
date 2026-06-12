/**
 * 节点展示公共模块 — graph 与 table 两个视图共用，统一节点的颜色 / 半径 / 类型名 /
 * 悬浮 tooltip 的展示风格（spec-node-display-unify）。
 *
 * 设计要点：
 *   - 颜色 / 类型名是单一来源；两视图本就用同一套颜色，集中于此避免再漂移。
 *   - 半径 `getNodeRadius` 按 weight 计算（graph 节点有 weight → 大小随权重变化）；
 *     无 weight（table 的 parseGeneGraphXml 输出丢弃了权重）→ 退回固定值。
 *     代码统一，输出因各自数据而异。
 *   - tooltip 文案统一格式：名称 / 类型 / 权重(有则显) / 相连节点(相连项有权重则附)。
 *   - `createNodeTooltip` 是一个 body 上绝对定位 div 的生命周期控制器，替换两组件各自
 *     重复的 tooltip show/hide/move 代码。
 */
import * as d3 from 'd3'

// 节点类型 → 颜色（gene 浅青 / homolo 橙 / celltype 红）
export const NODE_COLORS = {
  gene: '#A8DADC',
  homolo: '#F4A261',
  celltype: '#E63946',
}

// 节点类型 → 中文展示名
export const TYPE_LABEL = {
  gene: '基因',
  homolo: '同源',
  celltype: '细胞类型',
}

export function getNodeColor(type, fallback = '#2A9D8F') {
  return NODE_COLORS[type] || fallback
}

// 转义注入 tooltip innerHTML 的文本（名称可能含 & < > 等字符），防破版/注入。
function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * 节点半径：有 weight → clamp(weight*30, min, max)（与 graph 既有行为一致）；
 * 无 weight → 固定值 fixed（table 用）。
 * @param {{weight?:number}} node
 * @param {{min?:number, max?:number, fixed?:number}} opts
 */
export function getNodeRadius(node, { min = 5, max = 20, fixed = 20 } = {}) {
  const w = node && node.weight
  if (Number.isFinite(w)) return Math.max(min, Math.min(max, w * 30))
  return fixed
}

/**
 * 统一的 tooltip HTML。两视图都调用：graph 传 weight + 带权重的 related，table 传不带
 * 权重的 related —— 有则显、无则省，格式一致。
 * @param {{label?:string, name?:string, type?:string, weight?:number,
 *          related?:Array<{label:string, weight?:number}>}} node
 */
export function nodeTooltipHtml({ label, name, type, weight, related = [] } = {}) {
  const title = escapeHtml(label || name || '')
  const lines = [`<strong>${title}</strong>`, `类型: ${TYPE_LABEL[type] || escapeHtml(type) || '—'}`]
  if (Number.isFinite(weight)) lines.push(`权重: ${weight.toFixed(3)}`)
  if (related && related.length) {
    const shown = related.slice(0, 8).map(r =>
      Number.isFinite(r.weight) ? `${escapeHtml(r.label)}: ${r.weight.toFixed(3)}` : escapeHtml(r.label)
    )
    const more = related.length > shown.length ? ` …(+${related.length - shown.length})` : ''
    lines.push(`相连(${related.length}): ${shown.join('、')}${more}`)
  } else {
    lines.push('无相连节点')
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
      el = d3.select('body').append('div')
        .attr('class', 'node-display-tooltip')
        .style('position', 'absolute')
        .style('visibility', 'hidden')
        .style('background', 'rgba(0,0,0,0.82)')
        .style('color', '#fff')
        .style('padding', '8px 12px')
        .style('border-radius', '4px')
        .style('font-size', '12px')
        .style('line-height', '1.5')
        .style('max-width', '260px')
        .style('pointer-events', 'none')
        .style('z-index', '3000')
    }
    return el
  }
  return {
    show(event, html) {
      ensure()
        .html(html)
        .style('visibility', 'visible')
        .style('left', (event.pageX + 12) + 'px')
        .style('top', (event.pageY - 10) + 'px')
    },
    move(event) {
      if (el) el.style('left', (event.pageX + 12) + 'px').style('top', (event.pageY - 10) + 'px')
    },
    hide() {
      if (el) el.style('visibility', 'hidden')
    },
    remove() {
      if (el) { el.remove(); el = null }
    },
  }
}
