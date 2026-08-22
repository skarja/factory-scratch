# linkbin — conventions

A tiny URL shortener that exists to exercise the backlog factory. Small on
purpose. Resist making it a real product.

## House rules

- **ES modules, Node built-ins only.** No dependencies. If something seems to
  need a package, it probably needs deleting instead.
- **`node:test` and `node:assert/strict`.** One `test/<module>.test.js` per
  source module, mirroring the filename.
- **Every route returns JSON** through the `json(res, status, body)` helper in
  `server.js` — never `res.end` with a bare string. The one exception is the
  redirect path, which sets `location` and ends empty.
- **Errors are `{ error: "lowercase sentence fragment" }`.** No stack traces,
  no capitalised messages, no error codes.
- **Validation lives in `validate.js`.** A route never inspects a URL itself.
  If a new rule is needed it goes in that module with a test beside it.
- **Comments say why, not what.** The alphabet in `shorten.js` is the model:
  it explains the omission of look-alike characters, not that it is a string.
