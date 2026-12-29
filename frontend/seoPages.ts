import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { metadata, origin, pages } from './src/seo'

export function seoPages(): Plugin {
  return {
    name: 'compick-seo',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) return
      const output = dir
      const template = readFileSync(join(dir, 'index.html'), 'utf8')
      function render(route: string, file: string) {
        const { title, description, robots, url } = metadata(route)
        const tags = [
          `<title>${title}</title>`,
          `<meta name="description" content="${description}">`,
          `<meta name="robots" content="${robots}">`,
          `<meta property="og:title" content="${title}">`,
          `<meta property="og:description" content="${description}">`,
          ...(url ? [`<link rel="canonical" href="${url}">`, `<meta property="og:url" content="${url}">`] : []),
        ]
        writeFileSync(join(output, file), template.replace(/<title>.*?<\/title>/, tags.join('\n    ')))
      }
      const paths = Object.keys(pages)
      for (const route of paths) {
        render(route, route === '/' ? 'index.html' : route.slice(1).replaceAll('/', '-') + '.html')
      }
      render('/private', 'app.html')
      const urls = paths.map(route => `  <url><loc>${origin}${route}</loc></url>`).join('\n')
      writeFileSync(join(dir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>\n`)
      writeFileSync(join(dir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`)
    },
  }
}
