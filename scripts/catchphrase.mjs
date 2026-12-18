// scripts/catchphrase.mjs
// Tools for the catchphrase run (one short phrase per combination, stored in narratives.catchphrase).
//
//   node scripts/catchphrase.mjs worklist        Build / refresh scripts/catchphrase-worklist.json from the database
//   node scripts/catchphrase.mjs next [n]        Print the next n (default 40) combinations to write, with their overviews
//   node scripts/catchphrase.mjs check <file>    Check a batch file against the rules (nothing is saved)
//   node scripts/catchphrase.mjs save <file>     Check, then save to the database and mark done
//   node scripts/catchphrase.mjs status          Progress and repetition stats
//   node scripts/catchphrase.mjs remaining       Number left (for the runner)
//   node scripts/catchphrase.mjs review          Write all saved phrases, grouped by ending, to scripts/.gen/catchphrase-review.md
//
// A batch file is JSON: { "<combination_key>": "<phrase>", ... }
// Rules come from scripts/catchphrases_prompt.md.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WORKLIST = path.join(ROOT, 'scripts/catchphrase-worklist.json')

const TRAITS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism']
const TRAIT_JP = { openness: '開放性', conscientiousness: '誠実性', extraversion: '外向性', agreeableness: '協調性', neuroticism: '神経症傾向' }
const TRAIT_SHORT = { openness: 'O', conscientiousness: 'C', extraversion: 'E', agreeableness: 'A', neuroticism: 'N' }
const LEVELS = ['very_low', 'low', 'medium', 'high', 'very_high']

const BANNED_NOUNS = ['傍観者', '臆病者', '怠け者', '弱者', '敗者', '未熟者', '小心者', '頑固者', '変わり者', '落伍者', '独裁者', '支配者']
const BANNED_PHRASES = ['人一倍', '誰よりも', '他の人より', '他人より', 'と違って', '群を抜', 'この配置', 'この組み合わせ']
const BANNED_CHARS = /[、。，．,.「」『』（）()!！?？・…—―\-–\s"'“”‘’A-Za-z0-9０-９]/
// Job titles: the 〇〇者 should be a character role, not an occupation (warning, rewrite expected)
const JOB_NOUNS = ['校閲者', '編集者', '経営者', '技術者', '管理者', '記者', '学者', '医者', '設計者', '運営者', '労働者', '従業者']
const TRAIT_WORDS = [...Object.values(TRAIT_JP), '神経症', 'very_low', 'very_high', 'medium', 'high', 'low']

// Thresholds
const LEN_MIN = 10, LEN_MAX = 24          // hard limits
const LEN_SOFT_MIN = 12, LEN_SOFT_MAX = 22 // the prompt's target
const NEAR_DUP = 0.6                      // bigram similarity of the part before the ending
const FRAGMENT_LEN = 5                    // a run of this many characters...
const FRAGMENT_LIMIT = 25                 // ...already used in this many saved phrases → warning
const HITO_RATE = 0.15                    // 〜人 endings above this share of a batch → warning
const NOUN_CAP = 0.05                     // one 〇〇者 word above this share of all phrases → warning
const NOUN_CAP_MIN = 200                  // ...counted once at least this many phrases exist

// ---------- helpers ----------

function loadEnv() {
  const env = {}
  for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf-8').split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/)
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Missing Supabase URL or service role key in .env.local')
  return env
}

async function db(pathAndQuery, init = {}) {
  const env = loadEnv()
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  if (!res.ok) throw new Error(`Database error ${res.status}: ${await res.text()}`)
  return res.status === 204 ? null : res.json()
}

async function fetchAll(select) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const page = await db(`narratives?select=${select}&order=combination_key`, { headers: { Range: `${from}-${from + 999}` } })
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}

const levelsOf = key => Object.fromEntries(key.split('-').map((lv, i) => [TRAITS[i], lv]))
const extremity = lv => Math.abs(LEVELS.indexOf(lv) - 2) // 0 medium, 1 high/low, 2 very_high/very_low

