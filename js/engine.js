function normalizeMeaning(value) {
  return value.normalize("NFC");
}

function normalizeSpelling(value) {
  return value.trim().normalize("NFC").toLowerCase();
}

// 여러 뜻: 쉼표(, ， 、)·세미콜론(;)·슬래시(/)로 나눈다. 괄호로는 나누지 않는다.
// 괄호 안의 기호로는 나누지 않는다("(상, 벌을) 주다"는 한 뜻). 괄호 짝이 안 맞으면 괄호를 무시하고 나눈다.
const meaningSeparators = /[,，、;/]/;
const openParens = "(（";
const closeParens = ")）";

function splitOutsideParens(value) {
  const pieces = [];
  let current = "";
  let depth = 0;
  let balanced = true;
  for (const char of value) {
    if (openParens.indexOf(char) !== -1) depth += 1;
    if (closeParens.indexOf(char) !== -1) {
      depth -= 1;
      if (depth < 0) balanced = false;
    }
    if (depth <= 0 && meaningSeparators.test(char)) {
      pieces.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  pieces.push(current);
  return balanced && depth === 0 ? pieces : value.split(meaningSeparators);
}

function meaningParts(value) {
  return splitOutsideParens(value.normalize("NFC"))
    .map(part => part.trim())
    .filter(part => meaningKey(part) !== "");
}

// 뜻 비교용: 앞뒤·안쪽 띄어쓰기를 모두 무시한다. 끝의 "~다"는 그대로 둔다.
function meaningKey(value) {
  return value.normalize("NFC").replace(/\s+/g, "");
}

// 괄호(소괄호·전각 소괄호) 짝이 맞는지
function hasBalancedParens(key) {
  let depth = 0;
  let found = false;
  for (const char of key) {
    if (openParens.indexOf(char) !== -1) {
      depth += 1;
      found = true;
    } else if (closeParens.indexOf(char) !== -1) {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return found && depth === 0;
}

// 괄호와 그 안을 모두 뺀 글자(안쪽 괄호부터 지운다). 짝이 안 맞으면 그대로
function withoutParenGroups(key) {
  if (!hasBalancedParens(key)) return key;
  let result = key;
  let previous;
  do {
    previous = result;
    result = result.replace(/[(（][^()（）]*[)）]/g, "");
  } while (result !== previous);
  return result;
}

// 단어장 뜻 한 조각을 정답으로 인정하는 모양들(2026-12-09 대표님 결정):
// 원래 그대로 "(상을)주다", 괄호째 뺀 것 "주다", 괄호 기호만 뺀 것 "상을주다". 빈 글자는 인정하지 않는다
function meaningForms(part) {
  const key = meaningKey(part);
  const forms = [key];
  if (hasBalancedParens(key)) {
    for (const form of [withoutParenGroups(key), key.replace(/[()（）]/g, "")]) {
      if (form && forms.indexOf(form) === -1) forms.push(form);
    }
  }
  return forms;
}

// 아이 답 한 조각의 모양들: 그대로, 그리고 괄호째 뺀 것(아이 답의 괄호 안은 채점하지 않는다)
function answerForms(piece) {
  const key = meaningKey(piece);
  const without = withoutParenGroups(key);
  return without && without !== key ? [key, without] : [key];
}

function sharesForm(forms, options) {
  return forms.some(form => options.indexOf(form) !== -1);
}

// 아이 답을 같은 기호로 나눈 조각이 모두 단어장 뜻 중에 있으면 정답(하나라도 틀리면 오답).
// 뜻 전체를 그대로 쓴 답도 정답이다. 괄호 안은 써도 되고 안 써도 된다.
function isMeaningCorrect(answer, korean) {
  const key = meaningKey(answer);
  if (!key) return false;
  // 기호만 쓴 답(예: ",")은 단어장 뜻이 무엇이든 항상 오답
  if (meaningParts(answer).length === 0) return false;
  if (sharesForm(answerForms(answer), meaningForms(korean))) return true;
  const options = [];
  for (const part of meaningParts(korean)) options.push(...meaningForms(part));
  const pieces = meaningParts(answer);
  return pieces.length > 0 && pieces.every(piece => sharesForm(answerForms(piece), options));
}

// 정답일 때 함께 보여 줄 나머지 뜻(단어장에 적힌 모양 그대로, 괄호도 그대로).
function otherMeanings(answer, korean) {
  if (sharesForm(answerForms(answer), meaningForms(korean))) return [];
  const used = [];
  for (const piece of meaningParts(answer)) used.push(...answerForms(piece));
  return meaningParts(korean).filter(part => !sharesForm(meaningForms(part), used));
}

function createQuiz(words, { answerField, promptField, promptKey, normalize, matches }) {
  const states = words.map(({ id }) => ({
    id,
    attempts: 0,
    wrongAttempts: 0,
    revealed: false,
    passed: false
  }));
  let index = 0;

  function currentQuestion() {
    const word = words[index];
    return word ? { [promptKey]: word[promptField], number: index + 1, total: words.length } : null;
  }

  function submit(answer) {
    const state = states[index];
    if (!state || state.passed || state.revealed) {
      return null;
    }

    const normalizedAnswer = normalize(answer.trim());
    if (!normalizedAnswer) {
      return { outcome: "empty" };
    }

    state.attempts += 1;
    const expected = words[index][answerField];
    if (matches(normalizedAnswer, expected)) {
      state.passed = true;
      return { outcome: "correct" };
    }

    state.wrongAttempts += 1;
    const remaining = 3 - state.wrongAttempts;
    if (remaining === 0) {
      state.revealed = true;
      return { outcome: "revealed", answer: expected };
    }
    return { outcome: "retry", remaining };
  }

  function advance() {
    const state = states[index];
    if (state?.passed || state?.revealed) {
      index += 1;
    }
    return currentQuestion();
  }

  function summary() {
    return {
      firstTry: states.filter(state => state.passed && state.attempts === 1).length,
      later: states.filter(state => state.passed && state.attempts > 1).length,
      revealed: states.filter(state => state.revealed).length
    };
  }

  return {
    currentQuestion,
    submit,
    advance,
    summary,
    wordStates: () => states.map(state => ({ ...state }))
  };
}

function createMeaningQuiz(words) {
  return createQuiz(words, {
    answerField: "korean",
    promptField: "english",
    promptKey: "english",
    normalize: normalizeMeaning,
    matches: isMeaningCorrect
  });
}

function createSpellingQuiz(words) {
  return createQuiz(words, {
    answerField: "english",
    promptField: "korean",
    promptKey: "prompt",
    normalize: normalizeSpelling,
    matches: (answer, expected) => answer === normalizeSpelling(expected)
  });
}

function createReview(words, quizStates, quizFactory) {
  const targetIds = new Set(quizStates.filter(state => state.wrongAttempts > 0).map(state => state.id));
  let roundWords = words.filter(word => targetIds.has(word.id));
  const states = new Map(roundWords.map(({ id }) => [id, {
    id,
    roundWrongAttempts: 0,
    passed: false,
    passedRound: null,
    revealCount: 0
  }]));
  let round = roundWords.length ? 1 : 0;
  let roundQuiz = quizFactory(roundWords);

  function currentQuestion() {
    const question = roundQuiz.currentQuestion();
    return question ? { ...question, round } : null;
  }

  function submit(answer) {
    const question = roundQuiz.currentQuestion();
    const result = roundQuiz.submit(answer);
    if (!result || result.outcome === "empty") {
      return result;
    }

    const state = states.get(roundWords[question.number - 1].id);
    if (result.outcome === "correct") {
      state.passed = true;
      state.passedRound = round;
    } else {
      state.roundWrongAttempts += 1;
      if (result.outcome === "revealed") {
        state.revealCount += 1;
      }
    }
    return result;
  }

  function advance() {
    if (!roundQuiz.currentQuestion()) {
      return null;
    }
    if (!roundQuiz.advance()) {
      roundWords = roundWords.filter(word => !states.get(word.id).passed);
      if (roundWords.length) {
        round += 1;
        for (const word of roundWords) {
          states.get(word.id).roundWrongAttempts = 0;
        }
        roundQuiz = quizFactory(roundWords);
      }
    }
    return currentQuestion();
  }

  function summary() {
    const records = [...states.values()];
    return {
      targetCount: states.size,
      rounds: round,
      firstRoundPassed: records.filter(state => state.passedRound === 1).length,
      laterRoundsPassed: records.filter(state => state.passedRound > 1).length
    };
  }

  return { currentQuestion, submit, advance, summary, wordStates: () => [...states.values()].map(state => ({ ...state })) };
}

function createMeaningReview(words, meaningStates) {
  return createReview(words, meaningStates, createMeaningQuiz);
}

function createSpellingReview(words, spellingStates) {
  return createReview(words, spellingStates, createSpellingQuiz);
}

function createListeningQuiz(words) {
  const states = words.map(({ id }) => ({
    id,
    attempts: 0,
    wrongAttempts: 0,
    englishPassed: false,
    meaningPassed: false,
    revealed: false,
    passed: false
  }));

  function questions() {
    return states.map((state, index) => ({
      number: index + 1,
      status: state.passed ? "passed" : state.revealed ? "revealed" : "open",
      englishLocked: state.englishPassed || state.revealed,
      meaningLocked: state.meaningPassed || state.revealed,
      remaining: 3 - state.wrongAttempts
    }));
  }

  function grade(inputs) {
    return states.map((state, index) => {
      if (state.passed || state.revealed) {
        return { outcome: "settled" };
      }
      const { english = "", meaning = "" } = inputs[index] ?? {};
      const englishAnswer = state.englishPassed ? "" : normalizeSpelling(english);
      const meaningAnswer = state.meaningPassed ? "" : normalizeMeaning(meaning.trim());
      if (!englishAnswer && !meaningAnswer) {
        return { outcome: "skipped" };
      }

      const word = words[index];
      state.attempts += 1;
      state.englishPassed ||= Boolean(englishAnswer) && englishAnswer === normalizeSpelling(word.english);
      state.meaningPassed ||= Boolean(meaningAnswer) && isMeaningCorrect(meaningAnswer, word.korean);
      state.passed = state.englishPassed && state.meaningPassed;
      if (!state.passed) {
        state.wrongAttempts += 1;
        state.revealed = state.wrongAttempts === 3;
      }

      const result = {
        outcome: state.passed ? "passed" : state.revealed ? "revealed" : "retry",
        englishPassed: state.englishPassed,
        meaningPassed: state.meaningPassed,
        remaining: 3 - state.wrongAttempts
      };
      if (state.revealed) {
        result.answers = { english: word.english, meaning: word.korean };
      }
      return result;
    });
  }

  return {
    questions,
    grade,
    pronunciation: number => words[number - 1]?.english,
    isDone: () => states.every(state => state.passed || state.revealed),
    summary: () => ({
      firstTry: states.filter(state => state.passed && state.attempts === 1).length,
      later: states.filter(state => state.passed && state.attempts > 1).length,
      revealed: states.filter(state => state.revealed).length
    }),
    wordStates: () => states.map(state => ({ ...state }))
  };
}

const listeningBatchSize = 10;

function createListeningBatches(words) {
  const batches = Array.from({ length: Math.ceil(words.length / listeningBatchSize) }, (_, index) => {
    const start = index * listeningBatchSize;
    return createListeningQuiz(words.slice(start, start + listeningBatchSize));
  });
  let index = 0;
  const current = () => batches[index];
  const batchFinished = () => current()?.isDone() ?? true;
  const hasNextBatch = () => index + 1 < batches.length;

  function advanceBatch() {
    if (!batchFinished() || !hasNextBatch()) return false;
    index += 1;
    return true;
  }

  function batchInfo() {
    const offset = index * listeningBatchSize;
    return {
      number: batches.length ? index + 1 : 0,
      total: batches.length,
      start: batches.length ? offset + 1 : 0,
      end: Math.min(offset + listeningBatchSize, words.length)
    };
  }

  function summary() {
    const total = { firstTry: 0, later: 0, revealed: 0 };
    for (const batch of batches) {
      const counts = batch.summary();
      total.firstTry += counts.firstTry;
      total.later += counts.later;
      total.revealed += counts.revealed;
    }
    return total;
  }

  return {
    questions: () => current()?.questions() ?? [],
    grade: inputs => current()?.grade(inputs) ?? [],
    pronunciation: number => current()?.pronunciation(number),
    batchInfo,
    batchFinished,
    advanceBatch,
    isDone: () => batchFinished() && !hasNextBatch(),
    summary,
    wordStates: () => batches.flatMap(batch => batch.wordStates())
  };
}

function createListeningReview(words, listeningStates) {
  const targetIds = new Set(listeningStates.filter(state => state.wrongAttempts > 0).map(state => state.id));
  let roundWords = words.filter(word => targetIds.has(word.id));
  const states = new Map(roundWords.map(({ id }) => [id, {
    id, passed: false, passedRound: null, revealCount: 0, roundWrongAttempts: 0
  }]));
  let round = roundWords.length ? 1 : 0;
  let roundQuiz = createListeningBatches(roundWords);

  function isDone() {
    return [...states.values()].every(state => state.passed);
  }

  function grade(inputs) {
    const results = roundQuiz.grade(inputs);
    const quizStates = roundQuiz.wordStates();
    const offset = roundQuiz.batchInfo().start - 1;
    results.forEach(({ outcome }, index) => {
      if (outcome === "settled" || outcome === "skipped") {
        return;
      }
      const { id, wrongAttempts } = quizStates[offset + index];
      const record = states.get(id);
      record.roundWrongAttempts = wrongAttempts;
      if (outcome === "passed") {
        record.passed = true;
        record.passedRound = round;
      }
      if (outcome === "revealed") {
        record.revealCount += 1;
      }
    });
    return results;
  }

  function advanceRound() {
    if (!roundQuiz.isDone() || isDone()) {
      return false;
    }
    roundWords = roundWords.filter(word => !states.get(word.id).passed);
    round += 1;
    for (const { id } of roundWords) {
      states.get(id).roundWrongAttempts = 0;
    }
    roundQuiz = createListeningBatches(roundWords);
    return true;
  }

  function summary() {
    const records = [...states.values()];
    return {
      targetCount: states.size,
      rounds: round,
      firstRoundPassed: records.filter(state => state.passedRound === 1).length,
      laterRoundsPassed: records.filter(state => state.passedRound > 1).length
    };
  }

  return {
    questions: () => roundQuiz.questions(),
    grade,
    pronunciation: number => roundQuiz.pronunciation(number),
    batchInfo: () => roundQuiz.batchInfo(),
    batchFinished: () => roundQuiz.batchFinished(),
    advanceBatch: () => roundQuiz.advanceBatch(),
    roundFinished: () => roundQuiz.isDone(),
    advanceRound,
    isDone,
    round: () => round,
    summary,
    wordStates: () => [...states.values()].map(state => ({ ...state }))
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    createMeaningQuiz, createMeaningReview, createSpellingQuiz, createSpellingReview,
    createListeningQuiz, createListeningBatches, createListeningReview,
    isMeaningCorrect, otherMeanings
  };
}
