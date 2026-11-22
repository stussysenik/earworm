# http-api Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Honest health route

The Hono app SHALL answer `GET /health` with status 200 and the body `{"status":"ok","service":"earworm"}`.

#### Scenario: Health check

- **WHEN** `app.request('/health')` is called
- **THEN** status is 200 and the JSON body is exactly `{ status: 'ok', service: 'earworm' }`

### Requirement: No fabricated endpoints

The API SHALL NOT expose routes that return stub or invented data.

#### Scenario: Unknown route

- **WHEN** a request is made to an unregistered path
- **THEN** the response is 404, not a success payload

### Requirement: One reusable app instance

`packages/api` SHALL export a single Hono instance usable by the web mount and by direct HTTP callers.

#### Scenario: Instance request

- **WHEN** the exported `app` is imported outside Next
- **THEN** `app.request('/health')` returns the health payload without a server running

