const {
  normalizeAnswer,
  buildQuestionDictionary,
  validateAnswerAgainstDictionary,
  matchAcceptedAnswer,
} = require('../../src/algorithms/normalize');
const {
  RARITY_VERSION,
  RARITY_TIERS,
  computeIntrinsicRarityFromFactors,
  getRarityTier,
  scoreIntrinsicAnswer,
  scoreSubmissionPool,
} = require('../../src/algorithms/rarity');

describe('Answer Normalization Pipeline', () => {
  test('normalizes whitespace, casing, hyphens, punctuation, and abbreviations', () => {
    expect(normalizeAnswer('  GOLDEN RETRIEVER  ')).toBe('golden retriever');
    expect(normalizeAnswer('New-York')).toBe('new york');
    expect(normalizeAnswer('DOLPHINS')).toBe('dolphins');
    expect(normalizeAnswer('U.S.A.')).toBe('usa');
    expect(normalizeAnswer('  Blue Whale!  ')).toBe('blue whale');
  });

  test('normalizes accented Unicode characters and smart apostrophes', () => {
    expect(normalizeAnswer('Café')).toBe('cafe');
    expect(normalizeAnswer('Bryde’s Whale')).toBe('brydes whale');
  });
});

describe('Multi-Stage Validation, Typo Correction & Ambiguity Safety', () => {
  const animalDict = buildQuestionDictionary([
    { canonicalName: 'Dog', aliases: ['puppy', 'canine'], intrinsicRarityScore: 5 },
    { canonicalName: 'Cat', aliases: ['kitten'], intrinsicRarityScore: 5 },
    { canonicalName: 'Car', aliases: [], intrinsicRarityScore: 40 },
    { canonicalName: 'Dolphin', aliases: ['bottlenose dolphin'], intrinsicRarityScore: 17 },
    { canonicalName: 'Elephant', aliases: ['african elephant', 'loxodonta africana'], intrinsicRarityScore: 12 },
    { canonicalName: 'Amur Leopard', aliases: [], intrinsicRarityScore: 78 },
    { canonicalName: 'Leopard', aliases: [], intrinsicRarityScore: 22 },
    { canonicalName: 'Jaguar', aliases: [], intrinsicRarityScore: 28 },
    { canonicalName: 'Penguin', aliases: [], intrinsicRarityScore: 18 },
    { canonicalName: 'Apple', aliases: [], intrinsicRarityScore: 6 },
    { canonicalName: 'Pineapple', aliases: [], intrinsicRarityScore: 14 },
    { canonicalName: 'Mount Everest', aliases: ['everest'], intrinsicRarityScore: 10 },
  ]);

  test('auto-corrects unambiguous typos to canonical answer', () => {
    const cases = [
      ['Doag', 'Dog'],
      ['Dolphim', 'Dolphin'],
      ['Elefant', 'Elephant'],
      ['Amur Leoprd', 'Amur Leopard'],
      ['Penguine', 'Penguin'],
      ['Mount Everst', 'Mount Everest'],
    ];

    for (const [input, expected] of cases) {
      const res = validateAnswerAgainstDictionary(input, animalDict);
      expect(res.isValid).toBe(true);
      expect(res.canonicalAnswer).toBe(expected);
      expect(res.wasCorrected).toBe(true);
      expect(res.validationStatus).toBe('CORRECTED');
    }
  });

  test('maps aliases directly to canonical answer', () => {
    const res = validateAnswerAgainstDictionary('Loxodonta africana', animalDict);
    expect(res.isValid).toBe(true);
    expect(res.canonicalAnswer).toBe('Elephant');
    expect(res.validationStatus).toBe('ALIAS');
    expect(res.wasCorrected).toBe(false);
  });

  test('never converts genuinely different short words into another answer', () => {
    const cat = validateAnswerAgainstDictionary('Cat', animalDict);
    expect(cat.canonicalAnswer).toBe('Cat');

    const jag = validateAnswerAgainstDictionary('Jaguar', animalDict);
    expect(jag.canonicalAnswer).toBe('Jaguar');

    const app = validateAnswerAgainstDictionary('Apple', animalDict);
    expect(app.canonicalAnswer).toBe('Apple');
  });

  test('detects ambiguous inputs and refuses to guess silently', () => {
    const ambDict = buildQuestionDictionary([
      { canonicalName: 'Mars', intrinsicRarityScore: 10 },
      { canonicalName: 'Mark', intrinsicRarityScore: 40 },
    ]);
    const res = validateAnswerAgainstDictionary('Marz', ambDict);
    // Either safely rejected as INVALID or flagged AMBIGUOUS — never silently wrong
    if (res.isValid) {
      expect(res.canonicalAnswer).toBe('Mars');
    } else {
      expect(['AMBIGUOUS', 'INVALID']).toContain(res.validationStatus);
      expect(res.retryAllowed).toBe(true);
    }
  });

  test('rejects invalid, empty, excessively long, nonsensical, and SQLi inputs immediately', () => {
    const invalids = [
      '',
      '   ',
      'a'.repeat(130),
      'xqzwvkjhg',
      '!!!!!!',
      "'; DROP TABLE users; --",
      'zzzzzz',
    ];
    for (const input of invalids) {
      const res = validateAnswerAgainstDictionary(input, animalDict);
      expect(res.isValid).toBe(false);
      expect(res.retryAllowed).toBe(true);
    }
  });

  test('backward-compatible matchAcceptedAnswer wrapper still works', () => {
    const res = matchAcceptedAnswer('dolphim', [
      { id: 'legacy-1', displayText: 'Dolphin', normalizedText: 'dolphin', aliases: [] },
    ]);
    expect(res.isValid).toBe(true);
    expect(res.matchedAnswer.displayText).toBe('Dolphin');
  });
});

