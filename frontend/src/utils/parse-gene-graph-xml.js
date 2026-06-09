/**
 * Parse GEXF gene-graph XML to { nodes, edges } format for EvidenceTable.
 *
 * Story 16.1 (AC3 修复 #2): 后端 /api/tasks/{id}/result/gene-graph 端点只返回
 *   FileResponse(application/xml),但 EvidenceTable 契约需要 { nodes, edges } JSON。
 *   本解析器在浏览器端用 DOMParser 转换,保持前端零后端改动。
 *
 * Story 16.1 follow-up (namespace 修复): GEXF XML 用默认 namespace
 *   `xmlns="http://www.gexf.net/1.2draft"`,在真实浏览器中 CSS 选择器
 *   (querySelectorAll) 不识别默认 namespace → 找不到任何 node。
 *   改用 getElementsByTagName (DOM Level 1, 按 local name 匹配) 解决。
 *
 * XML 结构 (GEXF 1.2draft 格式):
 *   <gexf xmlns="http://www.gexf.net/1.2draft">
 *     <graph>
 *       <nodes>
 *         <node id="homolo_X" label="homolo_X">
 *           <attvalues>
 *             <attvalue for="0" value="display name" />  <!-- name -->
 *             <attvalue for="1" value="11.13" />          <!-- weight -->
 *             <attvalue for="2" value="homolo" />        <!-- type: gene|homolo|celltype -->
 *             <attvalue for="4" value="24.69" />          <!-- initial_weight -->
 *           </attvalues>
 *         </node>
 *       </nodes>
 *       <edges>
 *         <edge source="homolo_X" target="celltype_Y" id="0" />
 *       </edges>
 *     </graph>
 *   </gexf>
 *
 * EvidenceTable 期望的格式:
 *   { nodes: [{ id, type, label }], edges: [{ source, target }] }
 *
 * 兼容性:
 *   - 缺 nodes/edges 元素 → 返回 { nodes: [], edges: [] } (非抛错)
 *   - attvalue 缺失 → 用 fallback (id/label/type 默认值)
 *   - 非 GEXF 格式 (无 <gexf> 根) → 尝试简单 fallback
 *   - 解析失败 (parsererror) → 返回空数据 + 警告
 *   - 默认 namespace → 用 getElementsByTagName (local name 匹配,跨 namespace)
 *
 * 注: 浏览器环境依赖,Vitest happy-dom 测试环境也支持 DOMParser。
 */
export function parseGeneGraphXml(xmlString) {
  if (!xmlString || typeof xmlString !== 'string') {
    return { nodes: [], edges: [] }
  }

  let xmlDoc
  try {
    const parser = new DOMParser()
    xmlDoc = parser.parseFromString(xmlString, 'text/xml')
  } catch (err) {
    console.warn('[parseGeneGraphXml] DOMParser threw:', err)
    return { nodes: [], edges: [] }
  }

  // Check for parse errors
  // 注: parsererror 检查用 getElementsByTagName 避免 namespace 问题
  const parserErrors = xmlDoc.getElementsByTagName('parsererror')
  if (parserErrors.length > 0) {
    console.warn('[parseGeneGraphXml] XML parse error, returning empty data')
    return { nodes: [], edges: [] }
  }

  // 用 documentElement.localName 判断根元素 (避免 querySelector namespace 问题)
  const rootLocalName = xmlDoc.documentElement?.localName
  const isGexf = rootLocalName === 'gexf'

  if (isGexf) {
    return parseGexfFormat(xmlDoc)
  }
  return parseSimpleFormat(xmlDoc)
}

/**
 * Parse GEXF format with attribute metadata.
 *
 * 关键: 用 getElementsByTagName (DOM Level 1, 按 local name 匹配),
 *   不用 querySelectorAll (CSS 选择器不识别默认 namespace).
 *
 * @param {Document} xmlDoc
 * @returns {{ nodes: Array, edges: Array }}
 */
function parseGexfFormat(xmlDoc) {
  const nodes = []
  const nodeMap = {}

  // getElementsByTagName 返回 *所有* 局部名为 'node' 的元素,无论 namespace
  const nodeElements = xmlDoc.getElementsByTagName('node')

  for (const node of Array.from(nodeElements)) {
    const id = node.getAttribute('id')
    if (!id) continue

    // attvalue 同样用 getElementsByTagName
    const attvalues = {}
    const attvalueElements = node.getElementsByTagName('attvalue')
    for (const av of Array.from(attvalueElements)) {
      attvalues[av.getAttribute('for')] = av.getAttribute('value')
    }

    // for="0" = name (display), for="2" = type
    const label = attvalues['0'] || node.getAttribute('label') || id
    const type = attvalues['2'] || 'unknown'

    // 跳过 type='unknown' 的节点 (无 attvalue 标记,可能是 metadata 等)
    // 注: EvidenceTable 只展示 gene/homolo/celltype,unknown 会导致分组问题
    if (type !== 'gene' && type !== 'homolo' && type !== 'celltype') {
      continue
    }

    const nodeObj = { id, type, label }
    nodes.push(nodeObj)
    nodeMap[id] = nodeObj
  }

  const edges = []
  const edgeElements = xmlDoc.getElementsByTagName('edge')
  for (const edge of Array.from(edgeElements)) {
    const source = edge.getAttribute('source')
    const target = edge.getAttribute('target')
    if (source && target) {
      edges.push({ source, target })
    }
  }

  return { nodes, edges }
}

/**
 * Fallback parser for non-GEXF XML (e.g., <graph><node id="..." type="..."/></graph>).
 * @param {Document} xmlDoc
 * @returns {{ nodes: Array, edges: Array }}
 */
function parseSimpleFormat(xmlDoc) {
  const nodes = []
  const nodeElements = xmlDoc.getElementsByTagName('node')
  for (const node of Array.from(nodeElements)) {
    const id = node.getAttribute('id') || node.getAttribute('name')
    if (!id) continue
    const type = node.getAttribute('type') || 'gene'
    // 简单格式: label 在子 <label> 元素里
    const labelElements = node.getElementsByTagName('label')
    const label = labelElements.length > 0 ? labelElements[0].textContent : id
    nodes.push({ id, type, label })
  }

  const edges = []
  const edgeElements = xmlDoc.getElementsByTagName('edge')
  for (const edge of Array.from(edgeElements)) {
    const source = edge.getAttribute('source')
    const target = edge.getAttribute('target')
    if (source && target) {
      edges.push({ source, target })
    }
  }

  return { nodes, edges }
}
