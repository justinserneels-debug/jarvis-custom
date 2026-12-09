# JARVIS private OpenAI connector (experimental)

This is an isolated local preview, **not a deployed public API service**. It is for eligible developers testing with their own account and any required parent/guardian permission. Do not expose it to the internet or share API keys. Review OpenAI's current developer terms and under-18 guidance before use. Do not use personal data of children or other sensitive information. The API can incur charges; it is not a free cloud tier.

Requirements: Node.js 22+ and an eligible OpenAI API account. From a local copy of this repository, run `node private-connector/server.mjs`, then open `http://127.0.0.1:8765/` in a browser on the same computer. Stop the process to clear the session. The key is submitted only to the loopback server and forwarded only to the fixed OpenAI API endpoint; no third-party browser scripts, key persistence or request logging. No user-supplied upstream URLs. A successful connect verifies moderation access, not generation credit availability.

Generation is limited to 10 requests per 15-minute session and 300 completion tokens per request. This is not a financial cap. Input/output moderation fails closed on provider errors. Safety is not guaranteed. The server is single-user, loopback-only, and not production-ready; public hosting requires authentication, HTTPS, isolation, per-user rate limits, privacy review, age safeguards and security testing. Other providers are not enabled.

Official references: https://developers.openai.com/api/docs/guides/api-keys and https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance .
