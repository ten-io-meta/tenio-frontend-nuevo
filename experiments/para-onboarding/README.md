# TEN.IO — Para candidate, beta only

The provider-neutral session boundary is an offline mock-tested starting point, not an operational integration or a security boundary on its own. No SDK installed, no private keys, no transactions or production deployment. Existing UMBRAL remains unchanged. The address returned by a future provider adapter must be obtained from authenticated provider state, not arbitrary user input. The beta field is not independent proof of environment; validate actual SDK configuration in integration tests. Session invalidation at the provider and concurrent login/logout must be verified before live usage.

Preserve the visual direction in the Privy experiment: artwork-first, Spanish/English, mobile, visible loading and errors, clear recovery education. Build the Para adapter only after reviewing the vendor's supported v3 Web SDK integration and two underlying advisories. No cross-major overrides and no hidden signing.

## Comparison (run 46187959140)
- Para Web 3.30.0: 7 low, 8 moderate, 0 high, 0 critical. 168 dependencies reported. Two underlying advisories: GHSA-378v-28hj-76wf (bn.js infinite loop) and GHSA-848j-6mx2-7j84 (elliptic cryptographic implementation). npm audit reports no automatic fix for the graph. Review actual cryptographic reachability and supported remediation with vendor; no production acceptance by severity alone.
- Para React 3.30.0: 15 low, 45 moderate, 50 high, 1 critical. Rejected.
- Privy Core 0.81.0: zero findings; fallback research candidate only.
- MetaMask Embedded 11.4.3: 6 low, 13 moderate, zero high/critical; fallback research only.
- Privy React 3.52.1: 12 high, blocked (run 46187285798).

Evidence: https://github.com/ten-io-meta/tenio-frontend-nuevo/actions/runs/46187959140
Para Web artifact 15280271634; audit and lock are in artifact. A reviewed immutable copy must be retained before deployment.

## Beta setup
Official portal: https://developer.getpara.com/ . Create separate beta project, no payment plan, no production key, no delegated or server signing. Do not send API keys via chat. Determine which browser credential is explicitly public and scope it to the exact preview origin after it exists. Verify Google/X/email, EVM only, passkey enrollment, hosted recovery and user-only export. No real assets; independently import a test wallet, compare address, validate challenge and test ownership. Obtain vendor response on elliptic/bn.js and security audits. Confirm terms and limits before launch.
