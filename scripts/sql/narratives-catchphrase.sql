-- Adds the catchphrase column to narratives (one phrase per combination).
-- Stores only the phrase itself, e.g. 思いつきを言葉にして場を沸かせる表現者.
-- The site adds 「あなたは、「…」です」 (or 「この人は「…」です」) when showing it.
-- Safe to run more than once.
alter table narratives add column if not exists catchphrase text;
