---
stepsCompleted: ['step-01-load-context', 'step-02-define-thresholds', 'step-03-gather-evidence', 'step-04e-aggregate-nfr', 'step-05-generate-report']
lastStep: 'step-05-generate-report'
lastSaved: '2026-05-30'
workflowType: 'testarch-nfr-assess'
inputDocuments:
  - 'frontend/src/components/result/FloatingPanel.vue'
  - '_bmad-output/test-artifacts/test-design/test-design-epic-14.md'
---

# NFR Evidence Audit - Story 14.8

**Date:** 2026-05-30
**Story:** 14.8 (FloatingPanel 拖拽与折叠动画性能)
**Overall Status:** CONCERNS ⚠️

---

## Executive Summary

**Assessment:** 1 PASS, 3 CONCERNS, 0 FAIL

**Blockers:** 0

**High Priority Issues:** 1 — 拖拽事件无节流（mousemove 每帧触发 panelX/Y 更新），大数据集场景可能卡顿

**Recommendation:** 添加 drag 事件节流（16ms / 60fps），验证 panelX/Y 赋值不超过 60fps；确认 `transition: width 0.3s` 折叠动画流畅

---

## NFR Focus Area Assessment

### 1. Drag Performance (拖拽性能)

| Criteria | Status | Details |
|----------|--------|---------|
| **Mousemove 监听 document** | ✅ PASS | `document.addEventListener('mousemove', onDrag)` |
| **Touch 支持** | ✅ PASS | `document.addEventListener('touchmove', onDrag)` |
| **isDragging 保护** | ✅ PASS | `onDrag` 开头 `if (!isDragging) return` |
| **Bounds 检查** | ✅ PASS | `Math.max(0, dragPanelStart + delta)` 防止负坐标 |
| **每帧 panelX/Y 更新** | ⚠️ CONCERNS | 无 requestAnimationFrame 或节流，mousemove 每帧触发两次赋值 |
| **StopDrag Cleanup** | ✅ PASS | `onUnmounted stopDrag()` 移除所有监听器 |

**Evidence:**
- `FloatingPanel.vue:346-363` — `startDrag()` 注册 document 级事件监听
- `FloatingPanel.vue:365-376` — `onDrag()` 计算 delta 并更新 panelX/panelY
- `FloatingPanel.vue:378-384` — `stopDrag()` 移除监听器
- `FloatingPanel.vue:483-485` — `onUnmounted stopDrag()` cleanup

**Findings:**
- ⚠️ **无拖拽节流**: `onDrag` 直接赋值 `panelX/Y`，无 rAF/节流，高频 mousemove 可能触发过多 Vue 响应更新
- ⚠️ **Touch 无预压**: touchstart 同 mousemove 未使用 preventDefault，默认行为可能干扰
- ✅ **Bounds 保护**: `Math.max(0, ...)` 防止 panel 拖出视口
- ✅ **Cleanup 完整**: `onUnmounted` 正确清理 document 监听器，避免内存泄漏

---

### 2. Collapse Animation Smoothness (折叠动画流畅性)

| Criteria | Status | Details |
|----------|--------|---------|
| **CSS Transition 声明** | ✅ PASS | `transition: width 0.3s` |
| **v-show 控制** | ⚠️ CONCERNS | `v-show="!isCollapsed"` 控制内容显示，collapse 仅隐藏内容无高度动画 |
| **Panel 高度计算** | ⚠️ CONCERNS | `max-height: calc(100vh - 120px)`，折叠时高度不变 |
| **动画时长 300ms** | ⚠️ CONCERNS | 0.3s 配置存在，但无实际帧率测量 |
| **GPU 加速属性** | ⚠️ CONCERNS | 未使用 `will-change: width`，transform，opacity 优化 |

**Evidence:** `FloatingPanel.vue:498` — `transition: width 0.3s`, `FloatingPanel.vue:27` — `v-show="!isCollapsed"`, `FloatingPanel.vue:492` — `max-height: calc(100vh - 120px)`

**Findings:**
- ⚠️ **v-show vs v-if**: 使用 `v-show` 保持 DOM 存在，内容隐藏；折叠按钮只切换 `isCollapsed`，内容区域高度不变
- ⚠️ **宽度动画问题**: `width: 280px` 固定宽度 + `transition: width 0.3s`，但宽度本身不变，collapse 视觉反馈可能不直观
- ⚠️ **无高度动画**: panel 折叠时高度不变，视觉上只是内容隐藏，无 height transition
- ⚠️ **未使用 GPU 加速**: 可考虑 `transform: scaleY()` 替代 `height` 动画（但当前无 height 动画）