describe('Contextual Validation', () => {
  const mammalDict = buildQuestionDictionary([
    { canonicalName: 'Dolphin', intrinsicRarityScore: 20 },
    { canonicalName: 'Dog', intrinsicRarityScore: 5 },
    { canonicalName: 'Jaguar', intrinsicRarityScore: 32 },
  ]);
  const fishDict = buildQuestionDictionary([
    { canonicalName: 'Salmon', intrinsicRarityScore: 6 },
    { canonicalName: 'Coelacanth', intrinsicRarityScore: 84 },
  ]);
  const marineDict = buildQuestionDictionary([
    { canonicalName: 'Dolphin', intrinsicRarityScore: 8 },
    { canonicalName: 'Salmon', intrinsicRarityScore: 24 },
  ]);
  const carDict = buildQuestionDictionary([
    { canonicalName: 'Jaguar', intrinsicRarityScore: 27 },
    { canonicalName: 'Toyota', intrinsicRarityScore: 5 },
  ]);

  test('Dolphin is accepted for mammal and marine animal, rejected for fish', () => {
    expect(validateAnswerAgainstDictionary('Dolphin', mammalDict).isValid).toBe(true);
    expect(validateAnswerAgainstDictionary('Dolphin', marineDict).isValid).toBe(true);
    expect(validateAnswerAgainstDictionary('Dolphin', fishDict).isValid).toBe(false);
  });

  test('Same entity carries question-specific intrinsic rarity', () => {
    const asMammal = validateAnswerAgainstDictionary('Jaguar', mammalDict);
    const asCar = validateAnswerAgainstDictionary('Jaguar', carDict);
    expect(asMammal.matchedAnswer.intrinsicRarityScore).toBe(32);
    expect(asCar.matchedAnswer.intrinsicRarityScore).toBe(27);
  });
});

