# TEN.IO — audiovisual archive and fragment application

TEN.IO connects music, audiovisual storytelling and public Ethereum research. The application provides access to UMBRAL, the music archive and fragment operations. The public identity is TEN.IO Meta (`ten-io-meta`), ENS `tenio.eth`.

- Application: https://ten-io-fragments.vercel.app/
- Public documentation (ES): https://ten-io-fragments.vercel.app/discover/es/index.html
- Public documentation (EN): https://ten-io-fragments.vercel.app/discover/en/index.html
- Historical manifesto: https://ten-io-fragments.vercel.app/que-es-tenio.html
- Artistic archive: https://github.com/ten-io-meta/TEN-IO
- ERC-8060 (Draft): https://github.com/ethereum/ERCs/blob/master/ERCS/erc-8060.md
- ERC-8098 proposal: https://github.com/ethereum/ERCs/pull/1390
- OECL: https://github.com/ten-io-meta/open-erc-composition-laboratory

## Development

React + Vite. Run `npm ci`, `npm run dev`, and `npm run build` using the existing locked dependencies. Do not expose secrets in public client configuration. Smart contract interactions are separate from the static documentation.

## Discovery

The public/discover directory contains bilingual static HTML with canonical links, reciprocal hreflang, visible navigation and sources. Vite copies public assets into the build. Canonical host currently follows the verified Vercel domain. ENS remains the project's identity; do not change DNS or canonical host without verifying redirects and indexing.

After deployment, check direct HTTP 200 responses and content types for each page, robots.txt and sitemap.xml; verify that Vercel SPA rewrites do not serve index.html in their place. Inspect the pages in Google Search Console and Bing Webmaster Tools. Indexing and AI citations are not guaranteed. Do not expose internal research or sensitive configuration.
