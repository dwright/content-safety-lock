/**
 * Utility functions for Content Safety Lock
 */

// ============ Crypto Utilities ============

/**
 * Hash a passphrase using SHA-256
 */
async function hashPassphrase(passphrase) {
  const encoder = new TextEncoder();
  const data = encoder.encode(passphrase);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify a passphrase against a hash
 */
async function verifyPassphrase(passphrase, hash) {
  const computed = await hashPassphrase(passphrase);
  return computed === hash;
}

/**
 * Generate a random phrase for unlock confirmation
 */
function generateRandomPhrase() {
  const words = [
    'alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel',
    'india', 'juliet', 'kilo', 'lima', 'mike', 'november', 'oscar', 'papa',
    'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'xray',
    'yankee', 'zulu'
  ];
  const selected = [];
  for (let i = 0; i < 3; i++) {
    selected.push(words[Math.floor(Math.random() * words.length)]);
  }
  return selected.join('-');
}

/**
 * Generate recovery codes (one-time use)
 */
function generateRecoveryCodes(count = 5) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(4)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    codes.push(code);
  }
  return codes;
}

// ============ Time Utilities ============

/**
 * Get current epoch time in milliseconds
 */
function getNowEpochMs() {
  return Date.now();
}

/**
 * Get monotonic time (performance.now())
 */
function getMonotonicMs() {
  return performance.now();
}

/**
 * Format milliseconds to HH:MM:SS
 */
function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  } else {
    return `${seconds}s`;
  }
}

/**
 * Format epoch time to readable date/time
 */
function formatEpochTime(epochMs) {
  const date = new Date(epochMs);
  return date.toLocaleString();
}

/**
 * Check if system clock was rolled back
 * Returns: { rolledBack: boolean, extendedDuration: number }
 */
function checkClockTamper(startedAtEpochMs, elapsedMonotonicMsAtStart) {
  const nowEpoch = Date.now();
  const nowMonotonic = performance.now();
  
  const expectedEpoch = startedAtEpochMs + (nowMonotonic - elapsedMonotonicMsAtStart);
  const rolledBack = nowEpoch < expectedEpoch;
  
  if (rolledBack) {
    // Extend by the monotonic delta to maintain lock duration
    const extendedDuration = expectedEpoch - nowEpoch;
    return { rolledBack: true, extendedDuration };
  }
  
  return { rolledBack: false, extendedDuration: 0 };
}

// ============ Label Detection & Parsing ============

/**
 * Parse meta tags from HTML head
 * Returns normalized signal object
 */
function parseMetaTags(headElement) {
  const signals = [];
  const raw = {};
  
  if (!headElement) return { signals, raw };
  
  // Check all meta tags (case-insensitive)
  const allMetas = headElement.querySelectorAll('meta');
  for (const meta of allMetas) {
    const name = (meta.getAttribute('name') || '').toLowerCase();
    const httpEquiv = (meta.getAttribute('http-equiv') || '').toLowerCase();
    const content = (meta.getAttribute('content') || '').toLowerCase();
    
    // Check for rating meta tag
    if (name === 'rating') {
      raw.rating = content;
      
      if (content.includes('adult')) {
        signals.push('GENERIC:adult');
      }
      if (content.startsWith('rta')) {
        signals.push('RTA');
      }
      
      // Check for mature/restricted
      const matureKeywords = ['mature', 'restricted', '18+'];
      if (matureKeywords.some(kw => content.includes(kw))) {
        signals.push('GENERIC:mature');
      }
    }
    
    // Check for PICS-Label meta tag
    if (httpEquiv === 'pics-label') {
      raw.picsLabel = content;
      
      // Simple ICRA/SafeSurf parsing
      if (content.includes('sexual') || content.includes('nudity')) {
        signals.push('ICRA:sexual');
      }
      if (content.includes('violence')) {
        signals.push('ICRA:violence');
      }
      if (content.includes('profanity') || content.includes('language')) {
        signals.push('ICRA:profanity');
      }
      if (content.includes('drugs') || content.includes('alcohol')) {
        signals.push('ICRA:drugs');
      }
      if (content.includes('gambling')) {
        signals.push('ICRA:gambling');
      }
    }
    
    // Check for age verification meta tags
    if (name === 'age-verification' || name === 'age-gate' || name === 'age-check') {
      raw.ageVerification = content;
      if (content.includes('required') || content.includes('true') || content.includes('blockify')) {
        signals.push('ICRA:ageVerification');
      }
    }
  }
  
  return { signals, raw };
}

