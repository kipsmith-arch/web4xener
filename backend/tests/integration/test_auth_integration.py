"""Integration tests for auth middleware with real Redis.

Covers:
  - 12.3-AC5: Logout blacklists token in real Redis
  - 12.4-AC5: Blacklisted token → request.user=None
  - 12.4-AC3: Expired JWT → request.user=None (not 401) on public endpoints
"""

import pytest


class TestTokenBlacklistIntegration:
    """Real Redis blacklist verification (12.3-AC5, 12.4-AC5)."""

    @pytest.mark.asyncio
    async def test_logout_blacklists_token_in_redis(self, client, init_backend, auth_token):
        """12.3-AC5: POST /api/auth/logout stores token hash in Redis.

        After logout, the same token used against /api/auth/me returns 401.
        """
        resp = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {auth_token}"})
        assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"

        resp = await client.post("/api/auth/logout", headers={"Authorization": f"Bearer {auth_token}"})
        assert resp.status_code == 200, f"Logout failed: {resp.text}"

        resp = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {auth_token}"})
        assert resp.status_code == 401, (
            f"Expected 401 after blacklist, got {resp.status_code}: {resp.text}"
        )

    @pytest.mark.asyncio
    async def test_redis_blacklist_persists_across_requests(self, client, init_backend, auth_token):
        """Blacklisted token stays rejected on subsequent requests."""
        await client.post("/api/auth/logout", headers={"Authorization": f"Bearer {auth_token}"})

        for _ in range(3):
            resp = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {auth_token}"})
            assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_different_token_not_affected_by_blacklist(self, client, init_backend, auth_token, admin_token):
        """Blacklisting one token does not affect another valid token."""
        await client.post("/api/auth/logout", headers={"Authorization": f"Bearer {auth_token}"})

        resp = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
        assert resp.status_code == 200, f"Admin token should still be valid: {resp.text}"


class TestExpiredTokenDegradation:
    """Verify expired JWT silently degrades to unauthenticated (12.4-AC3)."""

    @pytest.mark.asyncio
    async def test_expired_token_on_public_endpoint_returns_200(self, client, init_backend):
        """12.4-AC3: Expired JWT on GET /api/tasks → 200 (public tasks), not 401.

        The middleware (get_current_user) returns None for expired tokens.
        Public endpoints like /api/tasks don't call require_auth(), so they
        should serve public data even with an expired token.
        """
        import jwt as pyjwt
        from datetime import datetime, timedelta, timezone
        from backend.core.config import settings

        expired_token = pyjwt.encode(
            {"user_id": 99, "email": "test@xener.dev",
             "exp": datetime.now(timezone.utc) - timedelta(hours=1)},
            settings.jwt_secret, algorithm="HS256",
        )

        resp = await client.get(
            "/api/tasks",
            headers={"Authorization": f"Bearer {expired_token}"},
        )

        # Must be 200 (not 401) — expired token should silently degrade
        assert resp.status_code == 200, (
            f"Expected 200 (public endpoint with expired token), "
            f"got {resp.status_code}: {resp.text}"
        )
        data = resp.json()
        assert "tasks" in data, "Response should contain tasks list"


class TestStoreCodeWithRealRedis:
    """Verify store_code with real Redis (12.2-AC1)."""

    @pytest.mark.asyncio
    async def test_store_code_persists_in_redis(self, init_backend):
        """12.2-AC1: store_code persists 6-digit code in Redis with 600s TTL."""
        from backend.services.user_service import user_service
        from backend.core.database import redis_client

        email = "storecode-test@xener.dev"
        code = "654321"

        await user_service.store_code(email, code)

        stored = await redis_client.get(f"verify:{email}")
        assert stored is not None, "Code should exist in Redis"
        assert stored.decode() == code, f"Expected {code}, got {stored.decode()}"

        # Verify TTL ≈ 600s
        ttl = await redis_client.ttl(f"verify:{email}")
        assert 580 <= ttl <= 600, f"Expected TTL ~600s, got {ttl}s"

        # Cleanup
        await redis_client.delete(f"verify:{email}")

    @pytest.mark.asyncio
    async def test_store_code_overwrites_previous(self, init_backend):
        """Repeated store_code overwrites the existing code in Redis."""
        from backend.services.user_service import user_service
        from backend.core.database import redis_client

        email = "storecode-overwrite@xener.dev"

        await user_service.store_code(email, "111111")

        # Store again with a different code
        await user_service.store_code(email, "222222")

        stored = await redis_client.get(f"verify:{email}")
        assert stored.decode() == "222222", "Should be overwritten with new code"

        await redis_client.delete(f"verify:{email}")


