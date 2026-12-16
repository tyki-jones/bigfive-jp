import type { MDXComponents } from 'mdx/types'
import Link from 'next/link'

// Required by @next/mdx. Links inside the site use Next.js navigation; others open as normal links.
const components: MDXComponents = {
  a: ({ href = '', children }) =>
    href.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
}

export function useMDXComponents(): MDXComponents {
  return components
}
