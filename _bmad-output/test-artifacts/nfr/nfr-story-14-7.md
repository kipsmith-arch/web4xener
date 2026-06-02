---
stepsCompleted: ['step-01-load-context', 'step-02-define-thresholds', 'step-03-gather-evidence', 'step-04e-aggregate-nfr', 'step-05-generate-report']
lastStep: 'step-05-generate-report'
lastSaved: '2026-05-30'
workflowType: 'testarch-nfr-assess'
inputDocuments:
  - 'frontend/src/components/result/EvidenceTable.vue'
  - '_bmad-output/test-artifacts/test-design/test-design-epic-14.md'
---

# NFR Evidence Audit - Story 14.7

**Date:** 2026-05-30
**Story:** 14.7 (EvidenceTable D3 渲染性能)
**Overall Status:** CONCERNS ⚠️

---

## Executive Summary

**Assessment:** 2 PASS, 2 CONCERNS, 0 FAIL

**Blockers:** 0

**High Priority Issues:** 1 — D3 SVG 渲染复杂图（100+ 节点）无性能基准数据

**Recommendation:** 补充 EvidenceTable 复杂图性能基准测试，验证 100+ 节点 SVG 渲染时间 < 500ms，hover 交互响应 < 100ms

---

## NFR Focus Area Assessment

### 1. D3 SVG Rendering Performance (D3 SVG 渲染性能)

| Criteria | Status | Details |
|----------|--------|---------|
| **SVG 而非 Canvas** | ⚠️ CONCERNS | 使用 SVG 渲染 graph，非 Canvas，在 100+ 节点时性能下降 |
| **固定列布局算法** | ✅ PASS | 三列布局（gene 15%, homolo 50%, celltype 82%），无强制重排 |
| **D3 Selection 管理 DOM** | ✅ PASS | `d3.select(svg).selectAll('*').remove()` 完整清空 |
| **节点/连线渲染** | ✅ PASS | D3 data binding 正确，links 使用 quadratic curve |
| **100+ 节点性能** | ⚠️ CONCERNS | 无实际性能测量，无法验证大规模 graph 渲染时间 |

**Evidence:**
- `EvidenceTable.vue:30-34` — `<svg ref="svgRef">` SVG 容器
- `EvidenceTable.vue:63-68` — 列宽比例常量（gene: 0.30, homolo: 0.30, celltype: 0.40）
- `EvidenceTable.vue:99-151` — `buildLayout()` 固定列布局算法
- `EvidenceTable.vue:153-333` — `render()` D3 SVG 渲染逻辑
- `EvidenceTable.vue:209-235` — links 渲染（quadratic curve）

**Findings:**
- ⚠️ **SVG vs Canvas 选择**: SVG 在 100+ 节点时比 Canvas 慢，但代码已针对固定列布局优化（无 force simulation）
- ✅ **无 Force Simulation**: 使用固定列布局算法，避免 O(n²) force 计算，适合大数据集
- ✅ **Curved Links**: quadratic bezier curve 避免直线交叉
- ⚠️ **100+ 节点无测试**: 实际节点数未知（从 API 获取），无性能基准

---

### 2. Hover Interactions & Transitions (悬停交互与过渡)

| Criteria | Status | Details |
|----------|--------|---------|
| **CSS Transition 存在** | ✅ PASS | `.link { transition: stroke-width 0.2s, opacity 0.2s }` |
| **D3 Hover 事件** | ✅ PASS | `nodes.on('mouseenter' / 'mouseleave')` 高亮 path |
| **Path 查找逻辑** | ✅ PASS | `connectedHomolos → connectedCelltypes` 两跳路径高亮 |
| **动画帧率保障** | ⚠️ CONCERNS | 无 `requestAnimationFrame`，纯 CSS transition 无帧率测量 |

**Evidence:** `EvidenceTable.vue:287-323` — hover 高亮逻辑, `EvidenceTable.vue:423-429` — CSS transition 声明

**Findings:**
- ✅ **Hover 路径高亮**: gene → homolo → celltype 两跳高亮，逻辑正确
- ✅ **Node 放大动画**: `r: NODE_RADIUS * 1.2` 视觉反馈清晰
- ⚠️ **无帧率测量**: CSS transition 0.2s 无法测量实际帧率
- ⚠️ **高频 hover 问题**: SVG 节点 hover 时每次触发 D3 event，无 throttle/debounce

---

### 3. ResizeObserver & Re-render (ResizeObserver 与重渲染)

