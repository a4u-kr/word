function normalizeMeaning(value) {
  return value.normalize("NFC");
}

function normalizeSpelling(value) {
  return value.trim().normalize("NFC").toLowerCase();
}

function createQuiz(words, { answerField, promptField, promptKey, normalize }) {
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
    if (normalizedAnswer === normalize(expected)) {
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
    normalize: normalizeMeaning
  });
}

function createSpellingQuiz(words) {
  return createQuiz(words, {
    answerField: "english",
    promptField: "korean",
    promptKey: "prompt",
    normalize: normalizeSpelling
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
      state.meaningPassed ||= Boolean(meaningAnswer) && meaningAnswer === normalizeMeaning(word.korean);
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
    createListeningQuiz, createListeningBatches, createListeningReview
  };
}