/**
 * Check if signals match parental policy categories
 */
function matchesCategoryPolicy(signals, parentalConfig) {
  if (!signals || signals.length === 0) return false;
  
  const signalSet = new Set(signals);
  
  // RTA always blocks (industry standard adult content label)
  if (signalSet.has('RTA')) {
    return true;
  }
  
  // GENERIC:adult only blocks if Sexual/Nudity category is enabled
  if (parentalConfig.categories.sexual && signalSet.has('GENERIC:adult')) {
    return true;
  }
  
  // Check category toggles
  if (parentalConfig.categories.sexual && signalSet.has('ICRA:sexual')) {
    return true;
  }
  if (parentalConfig.categories.sexual && signalSet.has('ICRA:2257')) {
    return true;
  }
  if (parentalConfig.categories.violence && signalSet.has('ICRA:violence')) {
    return true;
  }
  if (parentalConfig.categories.profanity && signalSet.has('ICRA:profanity')) {
    return true;
  }
  if (parentalConfig.categories.drugs && signalSet.has('ICRA:drugs')) {
    return true;
  }
  if (parentalConfig.categories.gambling && signalSet.has('ICRA:gambling')) {
    return true;
  }
  if (parentalConfig.categories.ageVerification && signalSet.has('ICRA:ageVerification')) {
    return true;
  }
  
  // Check Adult Product Sales category with vendor-specific toggles
  if (parentalConfig.categories.adultProductSales) {
    const vendors = parentalConfig.adultProductSalesVendors;
    
    // Check each vendor signal
    if (vendors.etsy && signalSet.has('VENDOR:etsy:mature')) return true;
    if (vendors.redbubble && signalSet.has('VENDOR:redbubble:mature')) return true;
    if (vendors.teepublic && signalSet.has('VENDOR:teepublic:mature')) return true;
    if (vendors.zazzle && signalSet.has('VENDOR:zazzle:mature')) return true;
    if (vendors.itchIo && signalSet.has('VENDOR:itch.io:mature')) return true;
    if (vendors.ebay && signalSet.has('VENDOR:ebay:mature')) return true;
    if (vendors.amazon && signalSet.has('VENDOR:amazon:mature')) return true;
    if (vendors.patreon && signalSet.has('VENDOR:patreon:mature')) return true;
    if (vendors.shopify && signalSet.has('VENDOR:shopify:mature')) return true;
  }
  
  // Handle mature/restricted as adult
  if (parentalConfig.treatMatureAsAdult && signalSet.has('GENERIC:mature')) {
    return true;
  }
  
  return false;
}

/**
 * Get human-readable reason for blocking
 * Prioritizes vendor-specific reasons over generic ones
 */