class TestGetOrCreateUserWithRealDB:
    """Verify get_or_create_user with real PostgreSQL (12.3-AC2)."""

    @pytest.mark.asyncio
    async def test_get_or_create_user_creates_new(self, init_backend):
        """12.3-AC2: New email creates a User record in the database."""
        from backend.services.user_service import user_service
        from backend.core.database import AsyncSessionLocal
        from sqlalchemy import select, text
        from backend.models.user import User

        email = "getorcreate-new@xener.dev"

        async with AsyncSessionLocal() as session:
            # Advance the serial sequence past IDs used by fixtures (1, 99)
            await session.execute(text("SELECT setval('users_id_seq', 100)"))
            await session.commit()

        async with AsyncSessionLocal() as session:
            try:
                user = await user_service.get_or_create_user(session, email)

                assert user.email == email
                assert user.id is not None

                # Verify record in DB
                result = await session.execute(
                    select(User).where(User.email == email)
                )
                db_user = result.scalar_one_or_none()
                assert db_user is not None
                assert db_user.email == email
                assert db_user.id == user.id

                # Second call — should return existing, not create
                user2 = await user_service.get_or_create_user(session, email)
                assert user2.id == user.id
            finally:
                result = await session.execute(
                    select(User).where(User.email == email)
                )
                db_user = result.scalar_one_or_none()
                if db_user:
                    await session.delete(db_user)
                await session.commit()

    @pytest.mark.asyncio
    async def test_get_or_create_user_different_emails(self, init_backend):
        """Different emails create separate User records."""
        from backend.services.user_service import user_service
        from backend.core.database import AsyncSessionLocal
        from sqlalchemy import select, text
        from backend.models.user import User

        email_a = "getorcreate-a@xener.dev"
        email_b = "getorcreate-b@xener.dev"

        async with AsyncSessionLocal() as session:
            # Advance the serial sequence past IDs used by fixtures (1, 99)
            await session.execute(text("SELECT setval('users_id_seq', 100)"))
            await session.commit()

        async with AsyncSessionLocal() as session:
            try:
                user_a = await user_service.get_or_create_user(session, email_a)

                user_b = await user_service.get_or_create_user(session, email_b)

                assert user_a.id != user_b.id, "Different emails must create different users"
            finally:
                for email in (email_a, email_b):
                    result = await session.execute(
                        select(User).where(User.email == email)
                    )
                    user = result.scalar_one_or_none()
                    if user:
                        await session.delete(user)
                await session.commit()


