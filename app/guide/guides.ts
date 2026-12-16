// The guide pages (/guide/<slug>). The text of each page is in content/guide/<slug>.md.
// A page with published: false is only visible on the local dev server, never on the live site.
export const GUIDES = [
  {
    slug: 'big-five',
    title: 'ビッグファイブとは？',
    description: 'ビッグファイブ（5因子モデル）とは何か、どのように性格を測るのかを解説します。',
    published: false,
  },
  {
    slug: 'openness',
    title: '開放性とは',
    description: 'ビッグファイブの「開放性」の意味と、高い人・低い人の特徴を解説します。',
    published: false,
  },
  {
    slug: 'conscientiousness',
    title: '誠実性とは',
    description: 'ビッグファイブの「誠実性」の意味と、高い人・低い人の特徴を解説します。',
    published: false,
  },
  {
    slug: 'extraversion',
    title: '外向性とは',
    description: 'ビッグファイブの「外向性」の意味と、高い人・低い人の特徴を解説します。',
    published: false,
  },
  {
    slug: 'agreeableness',
    title: '協調性とは',
    description: 'ビッグファイブの「協調性」の意味と、高い人・低い人の特徴を解説します。',
    published: false,
  },
  {
    slug: 'neuroticism',
    title: '神経症傾向とは',
    description: 'ビッグファイブの「神経症傾向」の意味と、高い人・低い人の特徴を解説します。',
    published: false,
  },
  {
    slug: 'mbti',
    title: 'ビッグファイブとMBTIの違い',
    description: 'ビッグファイブとMBTIは何が違うのか。測り方や結果の見方の違いを解説します。',
    published: false,
  },
] as const

export type Guide = (typeof GUIDES)[number]

export function isVisible(guide: Guide) {
  return guide.published || process.env.NODE_ENV === 'development'
}
