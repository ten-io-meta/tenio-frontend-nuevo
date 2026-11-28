# Privy dependency security admission record — 2026-11-28

Status: BLOCKED. No deployment, real funds or merge. Do not weaken existing release gates.

## Observations
- SDK 3.7.0: workflow 46186991903, 31 npm audit findings (20 high, 11 moderate).
- SDK 3.52.1: workflow 46187285798, 12 high findings; audit fails and compilation is skipped. Existing eight UMBRAL workflows passed.
- Downloaded lockfile artifact 15280490280; ZIP SHA-256 independently checked: c991c030eef6ea93f8605762eafebe8fd3d79051ee9c1868d67216348aff4f21.
- Advisory https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 identifies zod <4.6.6, resource exhaustion, high severity; 4.6.6 is patched.
- Lock graph: react-auth 3.52.1 requires walletconnect/ethereum-provider 2.26.0, which requires reown/appkit 1.8.19, whose appkit-wallet 1.8.19 requires zod 3.22.4 exactly. Reown appkit-utils also brings base-org/account 2.4.0, requiring coinbase/cdp-sdk ^1.0.0; resolved cdp-sdk 1.62.0 requires zod ^3.25.76, resolved 3.25.76. Nested abitype 1.0.6 expects Zod 3. x402/core and x402/evm 2.32.0 already resolve patched Zod 4.6.7. This is not evidence of a compromise or of exploitability of the prototype.
- npm reports 12 high findings through the dependency graph, not necessarily 12 distinct underlying advisories.

## Remediation policy
- Never force a cross-major Zod override or use npm audit fix --force to obtain a green check. No advisory exclusions, no omission of production dependencies, no acceptance of unreviewed SDK downgrade.
- Seek a supported upstream React SDK release whose complete graph resolves to patched versions, or obtain a documented compatible remediation from Privy. Evaluate a different supported provider in isolation if upstream cannot resolve it. The low-level Privy JS SDK is not a production substitute without vendor guidance.
- Preserve full audit JSON, versioned lockfile and evidence. Review package licences as well as integrity and compatibility. After a clean candidate, commit the exact reviewed lockfile and require npm ci with no regeneration for release.
- Zero known high/critical audit findings is necessary but not sufficient. Require successful compilation, browser checks, negative origin and login controls, explicit user confirmation, session invalidation, MFA enrollment, independent export/recovery, no delegated signer and mobile physical-device tests. No live purchases until all gates pass. 
- Existing allowlist remains enabled; new testers must be invited before accessing the lab. Privy documents verified-email OAuth restrictions at https://docs.privy.io/user-management/users/managing-users/allowlist.
