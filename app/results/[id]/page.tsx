import { Fragment } from 'react'
import { supabase } from '../../lib/supabase'
import { TRAITS, TRAIT_LABELS_JP, LEVEL_LABELS_JP } from '../../lib/config'
import type { Trait, TraitLevel } from '../../lib/config'
import { rawToPercentile } from '../../lib/scoring'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import ShareSection from './ShareSection'
import { GUIDES, isVisible } from '../../guide/guides'

export const metadata: Metadata = {
  title: 'あなたの診断結果',
}

type TraitScore = {
  raw: number
  percentile: number
  level: TraitLevel
}

type Response = {
  id: string
  raw_scores: Record<Trait, number>
  combination_key: string
}

async function getResponse(id: string): Promise<Response | null> {
  const { data, error } = await supabase
    .from('responses')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) return null
  return data
}

type Narrative = {
  catchphrase: string | null
  overview: string
  life_advice: string
  career: string
  romance: string
  overall_advice: string
}

// Display order and headings for the narrative sections.
const NARRATIVE_SECTIONS: { field: Exclude<keyof Narrative, 'catchphrase'>; title: string }[] = [
  { field: 'overview', title: 'あなたの人物像' },
  { field: 'life_advice', title: '人生と日常' },
  { field: 'career', title: '仕事・キャリア' },
  { field: 'romance', title: '恋愛' },
  { field: 'overall_advice', title: 'あなたへのメッセージ' },
]

// Narratives share the response's combination_key format ("high-very_low-…").
async function getNarrative(combinationKey: string): Promise<Narrative | null> {
  const { data, error } = await supabase
    .from('narratives')
    .select('catchphrase, overview, life_advice, career, romance, overall_advice')
    .eq('combination_key', combinationKey)
    .maybeSingle()

  if (error) console.error('Error loading narrative:', error)
  return data ?? null
}

// Narrative text is plain text with paragraphs separated by blank lines.
function toParagraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
}

// Splits a catchphrase where a line may break: after hiragana, before the next
// kanji or katakana. Without this, phones break lines in the middle of words.
function toPhraseChunks(text: string): string[] {
  return text.split(/(?<=[ぁ-ん])(?=[一-龠々ァ-ヴ])/)
}

// The closing words that name the person: 〇〇者, or for phrases ending in 人 the
// words describing them (中庸の人, 慎み深い人), since 人 alone says nothing.
const CATCHPHRASE_ENDING =
  /(?:(?:働き|しっかり)者|(?:あり)?(?:[一-龠々ァ-ヴ]+[いきぎしじちびみりえけげめれ])*[一-龠々ァ-ヴ]+[ぁ-ん]+人|[一-龠々ァ-ヴ]+)$/

function splitCatchphrase(text: string): { lead: string; ending: string } {
  const ending = text.match(CATCHPHRASE_ENDING)?.[0] ?? ''
  return { lead: text.slice(0, text.length - ending.length), ending }
}

