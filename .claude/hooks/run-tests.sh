#!/usr/bin/env bash
# Stop hook: runs the quick checks when Claude finishes a turn: tests, lint, typecheck.
# All passing -> silent (no tokens spent). Any failing -> prints the last lines of each failing check
# and exits 2, which tells Claude the turn isn't done until they pass. Full logs: logs/<check>.log.
# Story files aren't checked here: stories:upload runs the same checks as check-stories and refuses to upload.
set -u
input=$(cat)
# Avoid an endless loop if Claude is already continuing because of this hook.
if echo "$input" | grep -q '"stop_hook_active": *true'; then exit 0; fi
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
# Nothing to check yet (fresh clone, no install): don't block.
[ -d node_modules ] || exit 0
mkdir -p logs
failed=0
for check in tests lint typecheck; do
  if ! npm run -s "$check" > "logs/$check.log" 2>&1; then
    echo "$check failing (full log: logs/$check.log):" >&2
    tail -n 20 "logs/$check.log" >&2
    failed=1
  fi
done
[ "$failed" -eq 0 ] || exit 2
exit 0
