# Archive — shipped entries

Written by factory-archive. Newest first.

---

## [DONE 2026-08-23] [P1-UI] linkbin has no interface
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

**Shipped:** 2026-08-23 — merged as `2432e2e`

---

## [DONE 2026-08-23] [P2-API] Codes are case-sensitive and people retype them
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

**Shipped:** 2026-08-23 — merged as `d1c3c7f7f71ec434ba66c614c50226efcafd9b9f`
