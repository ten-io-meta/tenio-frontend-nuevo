# UMBRAL mobile experience — release gates
Base: 1292d425f226c8f018ee1c0def20ed042240e887. Social login is paused; no Privy/Para code or dependencies in this branch. No modifications to mint, burn, withdrawal, chain checks, wallet selection, contract addresses or metadata rules.
Pass 1: mobile artwork before financial panel; touch targets; safe-area support; direct channel anchor; compact navigation, responsive receipt and archive controls. No claim of perfect rendering or media performance before tests.
Acceptance: 320/360/390/430/768 CSS px, landscape, Spanish/English, visible focus, reduced motion, no horizontal overflow, scroll and direct channel navigation, poster/loading/retry, audio opt-in, receipt visibility, cancel and error paths. Existing local EVM checks must pass. Check real iOS Safari and Android Chrome/wallet browser separately; no live transactions for UI tests. Validate ENS/IPFS gateway and Vercel preview before merging and publishing. Pass 2: cinematic artwork and mint receipt polish, verified token-specific media, personal gallery, measured loading performance. Public site stays unchanged until explicit release.

## Visual manifesto / Pass 2
1. Original artwork first; never substitute invented artwork for the actual piece.
2. Cinematic composition, negative space and readable type, not effects for their own sake.
3. Sound is voluntary; reduced motion respected.
4. Sequence: title, artwork, narrative, acquisition, personal gallery, collection evidence.
5. One main invitation; distinguish navigation from transactions.
6. Price, gas, verified network, redemption and irreversible burn remain explicit before consent.
7. Gallery is ownership-led, not a financial inventory; preview is not claimed as individual NFT metadata.
8. Receipt celebrates confirmed emission only, distinguishes testnet, retains exact token and independent evidence.
9. No new dependency, font, tracker, automatic signing or provider integration.
10. Real-device performance, accessibility and ENS/IPFS evidence before release.

Pass 2 implements the portal layout and receipt seal, reorders the existing panels without changing financial handlers, adds a channel action after inspection succeeds, and adds Chromium responsive checks to the local EVM harness. Tests pending; physical-device and gateway checks still required.

## Pass 3 — external wallet mobile entry
MetaMask official dapp navigation: https://docs.metamask.com/metamask-connect/evm/guides/metamask-exclusive/use-deeplinks/ . Use documented HTTPS /dapp/ link with approved TEN.IO origin host only; no query, fragment, credentials, arbitrary remote host, payment deeplink, SDK or relay. Explicit tap only. If no provider is detected, show MetaMask navigation and Rabby copy/paste instructions; existing injected wallet discovery remains unchanged. Rabby official EIP-6963 integration: https://rabby.io/docs/integrating-rabby-wallet . A supported arbitrary-dapp direct Rabby URL was not confirmed; manual in-app browser fallback rather than invented scheme. WalletConnect / MetaMask Connect relay integration is deferred pending independent dependency screening and project/origin configuration. No social auth. Automated tests validate allowlist and malicious inputs; real Android/iOS navigation, wallet selection and rejection still required. Preview access may require Vercel login. No production merge or live mint.

## Pass 3 follow-up — local evidence and release blocker
Run 46190732465 passed: five mobile widths without overflow, 390px receipt within viewport, 3 approved navigation links and 10 rejected inputs, local mint/transfer/burn/withdrawal and cancellation. Run 46190732433 failed the historical-reference assertion because it selected the first .data-source after narrative reordering (mint prices, not collection statistics); scope the existing assertion to collection-panel, retain historical labels and all other checks. Extend full local transaction scenario to 390px mobile viewport and exercise receipt-to-channel action and visible heading. Video decoded locally at 720×1080 and 21.54771s; no external gateway or native wallet-app launch proven. Native Android/iOS handoff remains unverified. No production release until regressions green and explicit review; publish only verified dist to IPFS, then owner signs ENS contenthash update, preserving prior CID for rollback.

## Pass 4 — mineral visual identity
User approved #08090A / #26292C / #53585E / #A8ACB0 / #E8E6E1. Apply across responsive UMBRAL, archive, 50 static discovery pages and receipts, use system serif for editorial headings and sans-serif for controls/body. No lava, texture assets, new fonts, SDKs, changes to content or financial handlers. Preserve green only for verified status and muted warm caution for destructive operations. Video container uses measured 2:3 aspect rather than 9:16; original asset untouched. Compact mobile header; no persistent bottom bar in this pass to avoid obscuring content and native wallet dialogs. Validate preview on desktop/mobile before release; no ENS changes.

## Pass 5 — legibility and collection visibility
User feedback: desktop too dark and lifetime collection counts too far below the fold. Lighten to graphite (#202225 / #303338), stronger text contrast, body 17px, preserve serif headings and original art. Put lifetime cap and four counts in hero using same derived state, explicit historical/verified block label and link to detailed lifecycle. No invented live values, no financial handler changes. Correct secondary modal button contrast. CI includes summary consistency and live count update checks. Preview first; physical wallet handoff remains unverified; no ENS update.
