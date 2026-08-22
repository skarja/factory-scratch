#!/usr/bin/env bash
#
# factory-gate.sh — the single definition of "green" for this repo.
#
# Both the factory's agents and you run exactly this command, so there is one
# verification loop rather than one per person who invents their own. Copy it
# into your repo, then edit it to mirror your CI step for step. This is a
# worked example, not a framework — own it.
#
#   ./scripts/factory-gate.sh              run the gate
#   ./scripts/factory-gate.sh --selftest   prove it can fail (do this first)
#
# Runs every step even after one fails — you want the whole list, not the
# first item on it — then exits non-zero if anything failed.

set -uo pipefail

BASE="${FACTORY_BASE:-origin/main}"
WORKERS="${FACTORY_MAX_WORKERS:-2}"
FAILED=""

# ── plumbing ──────────────────────────────────────────────────────────────

step() {                       # step "<name>" <command...>
  local name="$1"; shift
  printf '\n\033[1m▸ %s\033[0m\n' "$name"
  if "$@"; then
    printf '\033[32m  pass\033[0m  %s\n' "$name"
  else
    printf '\033[31m  FAIL\033[0m  %s\n' "$name"
    FAILED="${FAILED}\n  - ${name}"
    return 1
  fi
}

changed() {                    # changed <pathspec> — did the diff touch it?
  git diff --name-only "$(git merge-base HEAD "$BASE")"...HEAD -- "$@" \
    | grep -q .
}

# ── self-test ─────────────────────────────────────────────────────────────
#
# A clean result says nothing about coverage until you have watched the gate
# go red. This proves the harness reports failure rather than swallowing it.

if [ "${1:-}" = "--selftest" ]; then
  echo "Running a step that must fail…"
  step "deliberate failure" false
  if [ -n "$FAILED" ]; then
    printf '\n\033[32mSelf-test passed: the gate reports failures.\033[0m\n'
    exit 0
  fi
  printf '\n\033[31mSelf-test FAILED: a failing step was reported as green.\033[0m\n'
  exit 1
fi

# ── the gate ──────────────────────────────────────────────────────────────
#
# Replace everything below with your own CI's steps, in your CI's order.

echo "Gate: $(git rev-parse --abbrev-ref HEAD) against $BASE"

step "syntax" npm run check
step "unit"   npm test

# ── verdict ───────────────────────────────────────────────────────────────

if [ -n "$FAILED" ]; then
  printf '\n\033[31mGATE FAILED\033[0m%b\n' "$FAILED"
  exit 1
fi
printf '\n\033[32mGATE PASSED\033[0m\n'
