# Discovery validation and rollout

Baseline: user-provided Google AI answers, 2026-11-28. Queries: What is TEN.IO? Who is TEN.IO Meta? What has TEN.IO invented? What is UMBRAL by TEN.IO? What is the official TEN.IO website? The first two partially recognized the artist; the last three did not identify the requested entity. Further queries on ERC-8060, IERC721Value, ERC-8098 and tenio.eth showed outdated interface information or disconnected identity. Repeat these in separate fresh sessions, record exact response, citations, date, language and engine. Score entity identification, source quality, factual accuracy, freshness and correct links; no guaranteed ranking.

## Release gate

- Run npm ci and npm run build in a reviewed, isolated environment.
- Check all current static HTML URLs, language alternates, canonicals, sitemap, robots and CSS on preview. Check root and existing hash routes (music, vault, fragments) and ensure no transaction behavior changes.
- Verify public HTTP responses, content types, no noindex on production, no blanket rewrite of static files, no access gate. Do not index preview URLs.
- Review artistic statements, historical source claims and security caveats with the author. Verify ENS gateway separately; Vercel reports its custom-domain verification pending.
- Submit the verified production sitemap in Google Search Console and Bing Webmaster Tools after release; inspect representative URLs. Use IndexNow only for participating engines after verification. No automated training claims or fake mentions.
- Check the tracked .env configuration for secrets without copying its values into documentation. Rotate any exposed credential if found.
- Publish only already-public research; do not expose internal MISL components, memories, credentials, unpublished work or private repositories.

Future scope: verified song-by-song catalog, source-backed chronology, documentation of MISL if and when public scope is confirmed, independent conformance evidence and adoption registry, cross-profile links. No empty or auto-generated thin pages.

## Phase 2 — controlled expansion

- Public source snapshot: https://github.com/ten-io-meta/tenio-frontend-nuevo/blob/517be2ac2d096b87455f2f389f9fe8b6871880d9/src/data/fragments.js. It lists 108 audiovisual records and metadata for F00–F11; F11 has no listed video record. Historical numbering differs from the Vault, so historical Osaka is documented separately. No claim of 108 distinct works, 101 released songs or minted NFTs.
- Added a bilingual catalog, documented narrative arcs, ecosystem map, OECL scope, historical contract references and an adoption evidence registry. No private MISL architecture, no new dependencies and no transaction code changes.
- `npm run check:discovery` is now a build gate checking language alternates, canonical links, JSON-LD syntax, internal links, reachability and sitemap coverage. HTTP checks and human review are still required. Preview URLs remain noindex.

## Phase 3 — discovery evaluation and source connections

The 60-query bilingual benchmark in discovery-benchmark.json measures visibility separately from factual accuracy, without assuming every relevant search must mention TEN.IO. No live search benchmark has yet been executed for this phase. Production publication and crawler checks are still required.

The tracked frontend .env at the baseline commit was classified without recording values: six VITE_ fields, consisting of public contract addresses, numeric offsets and IPFS locators. No apparent secret in that file; this is not a full history or dependency audit.

## Phase 4 — hardening only

No added public content. Replace the blanket SPA fallback with the two existing explicit /vault and /app rewrites; verify actual 404s after deployment. Scope deny-by-default CSP, frame denial, restrictive Permissions-Policy and no-referrer to /discover only. Apply nosniff and strict-origin-when-cross-origin globally. Keep application scripts, media and wallet functionality outside the restrictive CSP. Keep static links in the root fallback and render the same destination in the existing app navigation. No change to transaction logic, smart contracts, dependencies or lockfile. The build gate now checks static-document policy, 12 negative fixtures, configuration and navigation source. Add read-only GitHub Actions validation without secrets or dependency installation. Branch protection requires a separate repository administration action; workflow existence does not enforce a merge gate. Verify preview headers and negative HTTP paths; browser/wallet and deployed contract tests remain separate release gates. Do not submit indexing or merge until reviewed.

## Phase 5 — release validation only

The existing 48 public pages are frozen. Add a local built-site Chrome regression (desktop/mobile document link visibility, Vault, Music and fragment navigation; mock wallet connection/rejection). HTTPS network requests are blocked in the browser test; there is no private key or real wallet. All unrecognized mock RPC methods reject, and any observed signing/transaction request fails the test. This does not validate mint/burn, actual wallet extensions, remote media playback or deployed contract behavior. Separate lockfile npm audits cover production and all dependency categories; an audit failure remains a release blocker, not a waived result. No dependency or transaction code changes.

Open audit findings: the frontend's checked-in Mainnet configuration uses 0x841c6a8e1858fd7daf25824e4d305ff06bd7a525, distinct from the historical addresses. The unflattened UmbralFragmentV2.sol is empty. Verify effective production configuration, authenticated source, compiler settings and deployed runtime at a fixed block before asserting safety. Pre-existing read helpers may substitute zero for RPC errors and request wallet network switches during reads; require separate fail-closed transaction/display review. ENS gateway resolves via ENS contenthash, not ordinary DNS control over eth.limo; Vercel's custom-domain verification remains pending. Do not change ENS, DNS or chain state. Main branch rules require administrator action; checks alone do not protect it.

