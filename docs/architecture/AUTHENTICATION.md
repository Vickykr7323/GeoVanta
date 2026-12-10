# Authentication and Authorization

## Endpoints

Base path: `/api/v1/auth`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /register | Create a user account |
| POST | /login | Authenticate credentials |
| POST | /refresh | Rotate the refresh session and issue a new access token |
| POST | /logout | Revoke the current refresh session |
| GET | /me | Return the authenticated user profile |

## Session design

- Passwords are hashed with bcryptjs (cost factor 12); plaintext passwords are never stored.
- Access JWTs expire after 15 minutes and are returned to the client for in-memory use.
- Refresh JWTs are stored in an HttpOnly cookie scoped to `/api/v1/auth`, with a seven-day lifetime.
- Only a SHA-256 hash of the refresh token is stored on the user record.
- Refresh tokens rotate on use. A successful login replaces the previous stored refresh token, so this initial implementation supports one active refresh session per account.
- Production cookies are marked Secure. SameSite=Lax is used; production deployment must use HTTPS and a reviewed same-site domain strategy.
- Authentication endpoints are rate-limited.

## Authorization

Use `requireAuth` for routes that require a valid bearer access token. Add `requireRole("admin")` after `requireAuth` for administrator-only routes. Never trust a role or user ID supplied by the browser.

## Local configuration

Copy `server/.env.example` to `server/.env`. Set two different cryptographically random secrets, each at least 32 characters. Do not commit the local file. Configure MongoDB before testing registration and login.

Generate development secrets with Node.js:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Run the command twice to obtain two different values.

## Manual verification checklist

1. Register a new user with a valid email and password of at least 12 characters.
2. Confirm the user is stored in MongoDB and the password field is a bcrypt hash.
3. Sign out, then sign in with the same credentials.
4. Call `GET /api/v1/auth/me` with the access token as a Bearer token.
5. Refresh the browser and verify that the refresh cookie restores the session.
6. Sign out and verify the refresh session can no longer be used.
7. Try invalid credentials and verify the API returns 401 without revealing whether the email exists.
8. Verify requests without a bearer token receive 401 and unauthorized roles receive 403.

## Production hardening still required

Before public deployment, add email verification, password reset using single-use hashed tokens, CSRF defenses appropriate to the final domain topology, session/device management, security event monitoring, and automated security tests. Do not expose the AI service directly to public clients.
