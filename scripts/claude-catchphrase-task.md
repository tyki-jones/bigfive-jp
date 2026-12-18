# Claude Code Task: Catchphrase Batch Generation

> **Current setup (2026-12):** this plan is implemented by `scripts/catchphrase.mjs`
> (worklist / next / check / save / status / review), `scripts/catchphrase-batch-prompt.md`
> (the instructions for one batch) and `scripts/run-catchphrase-batches.sh` (runs batches
> automatically). The column is added by `scripts/sql/narratives-catchphrase.sql`.
> The text below is the original plan.

## Prerequisites (do not start until these are true)

1. The full narrative run is complete — all 3,125 rows in `narratives` have
   `overview`, `life_advice`, `career`, `romance`, `overall_advice` populated.
2. `catchphrase` column exists on `narratives`
   (run `migration-add-catchphrase-column.sql` if not).
3. `npx tsx scripts/generate-catchphrase-worklist.ts` has been run, producing
   `scripts/catchphrase-worklist.json`, sorted by trait-pattern (not shuffled —
   this is intentional, see comments in that script).

## Per-batch instructions (give this to Claude Code at the start of each session)

```
Read scripts/catchphrase-worklist.json. Find the first 40 entries where
"done" is false. (Catchphrases are much shorter than narratives, so a larger
batch size than the narrative run's 25 is reasonable here — adjust down if
this turns out to strain a session.)

Read scripts/catchphrases_prompt.md for the master prompt and validation rules.

For each of these 40 combinations:

1. Generate a catchphrase using the master prompt, substituting the
   combination's trait levels and its `overview` text (already present in
   the worklist entry) into the {placeholders}.

2. Validate (this matches the checklist at the bottom of
   scripts/catchphrases_prompt.md):
   - Inner phrase only: no あなたは, no です, no 「」 (the site adds
     「あなたは、「」 and 「」です」 when displaying it)
   - Roughly 12-22 characters
   - Ends in 〇〇者 (or 〜人 as a rare fallback, roughly 1 in 10 or fewer)
   - No banned 〇〇者 words: 傍観者, 臆病者, 怠け者, 弱者, 敗者, 未熟者,
     小心者, 頑固者, 変わり者, 落伍者, 独裁者, 支配者
   - No comparative language: 人一倍, 誰よりも, 他の人より, と違って, 群を抜く
   - No detached framing: この配置, この組み合わせ
   - No em-dash (——), no 、 or 。 inside the phrase
   - No trait names (開放性, 誠実性, 外向性, 協調性, 神経症傾向) or level
     names (very_low, low, medium, high, very_high)
   - Reflects at least two of the combination's standout traits
   - Tone/content consistent with the combination's overview text
   - Not a verbatim or near-verbatim duplicate of another catchphrase
     already produced THIS session. Sharing the same 〇〇者 noun with a
     pattern-sibling is fine; the phrase before the noun must differ
     (compare against catchphrases you've already generated for entries
     sharing the same "pattern" field before finalizing)
   If a generation fails validation, regenerate before moving on.

3. Update the `catchphrase` column for that combination_key in the
   Supabase `narratives` table (UPDATE, not INSERT — the row already exists).

4. Update that entry's "done" field to true in
   scripts/catchphrase-worklist.json and save the file.

Before finishing, spot-check 3 catchphrases from different pattern groups
within this batch against their overview text — confirm each one actually
reflects that specific combination and doesn't feel interchangeable with a
catchphrase from a different pattern group.

Report at the end:
   - How many succeeded on first try vs. needed regeneration
   - Any flagged as too similar to a pattern-sibling and how they were revised
   - How many used the 〜人 fallback instead of 〇〇者
   - Total remaining across the whole worklist
```

## Why pattern-sorted instead of shuffled

This is the opposite ordering choice from the narrative worklist, deliberately.
For narratives, batches of similar combinations risked producing repetitive
prose (confirmed in batch 1 — shared opening clauses across a run of
same-base-trait combinations). For catchphrases, the goal is the reverse:
you want Claude Code to see several same-pattern combinations together in
one session so it can actively keep them distinct from each other, rather
than generating them in isolated sessions where accidental convergence on
similar phrasing wouldn't be caught by anything.

## Resumability

Same pattern as the narrative pipeline — progress is tracked in
`catchphrase-worklist.json` via the `done` field, so sessions can stop and
resume freely. If you ever regenerate `catchphrase-worklist.json` from
scratch, remember to reconcile against Supabase first (check which rows
already have non-null `catchphrase` values) before resuming — the worklist
generation script already does this automatically by checking for an
existing catchphrase, but it's worth confirming after any manual JSON edits.