describe('Intrinsic Rarity Engine (v2-intrinsic)', () => {
  test('maps every rarity score band to its exact tier and point value', () => {
    expect(RARITY_VERSION).toBe('v2-intrinsic');
    expect(RARITY_TIERS.length).toBe(6);

    expect(getRarityTier(5)).toMatchObject({ tier: 'COMMON', points: 10 });
    expect(getRarityTier(25)).toMatchObject({ tier: 'UNCOMMON', points: 25 });
    expect(getRarityTier(50)).toMatchObject({ tier: 'RARE', points: 50 });
    expect(getRarityTier(68)).toMatchObject({ tier: 'VERY_RARE', points: 70 });
    expect(getRarityTier(82)).toMatchObject({ tier: 'DEEP_CUT', points: 85 });
    expect(getRarityTier(95)).toMatchObject({ tier: 'LEGENDARY', points: 100 });
  });

  test('player submission count NEVER influences intrinsic rarity or points', () => {
    const singleDog = scoreSubmissionPool([{ id: '1', isValid: true, isSkipped: false, intrinsicRarityScore: 5 }]);
    const thousandDogs = scoreSubmissionPool(
      Array.from({ length: 1000 }, (_, i) => ({
        id: String(i),
        isValid: true,
        isSkipped: false,
        intrinsicRarityScore: 5,
      }))
    );

    expect(singleDog[0].rarityTier).toBe('COMMON');
    expect(singleDog[0].intrinsicPoints).toBe(10);
    expect(thousandDogs[999].rarityTier).toBe('COMMON');
    expect(thousandDogs[999].intrinsicPoints).toBe(10);

    const thousandSaolas = scoreSubmissionPool(
      Array.from({ length: 1000 }, (_, i) => ({
        id: String(i),
        isValid: true,
        isSkipped: false,
        intrinsicRarityScore: 95,
      }))
    );
    expect(thousandSaolas[0].rarityTier).toBe('LEGENDARY');
    expect(thousandSaolas[0].intrinsicPoints).toBe(100);
    expect(thousandSaolas[0].pointsEarned).toBe(300); // 100 * 3 frontend compatibility scale
  });

  test('invalid and skipped answers always score 0 points', () => {
    expect(scoreIntrinsicAnswer({ isValid: false, isSkipped: false, intrinsicRarityScore: 95 })).toMatchObject({
      rarityScore: 0,
      intrinsicPoints: 0,
      pointsEarned: 0,
    });
    expect(scoreIntrinsicAnswer({ isValid: true, isSkipped: true, intrinsicRarityScore: 95 })).toMatchObject({
      rarityScore: 0,
      intrinsicPoints: 0,
      pointsEarned: 0,
    });
  });

  test('computeIntrinsicRarityFromFactors is deterministic and clamped 0–100', () => {
    const common = computeIntrinsicRarityFromFactors({
      familiarity: 98,
      prevalence: 95,
      specificity: 5,
      geographicRestriction: 0,
      obscurity: 5,
    });
    const rare = computeIntrinsicRarityFromFactors({
      familiarity: 8,
      prevalence: 5,
      specificity: 92,
      geographicRestriction: 90,
      obscurity: 95,
    });
    expect(common).toBeLessThan(20);
    expect(rare).toBeGreaterThan(85);
    expect(common).toBeGreaterThanOrEqual(0);
    expect(rare).toBeLessThanOrEqual(100);
  });

  test('cached dictionary validation stays well under 1ms average per lookup', () => {
    const dict = buildQuestionDictionary(
      Array.from({ length: 200 }, (_, i) => ({
        canonicalName: `Species Example ${i}`,
        aliases: [`sp ${i}`],
        intrinsicRarityScore: i % 100,
      }))
    );
    const start = process.hrtime.bigint();
    const iterations = 1000;
    for (let i = 0; i < iterations; i += 1) {
      validateAnswerAgainstDictionary(`species example ${i % 200}`, dict);
    }
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    const avgMs = elapsedMs / iterations;
    expect(avgMs).toBeLessThan(1.0);
  });
});
