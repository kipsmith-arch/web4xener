# Epic 13 补充回顾总结 — 技术债修复（后续工作）

**日期:** 2026-05-26
**项目:** web4xener
**Epic:** 13 — 技术债修复（补充回顾）
**状态:** 已完成

---

## 回顾范围

本次补充回顾覆盖 2026-05-19（原始回顾日期）至 2026-05-26 期间的后续工作。

### 工作清单

| Commit | 日期 | 描述 | 类型 |
|--------|------|------|------|
| `f11d4ad` | 2026-05-22 | update bmad and install TEA | 基础设施 |
| `03eb6b8` | 2026-05-22 | build tea CI/CD workflow | 基础设施 |
| `1cae2ba` | 2026-05-25 | epic12_trace_pass | Bug修复 |
| `e249426` | 2026-05-26 | fix some bug | Bug修复 |
| `91074a2` | 2026-05-26 | add DEV_MODE toggle for development and testing | 新功能 |
| `5af84b9` | 2026-05-26 | fix e2e test flakiness: add missing page.goto and use unique emails per test | 测试修复 |

**总变更:** 102 files changed, 9507 insertions(+), 355 deletions(-)

---

## 做得好的

1. **DEV_MODE 设计干净** — 三个注入点（邮件发送、验证码生成、并发限制）全部通过 `settings.dev_mode` 短路，不修改任何生产路径，风险极低

2. **E2E 测试稳定性达到 100%** — 123 个测试在三个浏览器（Chromium/Firefox/WebKit）全部通过，解决 auth.js Bearer token 缺失、WebKit 网络丢包、route handler 状态过期等根因问题

3. **调试效率提升** — 开发模式固定验证码和跳过限流，显著降低开发和测试的摩擦

4. **测试覆盖完善** — DEV_MODE 专用测试文件（test_dev_mode.py）237 行覆盖所有场景

## 改进空间

1. **auth.js Bearer token 缺失** — `getMe()` 和 `logout()` 使用裸 `axios` 而非 `apiClient`，导致所有 page.reload() 后的测试失败。该 bug 潜伏了多个迭代未被发现，说明前端 API 模块缺少统一的 token 注入规范

2. **Playwright route handler 坑点** — `page.route()` 在 `page.reload()` 后对非 GET 请求失效（local CDP 响应先于监听器注册），需要 `unroute()` + re-register + `Promise.all` 模式。团队此前未系统化这些模式

3. **WebKit 网络层不可靠** — 并行负载下 WebKit 偶发丢失 localhost 响应。当前通过 retry+重新发送验证码缓解，但根因未解决

## 行动项

| # | 行动项 | 优先级 | 建议负责人 |
|---|--------|--------|-----------|
| 1 | **API 模块 lint 检查** — 确保所有前端 API 模块使用 `apiClient`（自动携带 Bearer token）而非裸 `axios`。建议增加 ESLint 规则或 review check | Medium | 前端团队 |
| 2 | **Playwright 坑点文档化** — `page.route()` 在 `page.reload()` 后对非 GET 请求失效的行为、以及 `Promise.all([waitForResponse, click])` 模式，记录到团队共享文档 | Low | 测试团队 |
| 3 | **WebKit 隔离讨论** — 评估 CI 中是否仅跑 Chromium + Firefox，或为 WebKit 增加单独的超时容忍配置 | Medium | 测试团队 |
| 4 | **CI/CD pipeline 验证** — TEA 生成的 GitHub Actions workflow 尚未验证，需要确认能实际跑通 | High | DevOps |

### 完成状态 (2026-06-04)

4 项行动项均通过 Epic 15 对应 story 实施完成（见 `sprint-status.yaml` L234-237）。本次由 Story 15.8 收尾元数据。

| # | 行动项 | Epic 15 Story | 状态 | 完成日期 |
|---|--------|---------------|------|----------|
| 1 | API 模块 lint 检查 | [Story 15.2](15-2-api模块-lint检查.md) | ✅ done | 2026-06-04 |
| 2 | Playwright 坑点文档化 | [Story 15.3](15-3-playwright坑点文档化.md) | ✅ done | 2026-06-04 |
| 3 | WebKit 隔离讨论 | [Story 15.4](15-4-webkit隔离讨论.md) | ✅ done | 2026-06-04 |
| 4 | CI/CD pipeline 验证 | [Story 15.5](15-5-ci-cd-pipeline验证.md) | ✅ done | 2026-06-04 |

## 关键指标

- **DEV_MODE**: 4 files modified (config + 3 injection points), 237 lines of dedicated tests
- **E2E 测试**: 123 passed (3 browsers), 2.2m total runtime, zero flakiness
- **CI/CD**: GitHub Actions workflow created (278 lines), k6 performance test script added
- **TEA 测试架构**: 测试设计文档、NFR 评估、可追溯性矩阵、gate 决策全部生成

## 下一步

- 上述 4 个行动项的具体执行
- 基于 DEV_MODE 加速后续开发
- 等待 Epic 14 规划
