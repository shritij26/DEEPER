/**
 * Multi-Stage Deterministic Answer Validation & Typo Correction Engine
 * Zero external AI API calls. Zero ML. Sub-millisecond cached lookup.
 *
 * Pipeline:
 *   1. Normalize input (case, Unicode, punctuation, hyphens, apostrophes,
 *      abbreviations, common US/UK spelling variants, leading articles).
 *   2. Exact canonical match (O(1) Map lookup).
 *   3. Exact verified alias match (O(1) Map lookup).
 *   4. Conservative singular/plural match (O(1) Map lookup).
 *   5. High-confidence contextual typo correction (bounded Optimal String
 *      Alignment / Damerau-Levenshtein) with strict ambiguity detection.
 *   6. Immediate rejection for nonsensical, empty, or out-of-context answers.
 */

const SPELLING_VARIANTS = Object.freeze({
  grey: 'gray',
  colour: 'color',
  centre: 'center',
  metre: 'meter',
  kilometre: 'kilometer',
  centimetre: 'centimeter',
  millimetre: 'millimeter',
  litre: 'liter',
  millilitre: 'milliliter',
  aluminium: 'aluminum',
  sulphur: 'sulfur',
  programme: 'program',
  theatre: 'theater',
  favour: 'favor',
  honour: 'honor',
  defence: 'defense',
  offence: 'offense',
  harbour: 'harbor',
  analyse: 'analyze',
  catalogue: 'catalog',
  dialogue: 'dialog',
  tyre: 'tire',
  plough: 'plow',
  draught: 'draft',
  yoghurt: 'yogurt',
  doughnut: 'donut',
  chilli: 'chili',
  pyjamas: 'pajamas',
  aeroplane: 'airplane',
  moustache: 'mustache',
  sceptic: 'skeptic',
  cheque: 'check',
});

const ABBREVIATION_MAP = Object.freeze({
  mt: 'mount',
  st: 'saint',
  ft: 'fort',
  dr: 'doctor',
  usa: 'usa',
  'u s a': 'usa',
  'u s': 'us',
  'u k': 'uk',
});

const normalizeAnswer = (raw) => {
  if (typeof raw !== 'string') return '';

  let s = raw
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip Unicode diacritics (e.g. Café -> cafe)
    .replace(/&/g, ' and ')
    .replace(/[’'`]/g, '') // drop apostrophes
    .replace(/[-–—_/]/g, ' ') // normalize hyphens/slashes to space (New-York -> new york)
    .replace(/\./g, '') // remove dots inside abbreviations (U.S.A. -> usa)
    .replace(/[^a-z0-9\s]/g, ' ') // strip remaining punctuation
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return '';

  // Normalize known phrase abbreviations
  if (ABBREVIATION_MAP[s]) {
    s = ABBREVIATION_MAP[s];
  }

  // Normalize token-level abbreviations & harmless US/UK spelling variants
  const tokens = s.split(' ').map((tok) => {
    if (tok === 'mt') return 'mount';
    if (tok === 'st') return 'saint';
    return SPELLING_VARIANTS[tok] || tok;
  });

  return tokens.join(' ').trim();
};

const stripLeadingArticle = (normalized) => {
  if (!normalized) return '';
  return normalized.replace(/^(the|a|an)\s+/, '').trim();
};

/**
 * Generates safe singular/plural lookup variants for a normalized string.
 * Never alters short tokens (<= 3 chars) to avoid semantic collisions.
 */
const getPluralVariants = (norm) => {
  if (!norm || norm.length <= 3) return [];
  const variants = new Set();

  // Handle single word or last word of a phrase
  const words = norm.split(' ');
  const last = words[words.length - 1];
  const prefix = words.length > 1 ? `${words.slice(0, -1).join(' ')} ` : '';

  if (last.length > 3) {
    if (last.endsWith('ies') && last.length > 4) {
      variants.add(`${prefix}${last.slice(0, -3)}y`);
    } else if (last.endsWith('es') && last.length > 4) {
      variants.add(`${prefix}${last.slice(0, -2)}`);
      variants.add(`${prefix}${last.slice(0, -1)}`);
    } else if (last.endsWith('s') && !last.endsWith('ss')) {
      variants.add(`${prefix}${last.slice(0, -1)}`);
    } else if (last.endsWith('y') && !/[aeiou]y$/.test(last)) {
      variants.add(`${prefix}${last.slice(0, -1)}ies`);
    } else if (!last.endsWith('s')) {
      variants.add(`${prefix}${last}s`);
    }
  }

  return [...variants];
};

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance:
 * counts single-character insertion, deletion, substitution, or adjacent transposition as 1.
 */
const levenshteinDistance = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const la = a.length;
  const lb = b.length;
  const matrix = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));

  for (let i = 0; i <= la; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= lb; j += 1) matrix[0][j] = j;

  for (let i = 1; i <= la; i += 1) {
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
  }

  return matrix[la][lb];
};

