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
