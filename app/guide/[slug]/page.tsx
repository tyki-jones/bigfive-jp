import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { GUIDES, isVisible } from '../guides'
import styles from '../guide.module.css'

type Props = { params: Promise<{ slug: string }> }

function findGuide(slug: string) {
  const guide = GUIDES.find(g => g.slug === slug)
  return guide && isVisible(guide) ? guide : null
}

export function generateStaticParams() {
  return GUIDES.map(({ slug }) => ({ slug }))
}

// Any other /guide/... address is a 404.
export const dynamicParams = false

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = findGuide((await params).slug)
  if (!guide) return {}
  return { title: guide.title, description: guide.description }
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params
  const guide = findGuide(slug)
  if (!guide) notFound()

  const { default: Content } = await import(`@/content/guide/${slug}.md`)
  const others = GUIDES.filter(g => g.slug !== slug && isVisible(g))

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        {!guide.published && (
          <p className={styles.draftNote}>下書き：このページはまだ公開されていません（ローカルでのみ表示）。</p>
        )}
        <article className={styles.article}>
          <Content />
        </article>

        <Link href="/survey" className={styles.cta}>無料で診断を受ける →</Link>

        {others.length > 0 && (
          <nav className={styles.footer} aria-label="ほかのガイド">
            <p className={styles.footerTitle}>ほかのガイド</p>
            <ul className={styles.guideList}>
              {others.map(g => (
                <li key={g.slug}><Link href={`/guide/${g.slug}`}>{g.title}</Link></li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </main>
  )
}
