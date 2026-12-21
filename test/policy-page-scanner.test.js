const assert = require('assert');
const {
  POLICY_PAGE_LINK_PATTERNS,
  POLICY_PAGE_ADULT_RULES,
  extractPlainTextFromHtml,
  splitIntoSentences,
  scanPolicyPageText,
  AGE_VERIFICATION_PATTERNS,
  matchesAgeVerificationText
} = require('../src/js/utils');

function signalsFor(text) {
  return scanPolicyPageText(text).map(m => m.signal);
}

// 1. Legacy age-verification regex API removed from utils.js
assert.strictEqual(AGE_VERIFICATION_PATTERNS, undefined);
assert.strictEqual(matchesAgeVerificationText, undefined);
assert.ok(Array.isArray(POLICY_PAGE_ADULT_RULES) && POLICY_PAGE_ADULT_RULES.length > 0);

// 2. Policy link patterns narrowed to ToS / Legal / 2257 (no privacy policy / about us)
assert.ok(!POLICY_PAGE_LINK_PATTERNS.includes('privacy policy'));
assert.ok(!POLICY_PAGE_LINK_PATTERNS.includes('about us'));
assert.ok(POLICY_PAGE_LINK_PATTERNS.includes('terms of service'));
assert.ok(POLICY_PAGE_LINK_PATTERNS.includes('legal'));

// 3. Mainstream Terms of Service pages must NOT match
const cellucorStyleTos = `
  <h1>Terms of Service</h1>
  <p>By accessing or using this website, you agree to be bound by these Terms of Service.
  You must be at least 18 years old or the age of majority in your jurisdiction to use this site
  or purchase products. Our energy drinks and dietary supplements are intended for healthy adults
  18 and older. You confirm that you are 18 or older before placing an order.</p>
  <p>Acceptable Use: You agree not to post, upload, or transmit sexually explicit material,
  pornography, or adult content on this website. Pornographic content is strictly forbidden and
  prohibited on our platform.</p>
`;
assert.deepStrictEqual(signalsFor(extractPlainTextFromHtml(cellucorStyleTos)), []);

const alcoholStyleTos =
  'You must be 21 years of age or older to purchase alcohol on this website. Age verification is required at delivery.';
assert.deepStrictEqual(signalsFor(alcoholStyleTos), []);

const saasAcceptableUseTos =
  'You may not upload sexually explicit content or adult material to our platform. ' +
  'We prohibit pornography and reserve the right to remove any adult entertainment in violation of these terms.';
assert.deepStrictEqual(signalsFor(saasAcceptableUseTos), []);

const contentDenialTos =
  'Our platform does not host pornography. This website does not contain sexually explicit material.';
assert.deepStrictEqual(signalsFor(contentDenialTos), []);

const educational2257Text =
  'This guide provides an overview and explanation of 18 U.S.C. 2257 record-keeping requirements.';
assert.deepStrictEqual(signalsFor(educational2257Text), []);

const bareCitation2257Text =
  'For questions regarding 18 U.S.C. 2257, please consult your own legal counsel.';
assert.deepStrictEqual(signalsFor(bareCitation2257Text), []);

const streetAddress2257 =
  'Send all legal notices to our corporate headquarters at 2257 Main Street, Austin, TX.';
assert.deepStrictEqual(signalsFor(streetAddress2257), []);

// Terms in separate paragraphs/sentences must not falsely co-occur
const crossBlockHtml = `
  <p>Welcome to this website and our services.</p>
  <p>We have a zero tolerance policy regarding sexually explicit content.</p>
`;
assert.deepStrictEqual(signalsFor(extractPlainTextFromHtml(crossBlockHtml)), []);

// Script, style, noscript, and comments must be ignored
const noisyHtml = `
  <html>
    <head>
      <style>.sexually-explicit { display: none; }</style>
      <script>
        const msg = "This website contains sexually explicit material. 18 U.S.C. 2257 compliance statement.";
      </script>
      <noscript>This website offers adult entertainment.</noscript>
    </head>
    <body>
      <!-- This site provides pornographic content -->
      <p>Welcome to our coffee roastery. You must be 18 or older to subscribe.</p>
    </body>
  </html>
`;
assert.deepStrictEqual(signalsFor(extractPlainTextFromHtml(noisyHtml)), []);

// 4. High-precision adult-site declarations MUST match
const usc2257Html =
  '<p>18 U.S.C. &sect; 2257 Record-Keeping Requirements Compliance Statement.</p>';
assert.deepStrictEqual(signalsFor(extractPlainTextFromHtml(usc2257Html)), ['ICRA:2257']);

const custodian2257Text =
  'All models were over 18 at the time of production. See our 2257 Custodian of Records notice.';
assert.deepStrictEqual(signalsFor(custodian2257Text), ['ICRA:2257']);

const exempt2257Text =
  'This site publishes a 2257 Exemption Statement for user-generated non-primary content.';
assert.deepStrictEqual(signalsFor(exempt2257Text), ['ICRA:2257']);

const adultSiteDeclaration =
  'This website contains sexually explicit material intended for consenting adults.';
assert.deepStrictEqual(signalsFor(adultSiteDeclaration), ['GENERIC:adult']);

const explicitSexualDeclaration =
  'This website contains explicit sexual content.';
assert.deepStrictEqual(signalsFor(explicitSexualDeclaration), ['GENERIC:adult']);

const adultDeclarationWithMinorWarning =
  'This website contains sexually explicit material and minors are not permitted to access it; if you are under 18 you must not enter.';
assert.deepStrictEqual(signalsFor(adultDeclarationWithMinorWarning), ['GENERIC:adult']);

const adultNoveltyDeclaration =
  'Our website offers adult novelty items and sex toys for discreet delivery.';
assert.deepStrictEqual(signalsFor(adultNoveltyDeclaration), ['GENERIC:adult']);

const viewerAttestation =
  'By entering, you confirm you are not offended by sexually explicit material or nudity.';
assert.deepStrictEqual(signalsFor(viewerAttestation), ['GENERIC:adult']);

const agePlusExplicitContent =
  'You must be at least 18 years of age to access sexually explicit material on this site.';
assert.deepStrictEqual(signalsFor(agePlusExplicitContent), ['GENERIC:adult']);

// Match result includes rule_id and excerpt for diagnostics
const detailed = scanPolicyPageText(adultSiteDeclaration);
assert.strictEqual(detailed.length, 1);
assert.strictEqual(detailed[0].rule_id, 'tos_adult_site_declaration');
assert.strictEqual(detailed[0].signal, 'GENERIC:adult');
assert.ok(detailed[0].excerpt.includes('sexually explicit'));

// Sentence splitting keeps "u.s.c." intact
const sentences = splitIntoSentences('18 U.S.C. 2257 compliance statement. Second sentence.');
assert.strictEqual(sentences.length, 2);
assert.strictEqual(sentences[0], '18 u.s.c. 2257 compliance statement');
assert.strictEqual(sentences[1], 'second sentence');

console.log('PASS: Policy-page adult declaration scanner');