const hasAdjacentTransposition = (a, b) => {
  if (a.length !== b.length) return false;
  const diffs = [];
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) diffs.push(i);
  }
  return (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    a[diffs[0]] === b[diffs[1]] &&
    a[diffs[1]] === b[diffs[0]]
  );
};

const getMaxAllowedTypos = (len) => {
  if (len <= 2) return 0;
  if (len <= 4) return 1; // guarded tightly by substitution/ambiguity checks below
  if (len <= 7) return 1;
  if (len <= 13) return 2;
  return 3;
};

const looksNonsensical = (norm) => {
  if (!norm) return true;
  if (norm.length > 120) return true;
  // Pure repetition like "aaaaaaa" or "zzzz"
  if (/^(.)\1{3,}$/.test(norm.replace(/\s+/g, ''))) return true;
  // Only punctuation or spaces
  if (!/[a-z0-9]/.test(norm)) return true;
  return false;
};

/**
 * Compiles an answer array into an indexed fast lookup dictionary for a single question.
 * Accepts both new QuestionAnswer format and legacy AcceptedAnswer format.
 */
const buildQuestionDictionary = (entries = []) => {
  const canonicalMap = new Map(); // normalized -> entry
  const aliasMap = new Map(); // normalized -> entry
  const candidates = []; // [{ text, entry, isCanonical }]
  const seenCandidateKeys = new Set();

  const registerCandidate = (normText, entry, isCanonical) => {
    const key = `${normText}::${entry.canonicalKey}`;
    if (!normText || seenCandidateKeys.has(key)) return;
    seenCandidateKeys.add(key);
    candidates.push({
      text: normText,
      noArticle: stripLeadingArticle(normText),
      entry,
      isCanonical,
    });
  };

  for (const rawEntry of entries) {
    const displayText = rawEntry.canonicalName || rawEntry.displayText || '';
    const norm = normalizeAnswer(rawEntry.normalizedName || rawEntry.normalizedText || displayText);
    if (!norm) continue;

    const entry = {
      ...rawEntry,
      canonicalKey: norm,
      displayText,
      normalizedText: norm,
      canonicalAnswerId: rawEntry.canonicalAnswerId || null,
      acceptedAnswerId: rawEntry.acceptedAnswerId || rawEntry.id || null,
      intrinsicRarityScore:
        typeof rawEntry.intrinsicRarityScore === 'number'
          ? rawEntry.intrinsicRarityScore
          : null,
      rarityTier: rawEntry.rarityTier || null,
      pointValue: typeof rawEntry.pointValue === 'number' ? rawEntry.pointValue : null,
      rarityExplanation: rawEntry.rarityExplanation || null,
    };

    canonicalMap.set(norm, entry);
    const noArt = stripLeadingArticle(norm);
    if (noArt && !canonicalMap.has(noArt)) canonicalMap.set(noArt, entry);
    registerCandidate(norm, entry, true);

    const aliases = Array.isArray(rawEntry.aliases) ? rawEntry.aliases : [];
    for (const aliasObj of aliases) {
      const aliasStr = typeof aliasObj === 'string' ? aliasObj : aliasObj?.alias || aliasObj?.normalizedAlias;
      const normAlias = normalizeAnswer(aliasStr);
      if (!normAlias || normAlias === norm) continue;
      if (!aliasMap.has(normAlias)) aliasMap.set(normAlias, entry);
      const aliasNoArt = stripLeadingArticle(normAlias);
      if (aliasNoArt && !aliasMap.has(aliasNoArt)) aliasMap.set(aliasNoArt, entry);
      registerCandidate(normAlias, entry, false);
    }
  }

  return { canonicalMap, aliasMap, candidates, size: canonicalMap.size };
};

/**
 * Validates and resolves a raw user submission strictly within a question's dictionary.
 *
 * Returns structured validation result:
 * {
 *   isValid: boolean,
 *   validationStatus: 'EXACT' | 'ALIAS' | 'CORRECTED' | 'INVALID' | 'AMBIGUOUS' | 'SKIPPED',
 *   matchType: string,            // backward-compatible alias of validationStatus
 *   wasCorrected: boolean,
 *   confidence: number,           // 0.0 .. 1.0
 *   originalAnswer: string,
 *   normalizedInput: string,
 *   canonicalAnswer: string | null,
 *   matchedAnswer: object | null,
 *   rejectionReason: string | null,
 *   retryAllowed: boolean,
 *   errorCode: string | null,
 * }
 */