function getBlockReason(signals) {
  const reasons = [];
  const signalSet = new Set(signals);
  
  // Check vendor-specific signals first (most specific)
  if (signalSet.has('VENDOR:etsy:mature')) reasons.push('Adult Product Sales (Etsy)');
  if (signalSet.has('VENDOR:redbubble:mature')) reasons.push('Adult Product Sales (Redbubble)');
  if (signalSet.has('VENDOR:teepublic:mature')) reasons.push('Adult Product Sales (TeePublic)');
  if (signalSet.has('VENDOR:zazzle:mature')) reasons.push('Adult Product Sales (Zazzle)');
  if (signalSet.has('VENDOR:itch.io:mature')) reasons.push('Adult Product Sales (itch.io)');
  if (signalSet.has('VENDOR:ebay:mature')) reasons.push('Adult Product Sales (eBay)');
  if (signalSet.has('VENDOR:amazon:mature')) reasons.push('Adult Product Sales (Amazon)');
  if (signalSet.has('VENDOR:patreon:mature')) reasons.push('Adult Product Sales (Patreon)');
  if (signalSet.has('VENDOR:shopify:mature')) reasons.push('Adult Product Sales (Shopify)');
  
  // Category-specific signals
  if (signalSet.has('RTA')) reasons.push('Sexual/Nudity (RTA Label)');
  if (signalSet.has('ICRA:sexual')) reasons.push('Sexual/Nudity');
  if (signalSet.has('ICRA:2257')) reasons.push('Sexual/Nudity (2257 Compliance)');
  if (signalSet.has('ICRA:violence')) reasons.push('Violence');
  if (signalSet.has('ICRA:profanity')) reasons.push('Profanity');
  if (signalSet.has('ICRA:drugs')) reasons.push('Drugs/Alcohol');
  if (signalSet.has('ICRA:gambling')) reasons.push('Gambling');
  if (signalSet.has('ICRA:ageVerification')) reasons.push('Age Verification Required');
  
  // Generic signals (least specific, shown last)
  if (signalSet.has('GENERIC:adult')) reasons.push('Sexual/Nudity (Adult Content)');
  if (signalSet.has('GENERIC:mature')) reasons.push('Mature Content');
  
  return reasons;
}

// ============ URL Utilities ============

/**
 * Extract domain from URL
 */
function getDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return null;
  }
}

/**
 * Check if URL is in allow list
 */
function isInAllowList(url, allowList) {
  const domain = getDomain(url);
  if (!domain) return false;

  return allowList.some(item => {
    if (typeof item === 'string') {
      return domain === item || domain.endsWith('.' + item);
    }
    if (item.type === 'domain') {
      return domain === item.value || domain.endsWith('.' + item.value);
    } else if (item.type === 'exact') {
      return url === item.value;
    }
    return false;
  });
}

/**
 * Check if URL is in block list
 */
function isInBlockList(url, blockList) {
  const domain = getDomain(url);
  if (!domain) return false;

  return blockList.some(item => {
    if (typeof item === 'string') {
      return domain === item || domain.endsWith('.' + item);
    }
    if (item.type === 'domain') {
      return domain === item.value || domain.endsWith('.' + item.value);
    } else if (item.type === 'exact') {
      return url === item.value;
    }
    return false;
  });
}

/**
 * Clamp a value to an integer in [min, max], falling back to fallback if NaN.
 */