// The two most extreme traits, e.g. "E++ C-". Combinations sharing a pattern are written together
// so their phrases can be kept distinct.
function patternOf(key) {
  const lv = levelsOf(key)
  const standout = TRAITS.filter(t => extremity(lv[t]) > 0)
    .sort((a, b) => extremity(lv[b]) - extremity(lv[a]) || TRAITS.indexOf(a) - TRAITS.indexOf(b))
    .slice(0, 2)
    .map(t => TRAIT_SHORT[t] + (LEVELS.indexOf(lv[t]) > 2 ? '+' : '-').repeat(extremity(lv[t])))
  return standout.length ? standout.join(' ') : 'flat'
}

function loadWorklist() {
  if (!fs.existsSync(WORKLIST)) throw new Error('No worklist yet: run `node scripts/catchphrase.mjs worklist` first')
  return JSON.parse(fs.readFileSync(WORKLIST, 'utf-8'))
}
const saveWorklist = list => fs.writeFileSync(WORKLIST, JSON.stringify(list, null, 1) + '\n')

const chars = s => [...s]
// The 〇〇者 noun: the last two or three characters ending in 者 (e.g. 表現者, 変わり者)
function nounOf(p) {
  if (p.endsWith('人')) return '〜人'
  for (const n of BANNED_NOUNS) if (p.endsWith(n)) return n
  return chars(p).slice(-3).join('')
}
const stem = p => chars(p).slice(0, p.endsWith('人') ? -1 : -3).join('')

function bigrams(s) {
  const c = chars(s), out = new Set()
  for (let i = 0; i < c.length - 1; i++) out.add(c[i] + c[i + 1])
  return out
}
function similarity(a, b) {
  const A = bigrams(a), B = bigrams(b)
  if (!A.size || !B.size) return 0
  let shared = 0
  for (const g of A) if (B.has(g)) shared++
  return (2 * shared) / (A.size + B.size)
}
function fragments(s, n) {
  const c = chars(s), out = new Set()
  for (let i = 0; i + n <= c.length; i++) out.add(c.slice(i, i + n).join(''))
  return out
}

// ---------- checks ----------

function checkBatch(batch, list, { allowDone = false } = {}) {
  const byKey = new Map(list.map(e => [e.combination_key, e]))
  const batchKeys = new Set(Object.keys(batch))
  const saved = list.filter(e => e.catchphrase && !batchKeys.has(e.combination_key))
  const fragmentCount = new Map()
  for (const e of saved) for (const f of fragments(stem(e.catchphrase), FRAGMENT_LEN)) fragmentCount.set(f, (fragmentCount.get(f) ?? 0) + 1)

  const errors = [], warnings = []
  const seen = []
  let hito = 0

  for (const [key, raw] of Object.entries(batch)) {
    const p = String(raw).trim()
    const err = m => errors.push(`${key}  ${p}\n    ✗ ${m}`)
    const warn = m => warnings.push(`${key}  ${p}\n    ! ${m}`)
    const entry = byKey.get(key)
    if (!entry) { err('unknown combination_key'); continue }
    if (entry.done && !allowDone) err('already done (pass --redo to replace it)')

    const len = chars(p).length
    if (len < LEN_MIN || len > LEN_MAX) err(`${len} characters (allowed ${LEN_MIN}–${LEN_MAX}, target ${LEN_SOFT_MIN}–${LEN_SOFT_MAX})`)
    else if (len < LEN_SOFT_MIN || len > LEN_SOFT_MAX) warn(`${len} characters (target ${LEN_SOFT_MIN}–${LEN_SOFT_MAX})`)
    if (!p.endsWith('者') && !p.endsWith('人')) err('must end in 〇〇者 (or 〜人 as a rare fallback)')
    if (p.endsWith('人')) hito++
    for (const n of BANNED_NOUNS) if (p.includes(n)) err(`banned word ${n}`)
    for (const b of BANNED_PHRASES) if (p.includes(b)) err(`banned expression ${b}`)
    const bad = p.match(BANNED_CHARS)
    if (bad) err(`character not allowed: "${bad[0]}" (no punctuation, brackets, spaces or Latin letters)`)
    for (const w of TRAIT_WORDS) if (p.toLowerCase().includes(w.toLowerCase())) { err(`contains trait or level name ${w}`); break }
    if (/^あなた|です$/.test(p)) err('phrase only: no あなたは / です')
    for (const j of JOB_NOUNS) if (p.endsWith(j)) warn(`${j} is a job title: use a character role instead`)

    // duplicates
    const s = stem(p)
    const others = [...saved.map(e => [e.combination_key, e.catchphrase]), ...seen]
    for (const [k2, p2] of others) {
      if (p2 === p) { err(`exact duplicate of ${k2}`); break }
      const sim = similarity(s, stem(p2))
      if (sim >= NEAR_DUP) { err(`too similar (${sim.toFixed(2)}) to ${k2}  ${p2}`); break }
    }
    const overused = [...fragments(s, FRAGMENT_LEN)].filter(f => (fragmentCount.get(f) ?? 0) >= FRAGMENT_LIMIT)
    if (overused.length) warn(`overused wording: ${overused.map(f => `${f}(${fragmentCount.get(f)})`).join(' ')}`)
    seen.push([key, p])
  }
  // One 〇〇者 word taking too large a share of all phrases (saved + this batch)
  const nounCount = new Map()
  const all = [...saved.map(e => e.catchphrase), ...seen.map(([, p]) => p)]
  for (const p of all) nounCount.set(nounOf(p), (nounCount.get(nounOf(p)) ?? 0) + 1)
  if (all.length >= NOUN_CAP_MIN) {
    for (const [key, p] of seen) {
      const noun = nounOf(p), c = nounCount.get(noun)
      if (noun !== '〜人' && c / all.length > NOUN_CAP) {
        warnings.push(`${key}  ${p}\n    ! ${noun} is ${c} of ${all.length} phrases (over ${NOUN_CAP * 100}%): choose another 〇〇者`)
      }
    }
  }
  const n = Object.keys(batch).length
  if (n && hito / n > HITO_RATE) warnings.push(`batch  ! ${hito}/${n} end in 〜人 (keep it to about 1 in 10)`)
  return { errors, warnings }
}

