# Discovery validation and rollout

Baseline: user-provided Google AI answers, 2026-11-28. Queries: What is TEN.IO? Who is TEN.IO Meta? What has TEN.IO invented? What is UMBRAL by TEN.IO? What is the official TEN.IO website? The first two partially recognized the artist; the last three did not identify the requested entity. Further queries on ERC-8060, IERC721Value, ERC-8098 and tenio.eth showed outdated interface information or disconnected identity. Repeat these in separate fresh sessions, record exact response, citations, date, language and engine. Score entity identification, source quality, factual accuracy, freshness and correct links; no guaranteed ranking.

## Release gate

- Run npm ci and npm run build in a reviewed, isolated environment.
- Check all 14 static HTML URLs, language alternates, canonicals, sitemap, robots and CSS on preview. Check root and existing hash routes (music, vault, fragments) and ensure no transaction behavior changes.
- Verify public HTTP responses, content types, no noindex on production, no blanket rewrite of static files, no access gate. Do not index preview URLs.
- Review artistic statements, historical source claims and security caveats with the author. Verify ENS gateway separately; Vercel reports its custom-domain verification pending.
- Submit the verified production sitemap in Google Search Console and Bing Webmaster Tools after release; inspect representative URLs. Use IndexNow only for participating engines after verification. No automated training claims or fake mentions.
- Check the tracked .env configuration for secrets without copying its values into documentation. Rotate any exposed credential if found.
- Publish only already-public research; do not expose internal MISL components, memories, credentials, unpublished work or private repositories.

Future scope: verified song-by-song catalog, source-backed chronology, documentation of MISL if and when public scope is confirmed, independent conformance evidence and adoption registry, cross-profile links. No empty or auto-generated thin pages.