## Phase 6 — remediation and isolation (2026-11-28)

- Non-forced npm repair reduced the complete audit from 53 to 29 and production audit to zero. The remaining reports were concentrated in legacy Solidity build/test tools. A frontend-only candidate removed the Solidity-only npm dependencies, and the candidate's complete and production audits returned zero; navigation and financial safety tests passed. The candidate manifest and npm-generated lock are now tracked. CI rejects reintroduction of legacy tools into the frontend dependency tree. Historical Solidity sources/config/tests remain unchanged; the old toolchain is preserved in commit 517be2ac2d096b87455f2f389f9fe8b6871880d9, not installed or certified. Do not execute old transaction scripts or unreviewed vulnerable toolchains. Migrate Solidity tests to an independently audited isolated environment before use.
- Financial reads now fail closed, check chain and known contract, query a single block, validate bigint reserve arithmetic, show unavailable values as unknown, require explicit network switching, and bind writes to the intended account/network. Receipt events are used instead of collection counters. Financial and browser regressions are synthetic; no actual signing or successful mint/burn transaction evidence yet. Do not infer safety of deployed funds.
- Production JavaScript contains both checked-in public contract addresses; Vercel lists six client configuration keys and no fixed-address override. Read-only dual-RPC checks record a finalized block, reserve state and ERC-165 response, plus ENS contenthash and Sourcify lookup status. Exact local source/bytecode comparison, compiler settings and EVM execution proofs remain separate gates. No ENS or Vercel production setting changed.

## Phase 7 — isolated EVM validation

Main protection is active with strict up-to-date policy, no bypass actors and three required GitHub Actions checks (ruleset 28273247). Introduce a separate Foundry local EVM suite (release v1.10.1, SHA-256 pinned archive, compiler 0.8.30, Cancun, optimizer 200). The source is the existing flattened historical file copied into a temporary build directory, removing only a UTF-8 BOM if present. These settings are a test hypothesis, not evidence of original deployment settings. No npm Solidity tooling, fork, RPC, funded wallet, broadcasting or contract source edits. Tests cover mint pricing, exact redemption, transfer, owner authorization, double burn, cap, surplus, failed refund rollback, reentrancy, reserve fuzzing and ERC-165 distinction. The suite is not a deployed-bytecode audit. Report actual CI outcomes separately.

The historical flattened file is UTF-16; decode strictly into a temporary UTF-8 copy, preserve original bytes and report both SHA-256 hashes. Initial local suite compiled after encoding correction: 12 passed, 1 failed due to a test ordering bug (surplus() evaluated after expectRevert). Move that read before the expectation; retain the same negative condition. Initial provenance queries against an older block failed provider availability; retry at a common recent finalized block while requiring unchanged runtime hash and provider agreement. No release gate is waived.

## Phase 8 — integration and publication preparation

Local browser/EVM integration: checksum-pinned solc and Anvil, loopback endpoint only, isolated accounts and a locally deployed contract, with build-time contract override. Browser wallet allows only selected reads and local-target transactions. Test mint, burn cancellation, external transfer, recipient burn, owner withdrawals and reserve. No actual wallet extension or public chain transaction. Local transfer is not a frontend feature. Refresh after a confirmed receipt invalidates the previous polling loop and reloads both stats and holdings for the current context. Sepolia probe requires at least two consistent block-pinned RPCs and validates reserve arithmetic without signing. Results must be checked, not assumed.

## ENS/Vercel release procedure (not executed)

1. Use one reviewed Git commit, one canonical production origin (currently https://ten-io-fragments.vercel.app), and the same build inputs for Vercel and IPFS. Keep ENS as a secondary access path; do not present the gateway as a Vercel custom domain. Confirm current ENV overrides and chain addresses without printing credentials.
2. Build in an isolated runner; produce a sorted SHA-256 manifest of dist, inspect for unexpected private files, verify sitemap and canonical paths and test static files on the chosen gateway. IPFS has no Vercel routing or header guarantees; test the actual gateway behavior separately. Avoid publishing a build with an unverified wallet surface or unintended indexability.
3. Require matching approved artifact hashes and reviewed preview/production checks. Pin the directory with the user's approved provider and independently verify its CID and contents before any ENS update. Do not substitute a generated CID for a confirmed pin. No pinning service or write authorization assumed.
4. Separately obtain explicit approval for the ENS contenthash transaction; validate resolver, owner/authorized account and chain, exact contenthash and rollback record. Never sign here. After finalization, check multiple gateways, assets, routes, canonical and robots policy. Retain previous CID for rollback. Submit sitemap only when production/indexability verified.
