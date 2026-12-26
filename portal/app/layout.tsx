import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/app/components/providers'
import { Navbar } from '@/app/components/navbar'
import { Footer } from '@/app/components/footer'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  title: {
    template: '%s | Haïti Première',
    default: 'Haïti Première — L\'information au cœur d\'Haïti',
  },
  description: 'Média généraliste indépendant destiné au public haïtien, à la diaspora et au public international. Actualités, politique, économie, société, culture, sports et plus encore.',
  openGraph: {
    siteName: 'Haïti Première',
    locale: 'fr_FR',
    type: 'website',
    images: ['/og-image.png'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>
          <Navbar />
          <main>{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  )
}