class TestEmailServiceLowLevelMock:
    """Verify send_verification_code with only SMTP network mocked (12.2-AC2)."""

    @pytest.mark.asyncio
    async def test_send_verification_code_constructs_email(self):
        """12.2-AC2: Mock only aiosmtplib.SMTP, verify email construction."""
        from unittest.mock import AsyncMock, patch
        from backend.services.email_service import email_service
        from backend.core.config import settings

        email = "test-recipient@xener.dev"
        code = "123456"

        # Mock only the SMTP network layer — everything else runs real
        with patch.object(settings, "dev_mode", False):
            with patch("backend.services.email_service.SMTP") as mock_smtp_class:
                mock_smtp_instance = AsyncMock()
                mock_smtp_class.return_value = mock_smtp_instance
                mock_smtp_instance.__aenter__.return_value = mock_smtp_instance

                with patch.object(settings, "smtp_host", "smtp.test.com"):
                    with patch.object(settings, "smtp_user", "test"):
                        with patch.object(settings, "smtp_password", "pass"):
                            await email_service.send_verification_code(email, code)

        # Verify SMTP.send_message was called
        assert mock_smtp_instance.send_message.called, "SMTP.send_message should be called"

        # Verify the message content
        call_args = mock_smtp_instance.send_message.call_args
        assert call_args is not None
        msg = call_args[0][0]
        assert msg["To"] == email
        assert msg["Subject"] == "Xener 验证码"
        assert code in msg.get_payload(decode=True).decode()

    @pytest.mark.asyncio
    async def test_send_verification_code_uses_smtp_config(self):
        """SMTP connection uses host/port from settings."""
        from unittest.mock import AsyncMock, patch
        from backend.services.email_service import email_service
        from backend.core.config import settings

        test_host = "mail.test.com"
        test_port = 587

        with patch.object(settings, "dev_mode", False):
            with patch("backend.services.email_service.SMTP") as mock_smtp_class:
                mock_smtp_instance = AsyncMock()
                mock_smtp_class.return_value = mock_smtp_instance
                mock_smtp_instance.__aenter__.return_value = mock_smtp_instance

                with patch.object(settings, "smtp_host", test_host):
                    with patch.object(settings, "smtp_port", test_port):
                        await email_service.send_verification_code("test@xener.dev", "000000")

        # Verify SMTP was constructed with correct settings
        mock_smtp_class.assert_called_once_with(
            hostname=test_host,
            port=test_port,
            use_tls=settings.smtp_use_tls,
            start_tls=settings.smtp_start_tls,
            timeout=settings.smtp_timeout,
        )


class TestFullLoginFlowViaAPI:
    """Full login flow via HTTP API with real Redis + DB (12.9-AC3, 12.9-AC4).

    Mocks only email_service.send_verification_code so that the SMTP
    network call does not fail. Everything else (Redis, DB, JWT) is real.
    """

    @pytest.mark.asyncio
    async def test_full_login_flow(self, client, init_backend):
        """12.9-AC3/AC4: send-code → read code from Redis → login → JWT → /me."""
        from unittest.mock import patch, AsyncMock
        from backend.services.email_service import email_service
        from backend.core.database import redis_client, AsyncSessionLocal
        from sqlalchemy import select
        from backend.models.user import User

        email = "full-flow-test@xener.dev"

        # Pre-cleanup: remove stale rate-limit key
        await redis_client.delete(f"rate:send_code:{email.lower()}")

        # Step 1: send-code (mock only SMTP, keep Redis real)
        with patch.object(email_service, "send_verification_code", AsyncMock()):
            resp = await client.post(
                "/api/auth/send-code", json={"email": email}
            )

        assert resp.status_code == 200, f"send-code failed: {resp.text}"

        # Step 2: Read code from Redis
        stored = await redis_client.get(f"verify:{email}")
        assert stored is not None, "Code should exist in Redis after send-code"
        code = stored.decode()

        # Step 3: Login with the code
        resp = await client.post(
            "/api/auth/login", json={"email": email, "code": code}
        )
        assert resp.status_code == 200, f"login failed: {resp.text}"
        data = resp.json()
        assert data["success"] is True
        assert data["data"]["user"]["email"] == email
        token = data["data"]["token"]
        assert token, "JWT token should be returned"

        # Step 4: Verify JWT works — GET /me
        resp = await client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 200, f"/me failed: {resp.text}"
        assert resp.json()["data"]["email"] == email

        # Step 5: Verify user exists in DB
        async with AsyncSessionLocal() as session:
            try:
                result = await session.execute(
                    select(User).where(User.email == email)
                )
                db_user = result.scalar_one_or_none()
                assert db_user is not None
                assert db_user.email == email
            finally:
                result = await session.execute(
                    select(User).where(User.email == email)
                )
                db_user = result.scalar_one_or_none()
                if db_user:
                    await session.delete(db_user)
                await session.commit()

            # Cleanup Redis
            await redis_client.delete(f"verify:{email}")
            await redis_client.delete(f"rate:send_code:{email.lower()}")

    @pytest.mark.asyncio
    async def test_logout_blacklist_jwt(self, client, init_backend):
        """After logout, the same JWT is rejected by /me (12.4-AC5 integration)."""
        from unittest.mock import patch, AsyncMock
        from backend.services.email_service import email_service
        from backend.core.database import redis_client

        email = "logout-flow-test@xener.dev"

        # Pre-cleanup rate limit key to avoid stale key collision
        await redis_client.delete(f"rate:send_code:{email.lower()}")

        with patch.object(email_service, "send_verification_code", AsyncMock()):
            resp = await client.post(
                "/api/auth/send-code", json={"email": email}
            )
        assert resp.status_code == 200

        stored = await redis_client.get(f"verify:{email}")
        code = stored.decode()

        resp = await client.post(
            "/api/auth/login", json={"email": email, "code": code}
        )
        token = resp.json()["data"]["token"]

        # Logout
        resp = await client.post(
            "/api/auth/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 200

        # Same token should be rejected
        resp = await client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 401, (
            f"Expected 401 after logout, got {resp.status_code}"
        )

        # Cleanup Redis
        from backend.core.database import AsyncSessionLocal
        from sqlalchemy import select
        from backend.models.user import User

        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(User).where(User.email == email)
            )
            user = result.scalar_one_or_none()
            if user:
                await session.delete(user)
            await session.commit()
        await redis_client.delete(f"verify:{email}")
        await redis_client.delete(f"rate:send_code:{email.lower()}")