function clampInt(value, min, max, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

// ============ Mastermind Early-Unlock Game ============

/**
 * Color palette for the Mastermind early-unlock game.
 * Each entry has a name, single-letter label, and hex color.
 * The first N entries are used when the game is configured for N colors.
 */
const MASTERMIND_COLORS = [
  { name: 'Red',    label: 'R', hex: '#e74c3c' },
  { name: 'Orange', label: 'O', hex: '#e67e22' },
  { name: 'Yellow', label: 'Y', hex: '#f1c40f' },
  { name: 'Green',  label: 'G', hex: '#27ae60' },
  { name: 'Cyan',   label: 'C', hex: '#1abc9c' },
  { name: 'Blue',   label: 'B', hex: '#2980b9' },
  { name: 'Purple', label: 'P', hex: '#8e44ad' },
  { name: 'Pink',   label: 'K', hex: '#ff69b4' },
  { name: 'Brown',  label: 'N', hex: '#795548' },
  { name: 'Gray',   label: 'W', hex: '#7f8c8d' }
];

const MASTERMIND_LIMITS = {
  minSlots: 2,
  maxSlots: 8,
  minColors: 3,
  maxColors: MASTERMIND_COLORS.length,
  minMaxGuesses: 1
};

/**
 * Generate a random secret sequence using crypto.getRandomValues.
 * Allows duplicate colors (classic Mastermind). Returns an array of
 * integers in [0, colors).
 */
function generateMastermindSecret(slots, colors) {
  const out = new Array(slots);
  // Use rejection sampling to avoid modulo bias.
  const limit = Math.floor(0xFFFFFFFF / colors) * colors;
  const buf = new Uint32Array(1);
  for (let i = 0; i < slots; i++) {
    let v;
    do {
      crypto.getRandomValues(buf);
      v = buf[0];
    } while (v >= limit);
    out[i] = v % colors;
  }
  return out;
}

/**
 * Score a Mastermind guess.
 *
 * - correctPosition: number of slots where guess[i] === secret[i]
 * - correctColor:    multiset intersection size (total colors in common,
 *                    including those in correct position)
 *
 * Example: secret=[R,B,G], guess=[B,G,G] -> {correctPosition:1, correctColor:2}
 */
function scoreMastermindGuess(secret, guess) {
  if (!Array.isArray(secret) || !Array.isArray(guess) || secret.length !== guess.length) {
    return { correctColor: 0, correctPosition: 0 };
  }
  const slots = secret.length;
  let correctPosition = 0;
  const secretCounts = {};
  const guessCounts = {};
  for (let i = 0; i < slots; i++) {
    if (secret[i] === guess[i]) correctPosition++;
    secretCounts[secret[i]] = (secretCounts[secret[i]] || 0) + 1;
    guessCounts[guess[i]] = (guessCounts[guess[i]] || 0) + 1;
  }
  let correctColor = 0;
  for (const c in secretCounts) {
    if (Object.prototype.hasOwnProperty.call(guessCounts, c)) {
      correctColor += Math.min(secretCounts[c], guessCounts[c]);
    }
  }
  return { correctColor, correctPosition };
}

/**
 * Compute Mastermind difficulty feedback for a given configuration.
 *
 * Derivation:
 *   - Total entropy of the secret: E = k * log2(c)
 *   - Feedback states (black/white peg combinations with b+w<=k, minus the
 *     impossible (k-1 black, 1 white) state): F = (k+1)(k+2)/2 - 1
 *   - Max information per guess: I = log2(F)
 *   - Practical minimum guesses. The raw information-theoretic bound is
 *     ceil(E/I) + 1, but that assumes every guess extracts the maximum
 *     log2(F) bits of information. Real guesses partition the remaining
 *     candidates unevenly, so the worst-case algorithmic minimum
 *     (Knuth-style minimax) runs one guess higher. We adopt +2 as an O(1)
 *     heuristic that agrees with Knuth's proof for classic 4/6 Mastermind:
 *       T = ceil(E / I) + 2
 *
 * The `guesses` argument is optional; when provided, a tier label is
 * returned describing how the configured guess budget compares to T.
 *
 * Returns:
 *   {
 *     T:             theoretical minimum guesses,
 *     maxRecommended: T + 10 (suggested hard cap),
 *     tier:          'impossible' | 'grandmaster' | 'expert' | 'challenging' | 'casual' | null,
 *     label:         short human label for the tier (or null if guesses omitted),
 *     description:   longer human description (or null if guesses omitted)
 *   }
 */
function calcMastermindDifficulty(slots, colors, guesses) {
  const k = Math.floor(Number(slots));
  const c = Math.floor(Number(colors));
  if (!Number.isFinite(k) || !Number.isFinite(c) || k < 2 || c < 2) {
    return { T: null, maxRecommended: null, tier: null, label: null, description: null };
  }
  const E = k * Math.log2(c);
  const F = ((k + 1) * (k + 2)) / 2 - 1;
  const I = Math.log2(F);
  const T = Math.ceil(E / I) + 2;
  const maxRecommended = T + 10;
  
  if (guesses === undefined || guesses === null) {
    return { T, maxRecommended, tier: null, label: null, description: null };
  }
  const g = Math.floor(Number(guesses));
  if (!Number.isFinite(g) || g < 1) {
    return { T, maxRecommended, tier: null, label: null, description: null };
  }
  
  let tier, label, description;
  if (g < T) {
    tier = 'impossible';
    label = 'Impossible / luck-based';
    description = `Fewer than ${T} guesses cannot mathematically isolate the answer. Winning requires luck.`;
  } else if (g === T) {
    tier = 'grandmaster';
    label = 'Grandmaster';
    description = `Requires flawless algorithmic play — one sub-optimal guess and the puzzle resets.`;
  } else if (g === T + 1) {
    tier = 'expert';
    label = 'Expert';
    description = `Extremely tight margin of error for a human player.`;
  } else if (g <= T + 4) {
    tier = 'challenging';
    label = 'Challenging';
    description = `A standard game. Classic Mastermind gives T + 5 guesses.`;
  } else {
    tier = 'casual';
    label = 'Casual / easy';
    description = `Plenty of runway to make deductive mistakes and still win.`;
  }
  return { T, maxRecommended, tier, label, description };
}

// ============ Proactive Detection: Vocabulary & Policy-Page Patterns ============

/**
 * Phrases to match against meta/OG description tags for proactive blocking.
 * Each entry maps a list of phrases to the signal it should emit and the
 * parental-control category that must be enabled for it to trigger a block.
 *
 * TUNING: Add, remove, or move phrases here. Detection logic is separate and
 * does not need to change when this list is updated.
 */
const META_BLOCK_VOCABULARY = [
  {
    phrases: [
      'adult content',
      'adult entertainment',
      'sexual content',
      'explicit content',
      'explicit sexual',
      'sex toy',
      'sexual product',
      'adult product'
    ],
    signal: 'GENERIC:adult',
    category: 'sexual'
  },
  {
    phrases: [
      'adults only',
      '18 and over',
      '18 or older',
      '18+',
      '21+',
      'age restricted',
      'age verification required',
      'must be 18',
      'must be 21'
    ],
    signal: 'ICRA:ageVerification',
    category: 'ageVerification'
  },
  {
    phrases: [
      'adult novelty',
      'adult toy',
      'adult shop',
      'erotic product',
      'intimate product',
      'sex shop'
    ],
    signal: 'GENERIC:adult',
    category: 'adultProductSales'
  }
];

/**
 * Link-text patterns used to find candidate policy pages on a site.
 * Each entry is a lowercase substring to match against anchor visible text.
 *
 * TUNING: Add or remove patterns here to control which links are followed.
 */
const POLICY_PAGE_LINK_PATTERNS = [
  'terms of service',
  'terms of use',
  'terms and conditions',
  'legal',
  '2257'
];

/**
 * Terms indicating a policy sentence is prohibiting or moderating adult content
 * (e.g. Acceptable Use clauses) rather than declaring the site serves it.
 */
const POLICY_PROHIBITION_EXCLUSIONS = [
  'not post',
  'not upload',
  'not submit',
  'not transmit',
  'not share',
  'not distribute',
  'not publish',
  'not to post',
  'not to upload',
  'not to submit',
  'not to transmit',
  'not to share',
  'not to distribute',
  'not to publish',
  'does not host',
  'do not host',
  'does not contain',
  'do not contain',
  'does not offer',
  'do not offer',
  'does not provide',
  'do not provide',
  'does not allow',
  'do not allow',
  'does not permit',
  'do not permit',
  'no pornography',
  'no adult content',
  'no sexually explicit',
  'prohibited',
  'prohibits',
  'we prohibit',
  'strictly forbidden',
  'is forbidden',
  'are forbidden',
  'zero tolerance',
  'violation of',
  'reserve the right to remove',
  'may be removed',
  'will be removed',
  'report any'
];

/**
 * Terms indicating a 2257 mention is educational/reference material rather
 * than an adult publisher's statutory compliance statement.
 */
const POLICY_2257_EXCLUSIONS = [
  'guide',
  'overview',
  'explanation',
  'what is',
  'template',
  'generator',
  'how to'
];

/**
 * High-precision declarative rules (no regexes) for scanning fetched
 * Terms of Service / legal pages for explicit adult-site declarations.
 *
 * Each rule is evaluated per sentence:
 * - Every entry in `match_all` must match (arrays act as OR synonym groups).
 * - No entry in `match_none` may appear in the same sentence.
 */
const POLICY_PAGE_ADULT_RULES = [
  {
    rule_id: 'tos_2257_usc',
    signal: 'ICRA:2257',
    match_all: [
      '18',
      ['usc', 'u.s.c.'],
      '2257',
      [
        'compliance',
        'custodian',
        'record-keeping',
        'record keeping',
        'records',
        'exempt',
        'exemption',
        'statement'
      ]
    ],
    match_none: POLICY_2257_EXCLUSIONS
  },
  {
    rule_id: 'tos_2257_compliance',
    signal: 'ICRA:2257',
    match_all: [
      '2257',
      [
        'compliance statement',
        'record-keeping',
        'record keeping',
        'custodian of records',
        'exemption statement',
        'exempt from'
      ]
    ],
    match_none: POLICY_2257_EXCLUSIONS
  },
  {
    rule_id: 'tos_adult_site_declaration',
    signal: 'GENERIC:adult',
    match_all: [
      [
        'this site',
        'this website',
        'our website',
        'our site',
        'the website',
        'the site',
        'this platform',
        'our platform',
        'our services',
        'we provide',
        'we offer'
      ],
      [
        'sexually explicit',
        'explicit sexual',
        'adult entertainment',
        'pornographic',
        'pornography',
        'erotic content',
        'adult-oriented',
        'adult oriented',
        'adult material',
        'adult novelty',
        'sex toys',
        'adult toys'
      ]
    ],
    match_none: POLICY_PROHIBITION_EXCLUSIONS
  },
  {
    rule_id: 'tos_adult_material_attestation',
    signal: 'GENERIC:adult',
    match_all: [
      [
        'not offended by',
        'willingly choosing to view',
        'elect to view',
        'requesting access to',
        'adult-only',
        'adults-only',
        'adults only'
      ],
      [
        'sexually explicit',
        'explicit sexual',
        'adult entertainment',
        'adult material',
        'pornographic',
        'pornography',
        'erotic',
        'nudity'
      ]
    ],
    match_none: POLICY_PROHIBITION_EXCLUSIONS
  },
  {
    rule_id: 'tos_adult_age_explicit_content',
    signal: 'GENERIC:adult',
    match_all: [
      [
        'at least 18',
        '18 years of age',
        '18 years old',
        'age of majority',
        'legal age'
      ],
      [
        'sexually explicit',
        'adult entertainment',
        'adult material',
        'pornographic',
        'pornography',
        'erotic content',
        'explicit sexual'
      ]
    ],
    match_none: POLICY_PROHIBITION_EXCLUSIONS
  }
];

const BLOCK_BOUNDARY_TAGS = new Set([
  'p', '/p', 'div', '/div', 'li', '/li', 'br', 'br/',
  'h1', '/h1', 'h2', '/h2', 'h3', '/h3', 'h4', '/h4', 'h5', '/h5', 'h6', '/h6',
  'tr', '/tr', 'section', '/section', 'article', '/article', 'blockquote', '/blockquote'
]);

const SKIP_CONTENT_TAGS = ['script', 'style', 'noscript'];

/**
 * Extract lowercased plain text from raw HTML without using regular expressions
 * or DOM APIs (safe for MV2 background pages and MV3 service workers).
 * Strips <script>, <style>, <noscript>, and HTML comments, and preserves
 * sentence/block boundaries with newlines.
 */
function extractPlainTextFromHtml(html) {
  if (!html) return '';
  const lower = String(html).toLowerCase();
  const len = lower.length;
  const out = [];
  let i = 0;

  while (i < len) {
    const lt = lower.indexOf('<', i);
    if (lt === -1) {
      out.push(lower.slice(i).split('\r').join(' ').split('\n').join(' '));
      break;
    }

    if (lt > i) {
      out.push(lower.slice(i, lt).split('\r').join(' ').split('\n').join(' '));
    }

    // HTML comment
    if (lower.startsWith('<!--', lt)) {
      const commentEnd = lower.indexOf('-->', lt + 4);
      if (commentEnd === -1) break;
      out.push(' ');
      i = commentEnd + 3;
      continue;
    }

    const gt = lower.indexOf('>', lt + 1);
    if (gt === -1) break;

    const tagInner = lower.slice(lt + 1, gt).trim();
    let tagNameEnd = 0;
    while (
      tagNameEnd < tagInner.length &&
      tagInner[tagNameEnd] !== ' ' &&
      tagInner[tagNameEnd] !== '\t' &&
      tagInner[tagNameEnd] !== '\n' &&
      tagInner[tagNameEnd] !== '\r' &&
      tagInner[tagNameEnd] !== '/'
    ) {
      tagNameEnd++;
    }
    const tagName = tagInner.startsWith('/')
      ? '/' + tagInner.slice(1, tagNameEnd === 0 ? tagInner.length : tagNameEnd).trim().split(' ')[0]
      : tagInner.slice(0, tagNameEnd);

    if (SKIP_CONTENT_TAGS.includes(tagName)) {
      const closeTag = '</' + tagName;
      const closeStart = lower.indexOf(closeTag, gt + 1);
      if (closeStart === -1) break;
      const closeEnd = lower.indexOf('>', closeStart + closeTag.length);
      if (closeEnd === -1) break;
      out.push('\n');
      i = closeEnd + 1;
      continue;
    }

    out.push(BLOCK_BOUNDARY_TAGS.has(tagName) ? '\n' : ' ');
    i = gt + 1;
  }

  return out
    .join('')
    .split('&nbsp;').join(' ')
    .split('&amp;').join('&')
    .split('&quot;').join('"')
    .split('&#39;').join("'")
    .split('&apos;').join("'")
    .split('&sect;').join('§')
    .split('&#167;').join('§')
    .split('&lt;').join('<')
    .split('&gt;').join('>');
}

/**
 * Collapse runs of spaces/tabs into single spaces and trim.
 */
function collapseSpaces(str) {
  const parts = [];
  let inSpace = true;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === ' ' || ch === '\t') {
      if (!inSpace) {
        parts.push(' ');
        inSpace = true;
      }
    } else {
      parts.push(ch);
      inSpace = false;
    }
  }
  if (parts.length > 0 && parts[parts.length - 1] === ' ') {
    parts.pop();
  }
  return parts.join('');
}

