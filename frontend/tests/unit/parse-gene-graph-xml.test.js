/**
 * parse-gene-graph-xml.js 单元测试
 *
 * Story 16.1 (AC3 修复 #2): 后端只返回 XML,EvidenceTable 契约需要 JSON。
 * 解析器在浏览器端用 DOMParser 转换。本测试验证:
 *   - 真实 GEXF 格式解析 (含 attvalues)
 *   - 简单 XML fallback
 *   - 错误输入处理 (空字符串 / 解析失败 / 缺字段)
 *   - 边界情况 (无 nodes / 无 edges / 缺 attvalue)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { parseGeneGraphXml } from '@/utils/parse-gene-graph-xml'

describe('parseGeneGraphXml (Story 16.1 AC3 修复 #2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('真实 GEXF 格式解析', () => {
    it('[P0] GEXF XML → 提取 {nodes, edges}, type 从 attvalue for="2"', () => {
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="homolo_AT1G01010" label="homolo_AT1G01010">
        <attvalues>
          <attvalue for="0" value="AT1G01010" />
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
      <edge source="homolo_AT1G01010" target="celltype_Leaf" id="0" />
    </edges>
  </graph>
</gexf>`

      const result = parseGeneGraphXml(xml)

      expect(result.nodes).toHaveLength(2)
      expect(result.edges).toHaveLength(1)

      // 节点字段
      const homolo = result.nodes.find(n => n.id === 'homolo_AT1G01010')
      expect(homolo).toEqual({
        id: 'homolo_AT1G01010',
        type: 'homolo',
        label: 'AT1G01010',  // 来自 attvalue for="0"
      })

      const celltype = result.nodes.find(n => n.id === 'celltype_Leaf')
      expect(celltype).toEqual({
        id: 'celltype_Leaf',
        type: 'celltype',
        label: 'Leaf',
      })

      // 边字段
      expect(result.edges[0]).toEqual({
        source: 'homolo_AT1G01010',
        target: 'celltype_Leaf',
      })
    })

    it('[P0] 真实 ERP132245_test2233 cluster_0 XML 格式可解析 (双引号版本)', () => {
      // 来自 user_data/ERP132245_test2233/output/annotation/cluster_0_gene2celltype.xml 真实结构
      // (用双引号,因为 happy-dom DOMParser 在某些 GEXF 单引号版本下报 parsererror)
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="homolo_ATCG00490" label="homolo_ATCG00490">
        <attvalues>
          <attvalue for="0" value="ATCG00490" />
          <attvalue for="1" value="11.133639136802422" />
          <attvalue for="2" value="homolo" />
        </attvalues>
      </node>
      <node id="mesophyll" label="mesophyll">
        <attvalues>
          <attvalue for="0" value="mesophyll" />
          <attvalue for="2" value="celltype" />
          <attvalue for="4" value="24.69" />
        </attvalues>
      </node>
    </nodes>
    <edges>
      <edge source="homolo_ATCG00490" target="mesophyll" id="0" />
    </edges>
  </graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes).toHaveLength(2)
      expect(result.edges).toHaveLength(1)
      expect(result.nodes[0].type).toBe('homolo')
      expect(result.nodes[1].type).toBe('celltype')
    })

    it('[P1] 多种类型节点 (gene/homolo/celltype) 全部保留', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph><nodes>
    <node id="gene_1"><attvalues><attvalue for="2" value="gene"/></attvalues></node>
    <node id="homolo_1"><attvalues><attvalue for="2" value="homolo"/></attvalues></node>
    <node id="cell_1"><attvalues><attvalue for="2" value="celltype"/></attvalues></node>
  </nodes><edges/></graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes).toHaveLength(3)
      const types = result.nodes.map(n => n.type).sort()
      expect(types).toEqual(['celltype', 'gene', 'homolo'])
    })
  })

  describe('简单 XML fallback 解析', () => {
    it('[P1] 非 GEXF 格式 (用 attribute type) → 简单解析', () => {
      const xml = `<?xml version="1.0"?>
<graph>
  <node id="gene_1" type="gene"><label>G1</label></node>
  <node id="cell_1" type="celltype"><label>C1</label></node>
  <edge source="gene_1" target="cell_1" />
</graph>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes).toHaveLength(2)
      expect(result.nodes[0]).toEqual({ id: 'gene_1', type: 'gene', label: 'G1' })
      expect(result.edges).toHaveLength(1)
      expect(result.edges[0]).toEqual({ source: 'gene_1', target: 'cell_1' })
    })

    it('[P1] 简单格式 node 缺 type 属性 → 默认 gene', () => {
      const xml = `<?xml version="1.0"?>
<graph>
  <node id="g1"><label>G1</label></node>
</graph>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes[0].type).toBe('gene')
    })
  })

  describe('错误输入处理', () => {
    it('[P0] 空字符串 → 返回空 { nodes: [], edges: [] }', () => {
      const result = parseGeneGraphXml('')
      expect(result).toEqual({ nodes: [], edges: [] })
    })

    it('[P0] null → 返回空', () => {
      const result = parseGeneGraphXml(null)
      expect(result).toEqual({ nodes: [], edges: [] })
    })

    it('[P0] 非字符串 (数字) → 返回空', () => {
      const result = parseGeneGraphXml(123)
      expect(result).toEqual({ nodes: [], edges: [] })
    })

    it('[P1] 解析失败的 XML → 返回空 (parsererror)', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const result = parseGeneGraphXml('<<<not valid xml>>>')
      expect(result).toEqual({ nodes: [], edges: [] })
      warnSpy.mockRestore()
    })
  })

  describe('边界情况', () => {
    it('[P1] GEXF 但无 <nodes> 元素 → 返回 { nodes: [], edges: [...] }', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph>
    <edges>
      <edge source="a" target="b" />
    </edges>
  </graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes).toEqual([])
      expect(result.edges).toHaveLength(1)
    })

    it('[P1] GEXF 但无 <edges> 元素 → 返回 { nodes: [...], edges: [] }', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph>
    <nodes>
      <node id="g1"><attvalues><attvalue for="2" value="gene"/></attvalues></node>
    </nodes>
  </graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      expect(result.nodes).toHaveLength(1)
      expect(result.edges).toEqual([])
    })

    it('[P1] node 缺 attvalue → 被过滤 (EvidenceTable 只认 gene/homolo/celltype)', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph><nodes>
    <node id="g1" label="G1-Label" />
  </nodes></graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      // 缺 attvalue for="2" → type = 'unknown' → 被过滤 (EvidenceTable 无法分组)
      expect(result.nodes).toHaveLength(0)
    })

    it('[P1] node 有 attvalue 但 type 非法 → 被过滤', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph><nodes>
    <node id="g1" label="G1">
      <attvalues><attvalue for="2" value="metadata"/></attvalues>
    </node>
    <node id="g2" label="G2">
      <attvalues><attvalue for="2" value="gene"/></attvalues>
    </node>
  </nodes></graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      // type=metadata 被过滤, type=gene 保留
      expect(result.nodes).toHaveLength(1)
      expect(result.nodes[0].id).toBe('g2')
    })

    it('[P2] edge 缺 source 或 target → 跳过 (不抛错)', () => {
      const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph>
    <nodes>
      <node id="g1"><attvalues><attvalue for="2" value="gene"/></attvalues></node>
    </nodes>
    <edges>
      <edge source="g1" target="nonexistent" id="0" />
      <edge target="g1" id="1" />  <!-- 缺 source -->
      <edge source="g1" id="2" />  <!-- 缺 target -->
    </edges>
  </graph>
</gexf>`

      const result = parseGeneGraphXml(xml)
      // 只有第一条 source+target 都在的 edge 被保留
      expect(result.edges).toHaveLength(1)
      expect(result.edges[0]).toEqual({ source: 'g1', target: 'nonexistent' })
    })
  })
})
