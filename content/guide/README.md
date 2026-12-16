# Guide pages: how to write them

Each file here is one page on the site:

| File | Page |
|---|---|
| `big-five.md` | /guide/big-five |
| `openness.md` | /guide/openness |
| `conscientiousness.md` | /guide/conscientiousness |
| `extraversion.md` | /guide/extraversion |
| `agreeableness.md` | /guide/agreeableness |
| `neuroticism.md` | /guide/neuroticism |
| `mbti.md` | /guide/mbti |

## Writing

- `# Title` once at the top, `## Section` for headings, `### Smaller heading` below that.
- Leave a blank line between paragraphs.
- `**bold**`, `- list item`, `1. numbered item`, `> quote`.
- Links: `[診断を受ける](/survey)` or `[外向性とは](/guide/extraversion)`.
- Tables work too (same format as the table above).
- HTML tags such as `<b>` are ignored: use the Markdown above instead.

## Publishing a page

Pages start hidden on the live site. You can read them on the local dev server
(http://localhost:3001/guide). When a page is ready, set `published: true` for it in
`app/guide/guides.ts` (the title and the search-result description are there too).
