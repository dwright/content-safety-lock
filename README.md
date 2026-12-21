# Content Safety Lock

> **Smarter content filtering for Firefox, Chrome and Safari — no subscription, no cloud, no compromises.**

[![Firefox Add-on](https://img.shields.io/badge/Firefox-Add--on-orange?logo=firefox)](https://addons.mozilla.org/en-US/firefox/addon/content-safety-lock/)
[![Chrome](https://img.shields.io/badge/Chrome-Submitted%20to%20Web%20Store-yellow?logo=googlechrome)](#installation)
[![Safari](https://img.shields.io/badge/Safari-Build%20from%20source-lightgrey?logo=safari)](documentation/BUILDING.md)
[![Version](https://img.shields.io/badge/version-1.5.4-blue)](CHANGELOG.md)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue)](LICENSE)
[![Privacy: 100% Local](https://img.shields.io/badge/Privacy-100%25%20Local-brightgreen)](#privacy-first-by-design)

---

## Why Content Safety Lock is Different

Most content filters work by consulting a blocklist — a centrally maintained database that someone has to manually curate, that costs money to operate, and that knows every site you visit. **Content Safety Lock takes a fundamentally different approach.**

### 1. It trusts publishers, not gatekeepers

Thousands of adult websites voluntarily label their content using open standards: the **RTA (Recreational Technology Association) label**, **ICRA/SafeSurf ratings**, and HTML meta tags like `rating=adult`. Content Safety Lock reads these signals directly from the page — the same way a responsible website intends them to be used.

**Your browsing stays on your computer. Always.**

### 2. It blocks content, not entire sites

Because filtering happens at the page level, the extension can make surgical decisions:

- Block NSFW posts on Reddit **without** blocking Reddit itself
- Hide mature-rated products on Amazon **without** blocking the store
- Filter explicit content on Tumblr **per post**, not per blog
- Filter labeled content on Bluesky based on official moderation labels
- Enforce SafeSearch on Google, Bing, YouTube, and more

No more choosing between "block the whole site" or "see everything."

### 3. No subscription. No account. No cost.

There is no database to maintain and no cloud service to pay for. The work happens in real time, locally, using signals the publishers themselves provide. Install it once and it works — forever.

---

## Who It's For

| Audience | Use Case |
|----------|----------|
| **Adults seeking self-control** | Set a time-locked commitment to stay clean — with anti-tamper tools that make it genuinely hard to cheat |
| **Parents** | Configure category-based filtering with a PIN-protected settings page, safe-search enforcement, and per-site block lists |
| **IT administrators** | Deploy managed policy via Firefox or Chrome/Edge enterprise policy to enforce settings across a fleet |

---

## Feature Highlights

### Self-Lock — A Commitment Tool for Adults

Self-Lock is the most distinctive feature of this extension. You set a duration — minutes, hours, days, weeks, even months — and the General settings tab becomes read-only until the timer expires.

**What makes it hard to cheat:**

- **Mandatory cool-down period** — Even if you allow early unlock, you must wait a configurable delay (minutes to hours) before the lock releases. There is no "just this once" button.
- **Commitment passphrase** — Set a passphrase *before* you activate the lock. You cannot change or remove it while the lock is running, so a moment of weakness cannot undo your earlier commitment.
- **Typing verification** — To request early unlock you must type out a randomly generated phrase in full. Impulsive taps don't count.
- **Mastermind puzzle unlock** *(new in 1.4)* — Replace the passphrase flow with a Mastermind-style color-sequence puzzle. Every wrong guess can add time to the lock, turning impatience into a longer commitment.
- **Clock manipulation protection** — Attempting to trick the lock by rolling back your system clock is detected and backfires: the lock duration is extended by exactly the amount you tried to shave off.

---

### Safe Request Mode — Enforce Safe Search at the Network Level

Before a page even loads, Content Safety Lock modifies outbound requests to major platforms to enforce their own safe-content modes.

| Service | What it does |
|---------|--------------|
| **Google** | Enforces SafeSearch |
| **Bing** | Enforces Strict mode (`adlt=strict`) |
| **Yahoo** | Enforces Strict mode |
| **DuckDuckGo** | Enforces Safe mode |
| **YouTube** | Enforces Restricted mode (Strict or Moderate) |
| **Reddit** | Filters NSFW posts from API responses |
| **Tumblr** | Removes mature/explicit/adult posts from feeds |
| **Bluesky** | Filters posts by official moderation labels; controls age & adult content settings |

> Safe Request Mode uses `declarativeNetRequest` on Chrome MV3, Safari MV3, and
> Firefox MV2, with blocking `webRequest` as a fallback on Firefox versions
> without DNR.

---

### Parental Controls — Surgical, Category-Based Filtering

The General settings tab gives parents and administrators fine-grained control over what gets blocked.

**Content categories** — Enable or disable blocking independently for:
- Sexual / Nudity
- Violence
- Profanity
- Drugs / Alcohol
- Gambling

**Allow-list and block-list** — Whitelist trusted domains or force-block specific sites regardless of label status.

**Settings PIN** — Protect the settings page with a PIN. When a PIN is set, the settings view locks automatically after 5 minutes of inactivity and can be manually locked with a single click.

**Adult Product Sales** — Detect and remove adult-oriented product tiles from Amazon without blocking the store (uses server-emitted category labels, not keyword matching).

---

### Advanced Detection — Beyond Simple Meta Tags

Content Safety Lock layers multiple detection methods so content can't easily slip through:

- **RTA label** (`RTA-5042-1996-1400-1577-RTA`) — the most widely deployed voluntary adult content signal on the web
- **ICRA / SafeSurf PICS ratings** — parses structured ratings for sexual content, violence, profanity, drug references, and gambling
- **HTML meta tags** — `rating=adult`, `rating=mature`, `rating=restricted`
- **18 U.S.C. § 2257 compliance links** — detects the legal compliance statements that adult content producers in the US are required to publish, providing an additional signal even when explicit labels are absent
- **Terms of Service / legal page declarations** — scans same-origin Terms of Service and legal pages for high-precision adult-site declarations (18 U.S.C. § 2257 compliance notices and explicit adult-content self-declarations) while ignoring standard 18+ age boilerplate and Acceptable Use prohibitions
- **Dynamic content detection** — a `MutationObserver` catches labels injected by JavaScript after the initial page load (single-page apps, infinite scroll)
- **Iframe detection** — embedded frames with adult labels are blocked independently

---

### Managed Policy (Enterprise / IT)

Administrators can push a managed policy JSON (Firefox enterprise policy or Chrome/Edge managed storage) to lock down settings across an entire organization or household. Safari has no managed-storage equivalent.

```json
{
  "3rdparty": {
    "Extensions": {
      "content-safety-lock@dwright.org": {
        "locked": true,
        "enabled": { "value": true, "locked": true },
        "safeRequestMode": {
          "enabled": { "value": true, "locked": true }
        }
      }
    }
  }
}
```

You can lock the entire settings page, or lock individual settings while leaving others adjustable by the user — giving administrators precise control over what can and cannot be changed.

See [documentation/MANAGED_POLICY.md](documentation/MANAGED_POLICY.md) for the full reference.

---

## Privacy First, By Design

| Property | Status |
|----------|--------|
| External requests made | **None** |
| Data collected | **None** |
| Analytics or telemetry | **None** |
| Browsing history sent anywhere | **Never** |
| Subscription required | **No** |
| Account required | **No** |

All state — settings, lock status, passphrases (stored as SHA-256 hashes) — lives exclusively in your local browser profile via extension local storage.

---

## Installation

### From Firefox Add-ons (recommended for Firefox)

> [Install from addons.mozilla.org](https://addons.mozilla.org/en-US/firefox/addon/content-safety-lock/)

### From the Chrome Web Store

The extension has been submitted to the Chrome Web Store and is currently pending review. A store link will be added here once it is approved. In the meantime, install it from the GitHub release zip below or build it from source.

### From a GitHub release

Every [release](https://github.com/dwright/content-safety-lock/releases) contains
one archive per browser:

| Browser | Asset | Install |
|---|---|---|
| Firefox | `content-safety-lock-firefox-<version>.zip` | Unzip, then `about:debugging` → This Firefox → Load Temporary Add-on → `manifest.json` |
| Chrome / Edge / Brave / Opera | `content-safety-lock-chrome-<version>.zip` | Unzip, then `chrome://extensions` → Developer mode → Load unpacked → the unzipped folder |
| Safari (macOS) | `content-safety-lock-safari-<version>.zip` | Unzip, then `xcrun safari-web-extension-converter <folder>` and run the Xcode project |

### Safari (build from source)

There is no App Store or Safari Extensions Gallery release; on macOS you build the Safari extension from source:

```bash
npm run build:safari   # -> build/safari
npm run xcode:safari   # converts it into an Xcode project via safari-web-extension-converter
```

See [documentation/BUILDING.md](documentation/BUILDING.md) for the full Xcode build and run steps.

### From source (Firefox, Chrome, Safari)

```bash
npm install
npm run build:all     # -> build/firefox, build/chrome, build/safari
npm run package:all   # -> dist/content-safety-lock-<browser>-<version>.zip
```

See [documentation/BUILDING.md](documentation/BUILDING.md) for per-browser build,
packaging and loading instructions, and
[documentation/DEPLOYMENT.md](documentation/DEPLOYMENT.md) for release steps.

---

## Quick Start

1. **Install** the extension and click its toolbar icon
2. **Open Full Options** from the popup
3. **General tab** — choose which content categories to block and optionally set a settings PIN
4. **Safe Request Mode tab** — enable safe-search enforcement for search engines and social platforms
5. **Self-Lock tab** *(optional)* — set a duration and click **Activate Self-Lock** to commit

For a step-by-step walkthrough see [QUICKSTART.md](QUICKSTART.md).

---

## Browser & Platform Support

| Platform | Support |
|----------|---------|
| Firefox 109+ (desktop) | ✅ Full support |
| Firefox ESR (latest) | ✅ Full support |
| Firefox for Android | ✅ Full support |
| Chrome / Edge / Brave / Opera 111+ | ✅ Full support, including Safe Request Mode |
| Safari 16.4+ (macOS, requires local Xcode conversion) | ✅ Full support, including Safe Request Mode |
| Private browsing windows | ✅ Identical enforcement |
| Windows / macOS / Linux | ✅ All platforms |

---

## Honest Limitations

This extension is a voluntary tool. It is designed to raise the cost of impulsive behavior, not to be an unbreakable vault.

- **It depends on publishers labeling their content honestly.** Most responsible adult content publishers do — but malicious actors don't. Sites that deliberately avoid labeling their content will not be caught by this extension alone. Conversely, this extension catches labeled content that blocklist-based filters miss entirely. For the strongest coverage, use it alongside a traditional blocklist-based filter — the two approaches are complementary, not competing.
- **A user with admin privileges can uninstall the extension.** Using a separate OS user account without admin rights significantly strengthens the commitment.
- **OS-level clock changes are detected but not prevented.** Clock rollback extends the lock duration by the manipulated amount.
- **Deleting the browser profile removes all lock state.** Store recovery codes somewhere safe and offline.

Keeping your browser and OS up to date, and pairing the extension with a separate non-admin OS account, will always strengthen the setup.

---

## Documentation

| Document | Contents |
|----------|----------|
| [QUICKSTART.md](QUICKSTART.md) | 5-minute setup guide |
| [CHANGELOG.md](CHANGELOG.md) | Full version history |
| [documentation/FEATURES.md](documentation/FEATURES.md) | Complete feature reference |
| [documentation/BUILDING.md](documentation/BUILDING.md) | Per-browser build, packaging, and loading |
| [documentation/MANAGED_POLICY.md](documentation/MANAGED_POLICY.md) | Enterprise policy reference |
| [documentation/DEPLOYMENT.md](documentation/DEPLOYMENT.md) | Build, sign, and submit |
| [documentation/ROADMAP.md](documentation/ROADMAP.md) | Long-term vision |

---

## Contributing & Support

**Author**: Dan Wright  
**GitHub**: [@dwright](https://github.com/dwright)

Bug reports and feature requests: please [open an issue](../../issues) in the repository.

---

## License

Released under the [GNU General Public License v3.0](LICENSE) (GPLv3). You are free to use, modify, and distribute this software, but any distributed modifications must also be released under the GPLv3.

---

## Disclaimer

Content Safety Lock is a voluntary tool for adults. It is not a substitute for dedicated parental control software for children, professional mental health support, or responsible device management. Users are responsible for their own choices and should use this tool as part of a broader personal safety strategy.

This software is provided **as-is, without warranty of any kind**. The author makes no warranties — express or implied — regarding fitness for any particular purpose, correctness, or freedom from defects. Use this software at your own risk. The author is not liable for any loss, damage, or harm arising from its use or failure to perform as expected. Additional disclaimers, limitations, and terms are set forth in the [GNU General Public License v3.0](LICENSE), which governs this software. By using this software you agree to be bound by its terms.
