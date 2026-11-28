# TEN.IO — Universal onboarding and mobile experience

Status: research and implementation plan; not a production integration.
Baseline: 1292d425f226c8f018ee1c0def20ed042240e887.

## Architecture
- Preserve existing injected wallet discovery and explicit session selection. Do not mutate window.ethereum.
- Treat Privy as an optional adapter, not as the source of NFT ownership. Ethereum is the ownership authority.
- Prototype user-controlled Ethereum EOA wallets with Google, X and email authentication; verify availability and recovery settings in the dashboard. Existing users must explicitly choose whether to connect an existing wallet or create a new one.
- No application-controlled wallets, delegated signing, server-side custody, private key collection, secret logging or automatic transaction approval. Export only through the provider's secure user-facing interface. Require explicit account and chain validation before every write. Logout invalidates all local wallet state.
- Do not claim social login portability between providers: the same Google identity can derive a different address. Prove independent recovery of the original address with an external wallet; document limits if the provider disappears before export. No forced NFT migration.
- Keep the first prototype isolated, disabled in production and without real funds; use a separate development Privy app and explicit allowlisted origins. No secrets in Vite environment variables or static IPFS artifacts. Public app ID only. Do not broaden CSP without review.
- Validate ENS/IPFS origin and OAuth callback compatibility separately from Vercel. If social login cannot operate safely on the ENS gateway, preserve external wallet access there and do not claim parity.

## Mobile acceptance
- Test 320, 360, 390, 430 and 768 CSS pixel widths, landscape, touch, keyboard and reduced motion; no clipping or inaccessible controls; safe areas and 44px targets.
- Artwork first, voluntary sound, poster and low-bandwidth fallback, lazy media and clear loading/error states. Retain explicit distinction between collection preview and token metadata.
- Accessible bilingual onboarding, channel, acquisition and receipt; keep full price, gas, irreversible burn and ownership disclosures visible at decision points.
- Real Android Chrome and iOS Safari checks, plus mobile wallet browser and recovery; simulated browser tests are not a substitute.

## Release gates
1. Verify pinned SDK, lockfile, dependency audit, CSP, no secret leakage; preserve existing CI and EVM assertions.
2. Prove login, logout, cancellation, duplicate identity handling, explicit wallet selection, existing wallet compatibility, stale session invalidation and no automatic signing.
3. With an isolated test wallet and no real funds, export using the user-facing flow, import into an independent wallet, verify identical address, signature challenge and test NFT ownership; demonstrate independent access without TEN.IO or Privy. Record evidence without keys or tokens.
4. Confirm pricing and quota behavior in writing, including access for existing users at limits. Monitor usage thresholds 350/400/450 before any paid commitment; no automatic upgrade authorized.
5. Card purchase is a separate phase: verify region, minimum, fees, KYC and provider responsibility before implementation; no TEN.IO custody.
6. Require mobile checks and separate Vercel preview and IPFS/ENS validation before merge. Never modify UMBRAL Solidity contracts for this phase.