---

### 3. Touch Support & Mobile Drag (触控支持)

| Criteria | Status | Details |
|----------|--------|---------|
| **Touchstart 监听** | ✅ PASS | `@touchstart="startDrag"` in template |
| **Touchmove/Touchend Cleanup** | ✅ PASS | `stopDrag()` 同时清理 touchmove/touchend |
| **ClientX/Y 计算一致** | ✅ PASS | `e.touches ? e.touches[0].clientX : e.clientX` 统一处理 |
| **isCollapsed 阻止拖拽** | ✅ PASS | `if (isCollapsed) return` |

**Evidence:** `FloatingPanel.vue:346-363` — touch 事件处理

**Findings:**
- ✅ **Touch 支持完整**: 移动端可正常拖拽
- ⚠️ **无双指缩放**: panel 拖拽不涉及缩放，但移动端 scroll 冲突可能存在

---

## Findings Summary

| Category | Criteria Met | PASS | CONCERNS | FAIL | Overall Status |
|----------|------------|------|----------|------|----------------|
| 1. Testability & Automation | 0/3 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 2. Test Data Strategy | 0/2 | 0 | 0 | 0 | N/A |
| 3. Scalability & Availability | 1/4 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 4. Disaster Recovery | 0/2 | 0 | 0 | 0 | N/A |
| 5. Security | 0/2 | 0 | 0 | 0 | N/A |
| 6. Monitorability/Debuggability/Manageability | 1/4 | 0 | 1 | 0 | ⚠️ CONCERNS |
| 7. QoS/QoE | 1/4 | 0 | 2 | 0 | ⚠️ CONCERNS |
| 8. Deployability | 0/2 | 0 | 0 | 0 | N/A |
| **Total** | **3/23** | **1** | **5** | **0** | **⚠️ CONCERNS** |

---

## Gate YAML Snippet

```yaml
nfr_assessment:
  date: '2026-05-30'
  story_id: '14.8'
  feature_name: 'FloatingPanel 拖拽与折叠动画性能'
  adr_checklist_score: '3/23'
  categories:
    testability_automation: 'CONCERNS'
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
    - '添加 drag 事件节流：throttle(onDrag, 16) 确保 panelX/Y 更新不超过 60fps'
    - '优化折叠动画：使用 v-if + height transition 或 transform: scaleY() 实现真正折叠效果'
    - '添加 will-change: width 属性触发 GPU 加速'
    - '补充拖拽帧率 E2E 测试（60fps 目标）'
```

---

## Recommended Actions

### Immediate (Before Release) - HIGH PRIORITY

1. **添加拖拽事件节流** - HIGH PRIORITY - 0.5h
   - `onDrag` 添加 `throttle(onDrag, 16)` 保证不超过 60fps
   - 或使用 `requestAnimationFrame` 包装 panelX/Y 赋值

### Short-term (Next Milestone) - MEDIUM

2. **优化折叠动画** - MEDIUM - 1h
   - 评估是否需要 height transition（当前只有 v-show，内容高度不变）
   - 可考虑 `max-height` transition 或 `transform: scaleY()`

3. **添加 GPU 加速** - MEDIUM - 0.5h
   - `will-change: width, transform` 提示浏览器提前优化
   - 验证折叠动画帧率 > 30fps

4. **补充拖拽帧率 E2E 测试** - MEDIUM - 1h
   - 使用 Playwright 模拟拖拽，验证无卡顿

---

## Evidence Gaps

- [ ] **拖拽帧率测量** — 无 `performance.now()` 或 Playwright 测量实际拖拽 FPS
- [ ] **折叠动画帧率测量** — 无 CSS transition 实际帧率测量
- [ ] **GPU 加速效果验证** — 未使用 `will-change`，无性能对比数据
- [ ] **Mobile 拖拽测试** — 无 Touch 场景 E2E 测试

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

- If CONCERNS ⚠️: 添加拖拽事件节流，优化折叠动画实现
- 补充拖拽帧率 E2E 测试

**Generated:** 2026-05-30
**Workflow:** testarch-nfr v5.0

<!-- Powered by BMAD-CORE™ -->
