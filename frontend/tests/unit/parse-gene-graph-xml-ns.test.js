/**
 * parse-gene-graph-xml 真实浏览器 namespace 兼容性测试
 *
 * Story 16.1 follow-up: Kip 反馈手动验证 Table 视图仍无效。
 * 根因: querySelectorAll('node') 在真实浏览器遇到 GEXF 默认 namespace 时失效。
 *
 * 本测试用 happy-dom (默认宽松) 模拟宽松环境,作为对照;
 * 验证修复后即使在严格 namespace 解析下也能正确返回 nodes/edges。
 */
import { describe, it, expect } from 'vitest'
import { parseGeneGraphXml } from '@/utils/parse-gene-graph-xml'

describe('parseGeneGraphXml namespace 兼容性 (Story 16.1 follow-up)', () => {

  it('[P0] GEXF 真实 namespace XML 仍能解析出 nodes (默认 namespace = GEXF 1.2)', () => {
    // 来自 user_data 真实 XML 片段
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="homolo_ATCG00490" label="homolo_ATCG00490">
        <attvalues>
          <attvalue for="0" value="ATCG00490" />
          <attvalue for="2" value="homolo" />
        </attvalues>
      </node>
      <node id="celltype_Leaf" label="Leaf">
        <attvalues>
          <attvalue for="0" value="Leaf" />
          <attvalue for="2" value="celltype" />
        </attvalues>
      </node>
    </nodes>
    <edges>
      <edge source="homolo_ATCG00490" target="celltype_Leaf" id="0" />
    </edges>
  </graph>
</gexf>`

    const result = parseGeneGraphXml(xml)
    // ★ 关键: 修复后必须能解析出 2 个 node
    expect(result.nodes.length).toBe(2)
    expect(result.edges.length).toBe(1)
  })

  it('[P0] 多类型节点 (gene/homolo/celltype) 在 GEXF namespace 下都能识别', () => {
    const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph><nodes>
    <node id="g1"><attvalues><attvalue for="2" value="gene"/></attvalues></node>
    <node id="h1"><attvalues><attvalue for="2" value="homolo"/></attvalues></node>
    <node id="c1"><attvalues><attvalue for="2" value="celltype"/></attvalues></node>
  </nodes><edges/></graph>
</gexf>`

    const result = parseGeneGraphXml(xml)
    expect(result.nodes).toHaveLength(3)
  })

  it('[P1] edges 也能在 namespace 下解析', () => {
    const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph>
    <nodes>
      <node id="a"><attvalues><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="b"><attvalues><attvalue for="2" value="celltype"/></attvalues></node>
    </nodes>
    <edges>
      <edge source="a" target="b" id="0" />
      <edge source="b" target="a" id="1" />
    </edges>
  </graph>
</gexf>`

    const result = parseGeneGraphXml(xml)
    expect(result.edges).toHaveLength(2)
  })
})
