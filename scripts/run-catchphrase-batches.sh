#!/bin/zsh
# Runs catchphrase batches one after another, each in a fresh Claude Code session,
# until all 3,125 are done, the usage limit is reached, or a batch fails to save.
#
#   scripts/run-catchphrase-batches.sh          run until done or stopped
#   scripts/run-catchphrase-batches.sh 5        run at most 5 batches
#
# Progress lives in scripts/catchphrase-worklist.json, so it is safe to stop (Ctrl+C) and rerun.
# Each batch's output is appended to scripts/.gen/catchphrase-runs.log.

cd "$(dirname "$0")/.." || exit 1
MAX_BATCHES=${1:-1000}
LOG=scripts/.gen/catchphrase-runs.log
mkdir -p scripts/.gen

for (( i = 1; i <= MAX_BATCHES; i++ )); do
  before=$(node scripts/catchphrase.mjs remaining) || { echo "Could not read the worklist."; exit 1; }
  if [[ $before == 0 ]]; then echo "All catchphrases are done."; break; fi
  echo "[$(date '+%H:%M')] Batch $i: $before remaining"

  {
    echo "\n===== Batch $i, $(date '+%Y-%m-%d %H:%M'), $before remaining ====="
    claude -p "$(cat scripts/catchphrase-batch-prompt.md)" \
      --allowedTools "Read" "Edit(scripts/.gen/catchphrase-batch.json)" "Bash(node scripts/catchphrase.mjs:*)"
  } >> "$LOG" 2>&1
  code=$?

  after=$(node scripts/catchphrase.mjs remaining)
  tail -n 1 "$LOG"
  if (( code != 0 )); then
    echo "Claude stopped with an error (see the line above)."
    echo "If it says the usage limit was reached, rerun this script after the limit resets."
    echo "If it says the login expired, run \`claude\` once in Terminal, type /login, then rerun."
    exit 1
  fi
  if (( after >= before )); then
    echo "This batch saved nothing. See $LOG. Stopping."
    exit 1
  fi
done
node scripts/catchphrase.mjs status
