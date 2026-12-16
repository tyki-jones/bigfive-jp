import type { Metadata } from 'next'
import Link from 'next/link'
import { GUIDES, isVisible } from './guides'
import styles from './guide.module.css'

export const metadata: Metadata = {
  title: 'ガイド',
  description: 'ビッグファイブ性格診断の5つの特性や、MBTIとの違いを解説するガイドです。',
}

export default function GuideIndexPage() {
  const guides = GUIDES.filter(isVisible)

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <div className={styles.article}>
          <h1>ガイド</h1>
          <p>ビッグファイブの5つの特性や、ほかの性格診断との違いを解説します。</p>
        </div>
        {guides.length === 0 ? (
          <p className={styles.guideDescription}>準備中です。</p>
        ) : (
          <ul className={styles.guideList}>
            {guides.map(g => (
              <li key={g.slug}>
                <Link href={`/guide/${g.slug}`}>
                  {g.title}
                  <span className={styles.guideDescription}>{g.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/survey" className={styles.cta}>無料で診断を受ける →</Link>
      </div>
    </main>
  )
}