| Criteria | Status | Details |
|----------|--------|---------|
| **ResizeObserver 存在** | ✅ PASS | `new ResizeObserver(() => { if (hasData) nextTick(render) })` |
| **Render 保护** | ✅ PASS | `nextTick(render)` + `hasData.value` 检查 |
| **Cleanup 存在** | ✅ PASS | `onUnmounted cleanup()` 断开 observer |
| **高频 resize 风险** | ⚠️ CONCERNS | 同 UmapCanvas，窗口拖拽无防抖 |

**Evidence:** `EvidenceTable.vue:377-389` — ResizeObserver 注册与清理

**Findings:**
- ⚠️ **ResizeObserver 无防抖**: 与 UmapCanvas 相同问题，快速 resize 触发多次 render()

---

## Findings Summary

| Category | Criteria Met | PASS | CONCERNS | FAIL | Overall Status |
|----------|------------|------|----------|------|----------------|
| 1. Testability & Automation | 1/3 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 2. Test Data Strategy | 1/3 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 3. Scalability & Availability | 2/4 | 1 | 1 | 0 | ⚠️ CONCERNS |
| 4. Disaster Recovery | 0/2 | 0 | 0 | 0 | N/A |
| 5. Security | 0/2 | 0 | 0 | 0 | N/A |
| 6. Monitorability/Debuggability/Manageability | 1/4 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 7. QoS/QoE | 2/4 | 1 | 1 | 0 | ⚠️ CONCERNS |
| 8. Deployability | 0/2 | 0 | 0 | 0 | N/A |
| **Total** | **7/24** | **3** | **5** | **0** | **⚠️ CONCERNS** |

---

## Gate YAML Snippet

```yaml
nfr_assessment:
  date: '2026-05-30'
  story_id: '14.7'
  feature_name: 'EvidenceTable D3 渲染性能'
  adr_checklist_score: '7/24'
  categories:
    testability_automation: 'CONCERNS'
    test_data_strategy: 'CONCERNS'
    scalability_availability: 'CONCERNS'
    monitorability: 'CONCERNS'
    qos_qoe: 'CONCERNS'
  overall_status: 'CONCERNS'
  critical_issues: 0
  high_priority_issues: 1
  concerns: 5
  blockers: false
  quick_wins: 1
  evidence_gaps: 4
  recommendations:
    - '补充 EvidenceTable 复杂图（100+ 节点）性能基准测试'
    - '添加 ResizeObserver debounce(100ms) 避免频繁重渲染'
    - '在 render() 中添加 performance.now() 测量 SVG 渲染时间'
    - '评估将 SVG 渲染替换为 Canvas 渲染（100+ 节点场景）'
```

---

## Recommended Actions

### Immediate (Before Release) - HIGH PRIORITY

1. **补充 EvidenceTable 性能基准测试** - HIGH PRIORITY - 2h
   - 模拟 100 节点 graph，验证 SVG 渲染时间 < 500ms
   - 验证 hover 高亮响应延迟 < 100ms
   - 记录实际 DOM 节点数量

### Short-term (Next Milestone) - MEDIUM

2. **ResizeObserver 添加防抖** - MEDIUM - 0.5h
   - `debounce(ResizeObserver callback, 100)` 同 UmapCanvas

3. **评估 Canvas 降级方案** - MEDIUM - 3h
   - 100+ 节点时考虑 Canvas 渲染降级
   - 保持 SVG 用于小数据集（DOM 可访问性优势）

---

## Evidence Gaps

- [ ] **复杂图渲染时间基准测试** — 无 `performance.now()` 测量 100+ 节点渲染时间
- [ ] **Hover 交互响应延迟测试** — 无实际 hover 响应时间测量
- [ ] **ResizeObserver 防抖** — 与 UmapCanvas 相同问题
- [ ] **Canvas 降级评估** — 无 SVG vs Canvas 性能对比数据

---

## Sign-Off

**NFR Evidence Audit:**

- Overall Status: CONCERNS ⚠️
- Critical Issues: 0
- High Priority Issues: 1
- Concerns: 5
- Evidence Gaps: 4

**Gate Status:** CONCERNS ⚠️

**Next Actions:**

- If CONCERNS ⚠️: 补充复杂图性能基准测试，添加 ResizeObserver debounce
- 评估 Canvas 降级必要性

**Generated:** 2026-05-30
**Workflow:** testarch-nfr v5.0

<!-- Powered by BMAD-CORE™ -->