function printCheck({ errors, warnings }, n) {
  for (const e of errors) console.log(e)
  for (const w of warnings) console.log(w)
  console.log(`\n${n} phrases: ${errors.length} errors, ${warnings.length} warnings`)
  return errors.length === 0
}

const readBatch = file => {
  if (!file) throw new Error('Give the batch file path')
  const batch = JSON.parse(fs.readFileSync(file, 'utf-8'))
  if (typeof batch !== 'object' || Array.isArray(batch)) throw new Error('Batch file must be an object: { "<combination_key>": "<phrase>" }')
  return batch
}

// ---------- commands ----------

const commands = {
  async worklist() {
    const rows = await fetchAll('combination_key,catchphrase')
    const old = fs.existsSync(WORKLIST) ? JSON.parse(fs.readFileSync(WORKLIST, 'utf-8')) : []
    const oldByKey = new Map(old.map(e => [e.combination_key, e]))
    const list = rows.map(r => ({
      combination_key: r.combination_key,
      pattern: patternOf(r.combination_key),
      catchphrase: r.catchphrase ?? null,
      done: Boolean(r.catchphrase),
    }))
    for (const e of list) {
      const o = oldByKey.get(e.combination_key)
      if (o?.done && !e.done) console.log(`note: ${e.combination_key} was marked done but has no phrase in the database; reset to not done`)
    }
    // Grouped by pattern (not shuffled), so siblings are written in the same batch.
    list.sort((a, b) => a.pattern.localeCompare(b.pattern) || a.combination_key.localeCompare(b.combination_key))
    saveWorklist(list)
    console.log(`Worklist: ${list.length} combinations, ${list.filter(e => e.done).length} done, ${new Set(list.map(e => e.pattern)).size} patterns`)
  },

  async next(n = '40') {
    const list = loadWorklist()
    const todo = list.filter(e => !e.done).slice(0, Number(n))
    if (!todo.length) { console.log('ALL DONE'); return }
    const keys = todo.map(e => `"${e.combination_key}"`).join(',')
    const rows = await db(`narratives?select=combination_key,overview&combination_key=in.(${encodeURIComponent(keys)})`)
    const overview = new Map(rows.map(r => [r.combination_key, r.overview]))
    const patterns = [...new Set(todo.map(e => e.pattern))]
    console.log(`# Next ${todo.length} combinations (${list.filter(e => !e.done).length} remaining)\n`)
    for (const pat of patterns) {
      const already = list.filter(e => e.pattern === pat && e.catchphrase).map(e => e.catchphrase)
      if (already.length) console.log(`## Already written for pattern ${pat} (keep new ones distinct)\n${already.join('\n')}\n`)
    }
    for (const e of todo) {
      const lv = levelsOf(e.combination_key)
      console.log(`## ${e.combination_key}   [pattern ${e.pattern}]`)
      console.log(TRAITS.map(t => `${TRAIT_JP[t]}: ${lv[t]}`).join(' ／ '))
      console.log(`OVERVIEW:\n${overview.get(e.combination_key) ?? '(missing)'}\n`)
    }
  },

  async check(file, flag) {
    const batch = readBatch(file)
    const ok = printCheck(checkBatch(batch, loadWorklist(), { allowDone: flag === '--redo' }), Object.keys(batch).length)
    process.exitCode = ok ? 0 : 1
  },

  async save(file, flag) {
    const batch = readBatch(file)
    const list = loadWorklist()
    if (!printCheck(checkBatch(batch, list, { allowDone: flag === '--redo' }), Object.keys(batch).length)) {
      console.log('Not saved: fix the errors above first.')
      process.exitCode = 1
      return
    }
    const byKey = new Map(list.map(e => [e.combination_key, e]))
    let saved = 0
    for (const [key, raw] of Object.entries(batch)) {
      const phrase = String(raw).trim()
      const updated = await db(`narratives?combination_key=eq.${encodeURIComponent(key)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ catchphrase: phrase }),
      })
      if (!updated?.length) throw new Error(`No row updated for ${key}; stopped after ${saved} saved`)
      Object.assign(byKey.get(key), { catchphrase: phrase, done: true })
      saveWorklist(list) // after every row, so an interruption never loses track
      saved++
    }
    console.log(`Saved ${saved}. Remaining: ${list.filter(e => !e.done).length}`)
  },

  // Just the number of combinations left (used by the runner script)
  async remaining() {
    console.log(loadWorklist().filter(e => !e.done).length)
  },

  async status() {
    const list = loadWorklist()
    const done = list.filter(e => e.catchphrase)
    console.log(`Done ${done.length} / ${list.length}, remaining ${list.length - done.length}`)
    if (!done.length) return
    const nouns = new Map(), frags = new Map()
    for (const e of done) {
      const n = nounOf(e.catchphrase)
      nouns.set(n, (nouns.get(n) ?? 0) + 1)
      for (const f of fragments(stem(e.catchphrase), FRAGMENT_LEN)) frags.set(f, (frags.get(f) ?? 0) + 1)
    }
    const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([w, c]) => `${w} ${c}`).join(', ')
    console.log(`〜人 endings: ${nouns.get('〜人') ?? 0} (${(((nouns.get('〜人') ?? 0) / done.length) * 100).toFixed(1)}%)`)
    console.log(`Endings used: ${nouns.size}. Most common: ${top(nouns, 12)}`)
    console.log(`Most repeated ${FRAGMENT_LEN}-character wording: ${top(frags, 12)}`)
  },

  async review() {
    const list = loadWorklist().filter(e => e.catchphrase)
    const groups = new Map()
    for (const e of list) {
      const n = nounOf(e.catchphrase)
      if (!groups.has(n)) groups.set(n, [])
      groups.get(n).push(e)
    }
    const out = [`# Catchphrases for review (${list.length})`, '']
    for (const [n, es] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
      out.push(`## ${n} (${es.length})`, '')
      for (const e of es.sort((a, b) => a.catchphrase.localeCompare(b.catchphrase))) out.push(`- ${e.catchphrase}  \`${e.combination_key}\``)
      out.push('')
    }
    const file = path.join(ROOT, 'scripts/.gen/catchphrase-review.md')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, out.join('\n'))
    console.log(`Wrote ${file}`)
  },
}

const [cmd, ...args] = process.argv.slice(2)
if (!commands[cmd]) {
  console.log('Usage: node scripts/catchphrase.mjs worklist | next [n] | check <file> [--redo] | save <file> [--redo] | remaining | status | review')
  process.exit(1)
}
commands[cmd](...args).catch(e => { console.error(e.message); process.exit(1) })