function traitGuide(trait: Trait) {
  const guide = GUIDES.find(g => g.slug === trait)
  return guide && isVisible(guide) ? guide : null
}

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const response = await getResponse(id)
  if (!response) notFound()

  const scores: Record<Trait, TraitScore> = {} as Record<Trait, TraitScore>
  TRAITS.forEach(trait => {
    const raw = response.raw_scores[trait]
    const percentile = rawToPercentile(raw, trait)
    const combinationParts = response.combination_key.split('-')
    const level = combinationParts[TRAITS.indexOf(trait)] as TraitLevel
    scores[trait] = { raw, percentile, level }
  })

  const narrative = await getNarrative(response.combination_key)
  const catchphrase = narrative?.catchphrase ? splitCatchphrase(narrative.catchphrase) : null

  return (
    <main style={{ flex: 1, background: '#FAFAF8' }}>

      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '24px 20px 40px' }}>
        {/* First screen: catchphrase and all five traits, sized to fit one phone screenshot */}
        <div style={{ width: '32px', height: '3px', background: '#1D9E75', marginBottom: '11px' }} />
        {catchphrase ? (
          <>
            <p style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '0.08em', color: '#14604A', marginBottom: '16px' }}>
              診断結果
            </p>
            {/* Stored without the surrounding 「あなたは、「…」です」 */}
            <h1 style={{ fontSize: '15px', fontWeight: '400', color: '#666', lineHeight: '1.6', marginBottom: '36px' }}>
              あなたは、
              <span style={{ display: 'block', margin: '4px 0', fontSize: 'min(26px, 7vw)', fontWeight: '400', lineHeight: '1.55', color: '#2C2C2A', textIndent: '-0.5em', textWrap: 'balance', wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
                「{toPhraseChunks(catchphrase.lead).map((chunk, i) => (
                  <Fragment key={i}>{chunk}<wbr /></Fragment>
                ))}
                <span style={{ fontWeight: '700', color: '#1D9E75', whiteSpace: 'nowrap' }}>{catchphrase.ending}</span>」
              </span>
              です
            </h1>
          </>
        ) : (
          <h1 style={{ fontSize: '24px', fontWeight: '500', color: '#2C2C2A', marginBottom: '40px' }}>
            あなたの診断結果
          </h1>
        )}

        {/* Trait scores: a dot marks the position, the tick marks the 50th percentile */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {TRAITS.map(trait => {
            const { percentile, level } = scores[trait]
            return (
              <div key={trait}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    {/* Links to the trait's guide page once it is published */}
                    {traitGuide(trait) ? (
                      <Link href={`/guide/${trait}`} style={{ fontSize: '15px', fontWeight: '600', color: '#2C2C2A', textDecoration: 'underline', textDecorationColor: '#C4C4BC', textUnderlineOffset: '4px' }}>
                        {TRAIT_LABELS_JP[trait]}
                      </Link>
                    ) : (
                      <span style={{ fontSize: '15px', fontWeight: '600', color: '#2C2C2A' }}>
                        {TRAIT_LABELS_JP[trait]}
                      </span>
                    )}
                    <span style={{ fontSize: '12px', color: '#777', marginLeft: '10px' }}>
                      {LEVEL_LABELS_JP[level]}
                    </span>
                  </div>
                  <span style={{ fontSize: '16px', color: '#2C2C2A', fontVariantNumeric: 'tabular-nums' }}>
                    {percentile}
                    <span style={{ fontSize: '11px', color: '#777', marginLeft: '3px' }}>パーセンタイル</span>
                  </span>
                </div>
                <div aria-hidden style={{ position: 'relative', height: '1px', background: '#C9C9C1', margin: '13px 0 6px' }}>
                  <div style={{ position: 'absolute', left: '50%', top: '-4px', width: '1px', height: '9px', background: '#A5A59D' }} />
                  <div style={{ position: 'absolute', left: `${percentile}%`, top: '-6px', width: '13px', height: '13px', marginLeft: '-6.5px', borderRadius: '50%', background: '#1D9E75' }} />
                </div>
              </div>
            )
          })}
        </div>
        <p style={{ fontSize: '11px', color: '#777', marginTop: '22px', lineHeight: '1.6' }}>
          パーセンタイル：日本人100人を低い順に並べたときの位置
        </p>

        {/* Narrative */}
        {narrative && (
          <div style={{ marginTop: '56px', display: 'flex', flexDirection: 'column', gap: '40px' }}>
            {NARRATIVE_SECTIONS.map(({ field, title }) => (
              <section key={field} style={{ borderTop: '0.5px solid #E8E8E4', paddingTop: '32px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '500', color: '#2C2C2A', marginBottom: '16px' }}>
                  {title}
                </h2>
                {toParagraphs(narrative[field]).map((paragraph, i) => (
                  <p key={i} style={{ fontSize: '15px', color: '#444441', lineHeight: '1.9', marginBottom: '16px' }}>
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        )}

        <ShareSection url={`${process.env.NEXT_PUBLIC_SITE_URL}/results/${id}`} />

        {/* Retake */}
        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <a href="/survey" style={{ fontSize: '14px', color: '#1D9E75', textDecoration: 'none' }}>
            もう一度診断する →
          </a>
        </div>
      </div>
    </main>
  )
}