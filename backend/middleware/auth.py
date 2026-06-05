"""认证中间件 — 可选 JWT 解析 + 权限辅导函数"""
import asyncio
import logging
from typing import Optional

import jwt
from fastapi import Depends, Header, HTTPException

from backend.core import database as db_module
from backend.core.config import settings
from backend.models.user import User
from backend.services.task_service import task_service
from backend.services.user_service import user_service

logger = logging.getLogger(__name__)


async def get_current_user(
    authorization: Optional[str] = Header(None),
) -> Optional[User]:
    """可选认证 — 从不返回 401。None = 公共账户。

    认证路径：
      1. 无 Authorization 头 → 返回 None
      2. 无效/过期 JWT → 返回 None（静默降级，不抛异常）
      3. 有效 JWT + 黑名单未命中 → 返回 User
      4. 有效 JWT + 黑名单命中 → 返回 None（已登出）
      5. Redis 不可用 → 跳过黑名单检查，信任 JWT（降级）
    """
    if not authorization or not authorization.startswith("Bearer "):
        return None

    token = authorization[7:]  # 移除 "Bearer " 前缀

    # 1. 解码 JWT
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        return None  # 过期 token → 公共账户
    except jwt.InvalidTokenError:
        return None  # 无效 token → 公共账户

    # 2. 检查 Redis 黑名单（带降级）
    token_hash = user_service.hash_token(token)
    redis_client = db_module.get_redis()

    if redis_client is not None:
        try:
            # 双重超时保护：asyncio.wait_for(1s) + Redis 客户端 socket_timeout(1s)
            # 覆盖 Redis 客户端配置可能被修改的场景
            blacklisted = await asyncio.wait_for(
                redis_client.exists(f"blacklist:{token_hash}"),
                timeout=1.0,
            )
            if blacklisted:
                return None  # 已登出 → 公共账户
        except asyncio.TimeoutError:
            logger.warning("Redis timeout while checking blacklist — skipping")
        except Exception:
            logger.warning("Redis error while checking blacklist — skipping")
    else:
        logger.warning("Redis unavailable — skipping blacklist check")

    # 3. 查询 User（按需创建 DB 会话，避免匿名用户浪费连接）
    user_id = payload.get("user_id")
    if user_id is None:
        return None

    try:
        async with db_module.AsyncSessionLocal() as db:
            user = await db.get(User, user_id)
    except Exception:
        logger.exception("Database error in get_current_user")
        return None

    return user


def require_auth(user: Optional[User]) -> User:
    """要求登录 — 在 handler 内调用。

    典型用法：
        @router.get("/protected")
        async def protected(user: Optional[User] = Depends(get_current_user)):
            require_auth(user)
            ...
    """
    if user is None:
        raise HTTPException(status_code=401, detail="请先登录")
    return user


def require_owner(task, user: Optional[User]) -> None:
    """要求所有权 — 在 handler 内调用（PATCH/DELETE 等修改端点）。

    典型用法：
        @router.patch("/tasks/{id}")
        async def update(task_id: int, user: Optional[User] = Depends(get_current_user)):
            require_auth(user)
            task = await task_service.get_by_id(db, task_id)
            require_owner(task, user)
            ...
    """
    if task is None:
        raise HTTPException(status_code=404, detail="任务不存在")
    if user is None:
        raise HTTPException(status_code=401, detail="请先登录")
    if task.user_id != user.id and not user.is_admin:
        raise HTTPException(status_code=403, detail="无权操作此任务")


async def require_result_access(task_id: str, user: Optional[User]) -> None:
    """结果端点权限检查 — 在 handler 内调用。

    规则（与 epics.md L2225 + architecture.md L1078-1089 对齐）:
      1. PG 未命中（YAML-only 旧任务）→ pass（视为 public，向后兼容）
      2. visibility != 'private'（含 'public' 和 None）→ pass
      3. visibility == 'private':
         - user is None → 401 "请先登录"
         - user.id != task.user_id and not user.is_admin → 403 "无权查看此任务结果"
         - owner 或 admin → pass

    管理员短路: is_admin=True 时忽略 ownership 检查（与 require_owner 一致）。
    403 vs 404: spec 显式要求 403；任务 ID 枚举风险见 P1 follow-up `15-10-results-api-404-alignment`。
    """
    task = await task_service.get_task_by_label(task_id)
    if task is None:
        return  # YAML-only 旧任务 → 视为 public
    if task.visibility != "private":
        return  # public 或 legacy None
    if user is None:
        raise HTTPException(status_code=401, detail="请先登录")
    if user.id != task.user_id and not user.is_admin:
        raise HTTPException(status_code=403, detail="无权查看此任务结果")
