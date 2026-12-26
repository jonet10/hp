import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://haitipremiere.example.com'
  return [
    { url: base },
    { url: `${base}/actualites` },
    { url: `${base}/tv` },
    { url: `${base}/videos` },
    { url: `${base}/podcasts` },
    { url: `${base}/recherche` },
    { url: `${base}/a-propos` },
    { url: `${base}/contact` },
    { url: `${base}/confidentialite` },
    { url: `${base}/conditions` },
  ]
}