const validateAnswerAgainstDictionary = (rawAnswer, dictionary) => {
  const originalAnswer = typeof rawAnswer === 'string' ? rawAnswer.trim() : '';

  if (!originalAnswer) {
    return {
      isValid: false,
      validationStatus: 'INVALID',
      matchType: 'EMPTY',
      wasCorrected: false,
      confidence: 0,
      originalAnswer,
      normalizedInput: '',
      canonicalAnswer: null,
      matchedAnswer: null,
      rejectionReason: 'Please enter an answer.',
      retryAllowed: true,
      errorCode: 'EMPTY_ANSWER',
    };
  }

  if (originalAnswer.length > 120) {
    return {
      isValid: false,
      validationStatus: 'INVALID',
      matchType: 'TOO_LONG',
      wasCorrected: false,
      confidence: 0,
      originalAnswer: originalAnswer.slice(0, 120),
      normalizedInput: '',
      canonicalAnswer: null,
      matchedAnswer: null,
      rejectionReason: 'Answer is too long (maximum 120 characters).',
      retryAllowed: true,
      errorCode: 'ANSWER_TOO_LONG',
    };
  }

  const normalizedInput = normalizeAnswer(originalAnswer);
  if (looksNonsensical(normalizedInput)) {
    return {
      isValid: false,
      validationStatus: 'INVALID',
      matchType: 'UNRECOGNIZED',
      wasCorrected: false,
      confidence: 0,
      originalAnswer,
      normalizedInput,
      canonicalAnswer: null,
      matchedAnswer: null,
      rejectionReason: 'Not a recognized valid answer for this prompt.',
      retryAllowed: true,
      errorCode: 'INVALID_ANSWER',
    };
  }

  const inputNoArticle = stripLeadingArticle(normalizedInput);

  // Stage 1: Exact canonical match (O(1))
  const exact = dictionary.canonicalMap.get(normalizedInput) || dictionary.canonicalMap.get(inputNoArticle);
  if (exact) {
    return {
      isValid: true,
      validationStatus: 'EXACT',
      matchType: 'EXACT',
      wasCorrected: false,
      confidence: 1.0,
      originalAnswer,
      normalizedInput: exact.normalizedText,
      canonicalAnswer: exact.displayText,
      matchedAnswer: exact,
      rejectionReason: null,
      retryAllowed: false,
      errorCode: null,
    };
  }

  // Stage 2: Exact verified alias match (O(1))
  const aliasHit = dictionary.aliasMap.get(normalizedInput) || dictionary.aliasMap.get(inputNoArticle);
  if (aliasHit) {
    return {
      isValid: true,
      validationStatus: 'ALIAS',
      matchType: 'ALIAS',
      wasCorrected: false,
      confidence: 0.99,
      originalAnswer,
      normalizedInput: aliasHit.normalizedText,
      canonicalAnswer: aliasHit.displayText,
      matchedAnswer: aliasHit,
      rejectionReason: null,
      retryAllowed: false,
      errorCode: null,
    };
  }

  // Stage 3: Safe singular/plural inflection match (O(1))
  const pluralVariants = [
    ...getPluralVariants(normalizedInput),
    ...getPluralVariants(inputNoArticle),
  ];
  for (const variant of pluralVariants) {
    const pExact = dictionary.canonicalMap.get(variant) || dictionary.aliasMap.get(variant);
    if (pExact) {
      return {
        isValid: true,
        validationStatus: 'ALIAS',
        matchType: 'ALIAS',
        wasCorrected: false,
        confidence: 0.97,
        originalAnswer,
        normalizedInput: pExact.normalizedText,
        canonicalAnswer: pExact.displayText,
        matchedAnswer: pExact,
        rejectionReason: null,
        retryAllowed: false,
        errorCode: null,
      };
    }
  }

  // Stage 4: High-confidence contextual typo correction with ambiguity detection
  const maxTypos = getMaxAllowedTypos(inputNoArticle.length);
  if (maxTypos > 0) {
    // Track best match per distinct canonical answer
    const bestByCanonical = new Map();

    for (const cand of dictionary.candidates) {
      const target = cand.noArticle;
      if (!target) continue;

      const lenDiff = Math.abs(target.length - inputNoArticle.length);
      if (lenDiff > maxTypos) continue;

      // Guard against converting a genuinely different short word via substitution
      // e.g. "car" must NEVER become "cat", "bat" must NEVER become "rat"
      const maxLen = Math.max(inputNoArticle.length, target.length);
      if (maxLen <= 3) continue;

      const dist = levenshteinDistance(inputNoArticle, target);

      // Phonetic equivalence for ph <-> f (e.g. Elefant -> Elephant, Dolfin -> Dolphin)
      const phoneticInput = inputNoArticle.replace(/ph/g, 'f');
      const phoneticTarget = target.replace(/ph/g, 'f');
      const phoneticDist =
        phoneticInput !== inputNoArticle || phoneticTarget !== target
          ? levenshteinDistance(phoneticInput, phoneticTarget)
          : dist;
      const effectiveDist = Math.min(dist, phoneticDist);
      const isPhoneticExact = dist > 0 && phoneticDist === 0;

      if (effectiveDist === 0 && !isPhoneticExact) continue;
      if (effectiveDist > maxTypos) continue;

      // Strict short-word protection:
      // 4-char input matching a 3-char word (e.g. "doag" -> "dog") or 4-char transposition is OK.
      // Single substitution between two 4-char words with different first letter is too risky (e.g. "bear" -> "pear").
      if (inputNoArticle.length === 4 && target.length === 4) {
        const isTransp = hasAdjacentTransposition(inputNoArticle, target);
        if (!isTransp && !isPhoneticExact && inputNoArticle[0] !== target[0]) continue;
      }

      // Guard against 1-letter substitution between 3-char input and 4-char word
      if (inputNoArticle.length === 3 && target.length === 4 && effectiveDist === 1) {
        // Only accept if input is strictly a missing-letter typo of target with matching first letter
        if (inputNoArticle[0] !== target[0]) continue;
      }

      // Similarity confidence score
      const effectiveMaxLen = Math.max(
        effectiveDist === phoneticDist ? phoneticInput.length : inputNoArticle.length,
        effectiveDist === phoneticDist ? phoneticTarget.length : target.length
      );
      const similarity = isPhoneticExact ? 0.94 : 1 - effectiveDist / effectiveMaxLen;
      const minConfidence =
        effectiveMaxLen <= 4 ? 0.72 : 0.74;
      if (similarity < minConfidence) continue;

      // Guard against false substring matches like "apple" -> "pineapple"
      if (lenDiff >= 3) continue;

      const key = cand.entry.canonicalKey;
      const prev = bestByCanonical.get(key);
      if (!prev || similarity > prev.similarity || (similarity === prev.similarity && effectiveDist < prev.dist)) {
        bestByCanonical.set(key, {
          entry: cand.entry,
          dist: effectiveDist,
          similarity,
          matchedText: cand.text,
        });
      }
    }

    if (bestByCanonical.size > 0) {
      const ranked = [...bestByCanonical.values()].sort((a, b) => {
        if (b.similarity !== a.similarity) return b.similarity - a.similarity;
        return a.dist - b.dist;
      });

      const top = ranked[0];
      const runnerUp = ranked[1] || null;

      // Ambiguity detection: never silently guess between plausible contenders!
      if (
        runnerUp &&
        (runnerUp.dist === top.dist || top.similarity - runnerUp.similarity < 0.06)
      ) {
        return {
          isValid: false,
          validationStatus: 'AMBIGUOUS',
          matchType: 'AMBIGUOUS',
          wasCorrected: false,
          confidence: Math.round(top.similarity * 100) / 100,
          originalAnswer,
          normalizedInput,
          canonicalAnswer: null,
          matchedAnswer: null,
          rejectionReason: 'Your answer is ambiguous. Please enter a more specific answer.',
          retryAllowed: true,
          errorCode: 'AMBIGUOUS_ANSWER',
        };
      }

      return {
        isValid: true,
        validationStatus: 'CORRECTED',
        matchType: 'SPELLING_VARIANT', // backward compatible with existing API callers
        wasCorrected: true,
        confidence: Math.round(top.similarity * 100) / 100,
        originalAnswer,
        normalizedInput: top.entry.normalizedText,
        canonicalAnswer: top.entry.displayText,
        matchedAnswer: top.entry,
        rejectionReason: null,
        retryAllowed: false,
        errorCode: null,
      };
    }
  }

  return {
    isValid: false,
    validationStatus: 'INVALID',
    matchType: 'UNRECOGNIZED',
    wasCorrected: false,
    confidence: 0,
    originalAnswer,
    normalizedInput,
    canonicalAnswer: null,
    matchedAnswer: null,
    rejectionReason: 'Not an accepted answer for this prompt. Try another!',
    retryAllowed: true,
    errorCode: 'INVALID_ANSWER',
  };
};

/**
 * Backward-compatible wrapper around validateAnswerAgainstDictionary.
 */
const matchAcceptedAnswer = (rawAnswer, acceptedAnswers = []) => {
  const dict = buildQuestionDictionary(acceptedAnswers);
  return validateAnswerAgainstDictionary(rawAnswer, dict);
};

module.exports = {
  normalizeAnswer,
  stripLeadingArticle,
  getPluralVariants,
  levenshteinDistance,
  buildQuestionDictionary,
  validateAnswerAgainstDictionary,
  matchAcceptedAnswer,
};