/**
 * Split lowercased plain text into normalized sentences without regexes.
 * Avoids splitting inside dotted abbreviations like "u.s.c." or "c.f.r.".
 */
function splitIntoSentences(text) {
  if (!text) return [];
  const lower = String(text).toLowerCase();
  const sentences = [];
  let start = 0;

  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    let isBoundary = false;

    if (ch === '\n' || ch === '\r' || ch === '!' || ch === '?' || ch === ';') {
      isBoundary = true;
    } else if (ch === '.') {
      const next = lower[i + 1];
      const nextIsBreak = next === undefined || next === ' ' || next === '\t' || next === '\n' || next === '\r';
      // Don't split inside single-letter abbreviations such as "u.s.c."
      const isAbbrev = i >= 2 && lower[i - 2] === '.';
      if (nextIsBreak && !isAbbrev) {
        isBoundary = true;
      }
    }

    if (isBoundary) {
      const slice = collapseSpaces(lower.slice(start, i));
      if (slice.length > 0) sentences.push(slice);
      start = i + 1;
    }
  }

  if (start < lower.length) {
    const tail = collapseSpaces(lower.slice(start));
    if (tail.length > 0) sentences.push(tail);
  }

  return sentences;
}

/**
 * Evaluate a single sentence against a declarative match_all / match_none rule.
 */
