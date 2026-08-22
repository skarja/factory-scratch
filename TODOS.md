# linkbin — open work

The backlog the factory reads. An entry becomes an issue when it enters the
line, and `factory-archive` moves it to `TODOS-DONE.md` when that issue closes.
Information flows one way: this file never learns anything from the issue except
that it merged.

`Touches:` is not decoration — `factory-lanes` reads it to decide what can run
in parallel. An entry with no `Touches:` cannot be lane-checked and is skipped
by the dispatcher, which looks exactly like an entry that finished.

`Stage` is one of: `Ready`, `Scoping`, `Blocked`, `In Progress`, `Verify`.
`Effort estimate` is one of: `Quick`, `Half-day`, `1 day`, `2-3 days`, `1 week`.

---

## Summary

### Open

- [[P1-UI] linkbin has no interface](#p1-ui-no-interface) — every acceptance criterion here is a JSON body, so QA's visual path can never run
- [[P2-API] Codes are case-sensitive and people retype them](#p2-api-case-insensitive-codes) — `AbC123` and `abc123` should resolve to the same link
- [[P3-OPS] No way to see what the store holds](#p3-ops-store-listing) — debugging means reading process memory

### Shipped

_Empty. `factory-archive` moves entries to `TODOS-DONE.md` with a
`[DONE <date>]` prefix and strikes their summary line here._

---

## [P1-UI] linkbin has no interface
<a id="p1-ui-no-interface"></a>

**What:** A single page at `/` with a field to paste a URL, a button that
shortens it, and the resulting short link shown back with a copy control.

**Why:** Beyond being useful, this is the only reason the factory's QA station
can ever produce a screenshot here. A repo whose every acceptance criterion is
a JSON body cannot exercise the visual path at all, so that path has stayed
unproven — see the factory's own backlog.

**Acceptance criteria:**

1. `GET /` returns HTML with a URL input and a submit control.
2. Submitting a valid URL shows the short link on the same page, without a
   full reload losing what was typed.
3. Submitting an invalid URL shows the error text from the API, not a blank page.
4. The short link is selectable and has a copy control.

**Touches:** `src/server.js`, `src/ui.js`, `scripts/dev-server.sh`

**Stage:** Ready
**Effort estimate:** Half-day

---

## [P2-API] Codes are case-sensitive and people retype them
<a id="p2-api-case-insensitive-codes"></a>

**What:** `GET /AbC123` should resolve the same link as `GET /abc123`.

**Why:** Short codes get read aloud, written down and retyped. Case-sensitivity
turns a correct transcription into a 404, and the failure is indistinguishable
from a dead link.

**Acceptance criteria:**

1. A code created as `abc123` resolves from `/ABC123` and `/AbC123`.
2. Two codes differing only in case cannot both exist.
3. The code returned at creation stays the canonical casing in `/stats`.

**Touches:** `src/store.js`, `src/shorten.js`

**Stage:** Ready
**Effort estimate:** Quick

---

## [P3-OPS] No way to see what the store holds
<a id="p3-ops-store-listing"></a>

**What:** `GET /links` returning the codes currently stored, newest first, with
their creation time and hit count. Paginated, capped.

**Why:** `/stats` gives a total and nothing else, so answering "did that link
get created" means reading process memory or guessing a code.

**Acceptance criteria:**

1. `GET /links` returns an array of `{ code, url, createdAt, hits }`.
2. Newest first, at most 50 per page, `?page=` for the rest.
3. An empty store returns `[]` and a 200, not a 404.

**Touches:** `src/server.js`, `src/store.js`

**Stage:** Ready
**Effort estimate:** Quick
