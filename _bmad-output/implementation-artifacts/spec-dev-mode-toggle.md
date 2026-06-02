---
title: 'DEV_MODE 开发模式开关'
type: 'feature'
created: '2026-05-26'
status: 'done'
context: []
baseline_commit: '1cae2ba'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 开发与测试过程中每次都需要真实邮箱接收验证码、受并发限制干扰，降低了调试效率。需要一个开发模式统一绕过这些生产环境约束。

**Approach:** 在集中配置中新增 `DEV_MODE` 布尔开关（默认关闭），开启后：1) 不发送真实 SMTP 邮件，仅日志记录；2) 验证码固定为 `000000`；3) 跳过所有 IP 并发限制。

## Boundaries & Constraints

**Always:** DEV_MODE 默认 False，绝不改变生产行为。所有改动集中在三个注入点（邮件发送、验证码生成、并发限制器），不做全局性重构。

**Ask First:** 无 — 实现路径明确。

**Never:** 不引入独立的 "测试模式" 配置层次结构。不修改现有 .env 示例之外的任何生产配置。不改变 Redis/PostgreSQL 连接逻辑。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| DEV_MODE=true 下发送验证码 | email=any@test.com | 不调用 SMTP，日志记录 "DEV_MODE: skip sending code {code} to {email}"，正常返回成功 | N/A |
| DEV_MODE=true 下登录 | code=000000 | verify_code 比对通过，签发 JWT | 非 000000 的 code 仍正常失败 |
| DEV_MODE=true 下并发请求 | 同 IP 超出 api_concurrency 限制 | 信号量检查跳过，请求正常处理 | N/A |
| DEV_MODE=false (默认) | 任何请求 | 行为不变，不触及任何生产路径 | 不变 |

</frozen-after-approval>

## Code Map

- `backend/core/config.py` — Settings 类，新增 dev_mode 字段
- `backend/services/email_service.py` — send_verification_code/send_custom_email 加 DEV_MODE 短路
- `backend/services/user_service.py` — generate_code 在 DEV_MODE 下返回 "000000"
- `backend/middleware/rate_limit.py` — concurrency_limit 上下文管理器加 DEV_MODE 跳过

## Tasks & Acceptance

**Execution:**
- [x] `backend/core/config.py` — 在 Settings 类追加 `dev_mode: bool = False`
- [x] `backend/services/email_service.py` — `send_verification_code` 和 `send_custom_email` 开头检查 settings.dev_mode，为 True 时 log 并直接返回
- [x] `backend/services/user_service.py` — `generate_code()` 开头检查 settings.dev_mode，为 True 时返回 "000000"
- [x] `backend/middleware/rate_limit.py` — `concurrency_limit()` 开头检查 settings.dev_mode，为 True 时 yield 并 return

**Acceptance Criteria:**
- Given DEV_MODE=true，when 调用 POST /api/auth/send-code，then 不发送 SMTP 邮件，返回 `{success: true}`
- Given DEV_MODE=true，when 调用 POST /api/auth/login 且 code=000000，then 登录成功，签发 JWT
- Given DEV_MODE=true，when 同一 IP 发送超过 api_concurrency 个并发请求，then 所有请求正常处理（不返回 429）
- Given DEV_MODE=false（默认），when 执行任意上述操作，then 行为与修改前完全一致

## Spec Change Log

## Design Notes

各注入点均使用 `from backend.core.config import settings` 后的 `settings.dev_mode` 判断，保持与项目现有配置访问模式一致。

## Verification

**Commands:**
- `grep -r "dev_mode" backend/ --include="*.py"` — 确认 4 个文件都引用了配置字段
- `pytest backend/tests/ -v -x` — 确认现有测试全部通过，无回归

## Suggested Review Order

**配置注入点（入口）**

- 集中配置新增 dev_mode 布尔开关，默认 False，不改动生产行为
  [`config.py:80`](../../backend/core/config.py#L80)

**邮件跳过**

- 发送验证码时检测 dev_mode，跳过 SMTP 仅日志
  [`email_service.py:51`](../../backend/services/email_service.py#L51)
- 发送自定义邮件（如过期通知）时同样跳过 SMTP
  [`email_service.py:66`](../../backend/services/email_service.py#L66)

**验证码固定**

- 验证码生成时检测 dev_mode，固定返回 "000000"
  [`user_service.py:68`](../../backend/services/user_service.py#L68)

**并发限制跳过**

- IP 并发限制上下文管理器检测 dev_mode，直接放行
  [`rate_limit.py:50`](../../backend/middleware/rate_limit.py#L50)

**测试适配**

- 邮件服务测试 mock 显式设置 dev_mode=False 避免 MagicMock 误触发
  [`test_email_service.py:9`](../../backend/tests/test_email_service.py#L9)
- 清理服务测试 mock 同样显式设置
  [`test_cleanup_service.py:490`](../../backend/tests/test_cleanup_service.py#L490)