function matchesPolicyRule(sentence, rule) {
  for (const term of rule.match_all) {
    if (Array.isArray(term)) {
      if (!term.some(subTerm => sentence.includes(subTerm))) return false;
    } else if (!sentence.includes(term)) {
      return false;
    }
  }
  for (const excluded of rule.match_none) {
    if (sentence.includes(excluded)) return false;
  }
  return true;
}

/**
 * Scan policy-page plain text for high-precision adult-site declarations.
 * Returns an array of matches: [{ rule_id, signal, excerpt }].
 */
function scanPolicyPageText(text) {
  if (!text) return [];
  const sentences = splitIntoSentences(text);
  const matches = [];
  const seenSignals = new Set();

  for (const sentence of sentences) {
    for (const rule of POLICY_PAGE_ADULT_RULES) {
      if (seenSignals.has(rule.signal)) continue;
      if (matchesPolicyRule(sentence, rule)) {
        seenSignals.add(rule.signal);
        matches.push({
          rule_id: rule.rule_id,
          signal: rule.signal,
          excerpt: sentence.slice(0, 160)
        });
      }
    }
  }

  return matches;
}

/**
 * Scan meta / OG description tags in a document head element (or a plain
 * string of lowercased text) for phrases in META_BLOCK_VOCABULARY.
 *
 * @param {Element|null} headElement - The document <head> to inspect, OR
 * @param {string|null}  rawText     - Pre-lowercased text to scan instead
 *                                     (used when scanning fetched HTML in bg).
 * @returns {string[]} Array of signal strings (may be empty).
 */
