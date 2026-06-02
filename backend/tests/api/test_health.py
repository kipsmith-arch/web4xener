"""Sample API endpoint tests."""
import pytest


@pytest.mark.parametrize("invalid_email", [
    "",
    "not-email",
    "@domain.com",
    "user@",
    "user@.com",
])
def test_send_code_validates_email(client, invalid_email):
    """send-code with invalid email should return 4xx."""
    response = client.post("/api/auth/send-code", json={"email": invalid_email})
    assert response.status_code in (400, 422)
