# Catchphrase batch (one run = one batch of 40)

You are writing catchphrases for a Japanese Big Five personality site. Do exactly the steps below,
then stop. Do not edit any other file, and do not run any other command.

1. Run `node scripts/catchphrase.mjs next 40`. It prints the next 40 combinations: trait levels,
   pattern, and the overview text, plus phrases already written for the same patterns.
   If it prints `ALL DONE`, stop.
2. Read `scripts/catchphrases_prompt.md`. Its prompt and rules are the brief for every phrase
   (output only the phrase inside 「」, roughly 12–22 characters, ending in 〇〇者, rarely 〜人).
3. Write one phrase per combination, each based on that combination's own overview and its most
   extreme traits. Within the batch and against the "already written" phrases:
   - Vary the description before the 者 word. Do not reuse a verb phrase or image across phrases
     (e.g. not 「静かに〜続ける」 again and again).
   - Vary the sentence shape too, not only the words.
   - Describe a habit or attitude that shows up everywhere in this person's life, not one scene.
     The overview opens with a concrete scene (a gym, a kitchen, a shop, a script, a lab, a bag,
     late-night news); do NOT copy that scene, place, object or time of day into the phrase.
     Anyone with this combination should be able to read the phrase as their own.
     ✗ 夜明けのジムで自分の規律を刻む求道者 → ○ 誰も見ていなくても自分の規律を守る求道者
   - The 〇〇者 word is a character role, not a narrow profession
     (✗ 校閲者, 編集者, 経営者, 技術者, 管理者, 記者, 学者). 監督者 and 研究者 are fine.
   - Spread the 〇〇者 words. Besides the list in catchphrases_prompt.md, good options include
     監督者, 研究者, 統率者, 牽引者, 守護者, 創造者, 創作者, 発案者, 指導者, 継承者, 正直者.
     The checker warns when a word is already over 5% of all phrases: then choose another.
   - Pick a 〇〇者 that matches the traits: not 仲裁者, 協力者 or 伴走者 for very low agreeableness.
4. Save them with the Write tool to `scripts/.gen/catchphrase-batch.json` as
   `{ "<combination_key>": "<phrase>", ... }` (all 40 keys, exactly as printed).
5. Run `node scripts/catchphrase.mjs check scripts/.gen/catchphrase-batch.json`.
   - Fix every ✗ error by rewriting that phrase.
   - Rewrite every phrase with an "overused wording" or length warning as well.
   - Rewrite the file and check again until there are 0 errors.
6. Run `node scripts/catchphrase.mjs save scripts/.gen/catchphrase-batch.json`.
7. Finish with one line: `BATCH SAVED: <n> phrases, <r> rewritten after checks, <h> ending in 人`.