function detectMetaVocabulary(headElement, rawText) {
  const signals = [];

  let textToScan = rawText || '';

  if (headElement && !rawText) {
    const candidates = [];
    const metas = headElement.querySelectorAll(
      'meta[name="description"], meta[property="og:description"], meta[name="keywords"]'
    );
    for (const meta of metas) {
      const content = meta.getAttribute('content') || '';
      if (content) candidates.push(content);
    }
    const titleEl = headElement.querySelector('title');
    if (titleEl && titleEl.textContent) candidates.push(titleEl.textContent);
    textToScan = candidates.join(' ').toLowerCase();
  }

  if (!textToScan) return signals;

  for (const entry of META_BLOCK_VOCABULARY) {
    for (const phrase of entry.phrases) {
      if (textToScan.includes(phrase)) {
        if (!signals.includes(entry.signal)) {
          signals.push(entry.signal);
        }
        break;
      }
    }
  }

  return signals;
}

// ============ Background Messaging ============

const BACKGROUND_TIMEOUT_MS = 10000;
const BACKGROUND_MAX_ATTEMPTS = 4;

/**
 * Send a message to the background, resending until it answers or times out.
 *
 * sendMessage has no timeout, so a stalled background leaves it pending
 * forever. Messages may be delivered more than once, so pass `attempts: 1` for
 * requests that write state.
 */
