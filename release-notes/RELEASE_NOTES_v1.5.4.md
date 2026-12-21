# Content Safety Lock v1.5.4 — Refine Terms of Service scanning to eliminate false positives

## Downloads

| Browser | Asset | How to install |
|---|---|---|
| Firefox | `content-safety-lock-firefox-1.5.4.zip` | Unzip, then `about:debugging` → This Firefox → Load Temporary Add-on → `manifest.json` (or install the signed build from AMO) |
| Chrome / Edge / Brave / Opera | `content-safety-lock-chrome-1.5.4.zip` | Unzip, then `chrome://extensions` → Developer mode → Load unpacked → the unzipped folder |
| Safari (macOS) | `content-safety-lock-safari-1.5.4.zip` | Unzip, then `xcrun safari-web-extension-converter <folder>` and run the generated Xcode project |

## Changed

- **Drop ToS age-verification regexes**: Terms of Service scanning no longer runs `AGE_VERIFICATION_PATTERNS` or meta-tag vocabulary checks against full policy-page text, preventing false-positive blocks on mainstream retail, supplement, and SaaS sites that include standard "must be 18+" legalese or Acceptable Use clauses.
- **High-precision adult-declaration rules**: Replaced policy-page scanning with non-regex, sentence-scoped `match_all` / `match_none` rules targeting only explicit adult-site declarations (18 U.S.C. § 2257 compliance notices and explicit adult-content self-declarations), with exclusions for content denials and Acceptable Use prohibitions.
- **Safer fetching and cache invalidation**: Policy-page link discovery is now restricted to same-origin links (`terms of service`, `terms of use`, `terms and conditions`, `legal`, `2257`), cross-origin redirects are rejected, `<script>`/`<style>`/`<noscript>` blocks are stripped before scanning, block details include the matched rule ID and excerpt, and the policy cache version is bumped to invalidate stale entries.