class TestFullLoginFlowDevMode:
    """DEV_MODE=true 下的完整登录流程。

    不 mock SMTP — DEV_MODE 自动跳过邮件发送。
    验证码固定为 000000，不依赖从 Redis 读取。
    """

    @pytest.mark.asyncio
    async def test_dev_mode_login_flow(self, client, init_backend):
        """DEV_MODE: send-code(无SMTP mock) → login with 000000 → JWT → /me."""
        import time
        from backend.core.config import settings
        from backend.core.database import redis_client, AsyncSessionLocal
        from sqlalchemy import select, text
        from backend.models.user import User
        from unittest.mock import patch

        suffix = time.time_ns()
        email = f"dev-mode-flow-{suffix}@xener.dev"

        # 预清理 & 重置序列：防止上次运行残留
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(User).where(User.email == email)
            )
            user = result.scalar_one_or_none()
            if user:
                await session.delete(user)
            await session.execute(
                text("SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 0) FROM users))")
            )
            await session.commit()

        with patch.object(settings, "dev_mode", True):
            # Step 1: send-code (DEV_MODE 跳过 SMTP，无需 mock)
            resp = await client.post(
                "/api/auth/send-code", json={"email": email}
            )
            assert resp.status_code == 200, f"send-code failed: {resp.text}"

            # Step 2: Login with 000000 (DEV_MODE 固定验证码)
            resp = await client.post(
                "/api/auth/login", json={"email": email, "code": "000000"}
            )
            assert resp.status_code == 200, f"login failed: {resp.text}"
            data = resp.json()
            assert data["success"] is True
            assert data["data"]["user"]["email"] == email
            token = data["data"]["token"]
            assert token, "JWT token should be returned"

            # Step 3: Verify JWT works — GET /me
            resp = await client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert resp.status_code == 200, f"/me failed: {resp.text}"
            assert resp.json()["data"]["email"] == email

        # Cleanup
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(User).where(User.email == email)
            )
            user = result.scalar_one_or_none()
            if user:
                await session.delete(user)
            await session.commit()
        await redis_client.delete(f"verify:{email}")
        await redis_client.delete(f"rate:send_code:{email.lower()}")

    @pytest.mark.asyncio
    async def test_dev_mode_wrong_code_still_fails(self, client, init_backend):
        """DEV_MODE=true 时，非 000000 的验证码仍然失败。"""
        import time
        from backend.core.config import settings
        from backend.core.database import redis_client
        from unittest.mock import patch

        suffix = time.time_ns()
        email = f"dev-mode-wrong-{suffix}@xener.dev"

        with patch.object(settings, "dev_mode", True):
            resp = await client.post(
                "/api/auth/send-code", json={"email": email}
            )
            assert resp.status_code == 200

            resp = await client.post(
                "/api/auth/login", json={"email": email, "code": "123456"}
            )
            assert resp.status_code == 401

        await redis_client.delete(f"verify:{email}")