function requestFromBackground(message, { attempts: maxAttempts = BACKGROUND_MAX_ATTEMPTS } = {}) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    let timer = null;
    let lastError = null;

    const attempt = () => {
      if (attempts === maxAttempts) {
        reject(lastError || new Error('The background process did not respond'));
        return;
      }
      attempts++;
      timer = setTimeout(attempt, BACKGROUND_TIMEOUT_MS / maxAttempts);
      browserAPI.runtime.sendMessage(message).then((response) => {
        if (!response) return;
        clearTimeout(timer);
        resolve(response);
      }).catch((err) => {
        lastError = err;
      });
    };

    attempt();
  });
}

// ============ Export for use in different contexts ============
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    hashPassphrase,
    verifyPassphrase,
    generateRandomPhrase,
    generateRecoveryCodes,
    getNowEpochMs,
    getMonotonicMs,
    formatDuration,
    formatEpochTime,
    checkClockTamper,
    parseMetaTags,
    matchesCategoryPolicy,
    getBlockReason,
    getDomain,
    isInAllowList,
    isInBlockList,
    MASTERMIND_COLORS,
    MASTERMIND_LIMITS,
    generateMastermindSecret,
    scoreMastermindGuess,
    calcMastermindDifficulty,
    META_BLOCK_VOCABULARY,
    POLICY_PAGE_LINK_PATTERNS,
    POLICY_PAGE_ADULT_RULES,
    extractPlainTextFromHtml,
    splitIntoSentences,
    scanPolicyPageText,
    detectMetaVocabulary,
    requestFromBackground
  };
}
