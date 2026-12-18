function normalizeMeaning(value) {
  return value.normalize("NFC");
}

// 영어 철자 비교용 글자(2026-12-16 대표님 결정): 자리 표시 기호(~ ～ 〜 … ... ○ ◯ △ □ _ ＿)와
// 맨 앞·맨 끝에 혼자 있는 하이픈·줄표(- – —)를 빼고, 빈칸은 한 칸으로 맞춘다.
// 낱말에 붙은 하이픈("well-known")·아포스트로피·글자는 그대로 본다. 화면·저장 글자는 바꾸지 않는다.
// 기호만 있는 글자는 빼면 비므로 기호 그대로(빈칸만 정리) 비교한다. 그래야 기호뿐인 단어도 맞힐 수 있고,
// 기호만 쓴 답은 빈 답이 아니라 오답이 된다(뜻 채점의 "기호만 쓴 답은 오답 1회"와 같다).
// 2026-12-18 대표님 결정: ① 낱말 사이 하이픈·줄표의 앞뒤 빈칸은 무시한다("heart - to - heart" = "heart-to-heart").
// 하이픈을 아예 뺀 "heart to heart"는 오답이다. 맨 앞·맨 끝에 혼자 있는 줄표만 자리 표시로 뺀다.
// ② 맨 끝의 . ? ! 는 무시한다("Thank you." = "thank you", "Mr" = "Mr."). 가운데 문장부호는 그대로 본다.
function normalizeSpelling(value) {
  const words = value.normalize("NFC").split(/\s+/).filter(piece => piece !== "");
  // 글자·숫자가 하나도 없으면(기호뿐) 빈칸만 정리해 그대로 비교한다("#"≠"#!", "- -"≠"--", 동진 3차 검토)
  if (!/[\p{L}\p{N}]/u.test(value)) return words.join(" ").toLowerCase();
  const lone = /^[-–—]+$/;
  const pieces = words.join(" ")
    .replace(/(?:[~～〜…○◯△□_＿]|\.{2,})+/g, " ")
    .split(" ")
    .filter(piece => piece !== "");
  while (pieces.length && lone.test(pieces[0])) pieces.shift();
  while (pieces.length) {
    const last = pieces[pieces.length - 1].replace(/[.?!？！]+$/, "");
    if (!last || lone.test(last)) {
      pieces.pop();
    } else {
      pieces[pieces.length - 1] = last;
      break;
    }
  }
  return (pieces.length ? pieces : words).join(" ")
    .replace(/ ?([-–—]) ?/g, "$1")
    .toLowerCase();
}

// 여러 뜻: 쉼표(, ， 、)·세미콜론(;)·슬래시(/)로 나눈다. 괄호로는 나누지 않는다.
// 괄호 안의 기호로는 나누지 않는다("(상, 벌을) 주다"는 한 뜻). 괄호 짝이 안 맞으면 괄호를 무시하고 나눈다.
const meaningSeparators = /[,，、;/]/;
// 괄호 종류(2026-12-11 넓힘): ( ) （ ） [ ] ［ ］ { } ｛ ｝ < > ＜ ＞ 〈 〉 「 」
const openParens = "(（[［{｛<＜〈「";
const closeParens = ")）]］}｝>＞〉」";
const escapeClass = chars => chars.replace(/[\]\[\\^-]/g, "\\$&");
const parenGroup = new RegExp("[" + escapeClass(openParens) + "][^" + escapeClass(openParens + closeParens) + "]*[" +
  escapeClass(closeParens) + "]", "g");
const parenChars = new RegExp("[" + escapeClass(openParens + closeParens) + "]", "g");

// 자리 표시 기호(2026-12-11): ~ ～ 〜 … ... ○ ◯ △ □ _ ＿ 는 채점에서 뺀다
const placeholderRun = /(?:[~～〜…○◯△□_＿]|\.{2,})+/g;
const placeholderMark = "\u0001";
// 받침 따라 바뀌는 조사는 같은 것으로 본다
const particleCanon = { "을": "을", "를": "을", "이": "이", "가": "이", "은": "은", "는": "은", "와": "와", "과": "와", "으로": "로", "로": "로" };
// 뜻 맨 앞의 "자리 표시 + 조사" 묶음(통째로 빼도 정답)
const leadingGroup = /^\s*(?:[~～〜…○◯△□_＿]|\.{2,})+\s*(?:에게서|에게|에서|한테|으로|을|를|이|가|은|는|와|과|에|께|로|의|도)?\s*/;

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

// 뜻 비교용 글자: 띄어쓰기·자리 표시 기호를 빼고, 조사는 한 모양으로 맞춘다. 끝의 "~다"는 그대로 둔다.
// 조사로 보는 곳: ① 자리 표시 기호 바로 뒤, ② 두 글자 이상 낱말의 끝 글자이고 뒤에 띄어쓰기나 닫는 괄호가 있을 때.
// 그래서 "가다"·"이다"처럼 낱말 안의 글자는 바꾸지 않는다.
function meaningKey(value) {
  return value.normalize("NFC")
    .replace(placeholderRun, placeholderMark)
    .replace(/\u0001\s*(으로|을|를|이|가|은|는|와|과|로)(?!다(?:\s|$))/g, (_, particle) => placeholderMark + particleCanon[particle])
    .replace(/([가-힣])(으로|을|를|이|가|은|는|와|과|로)(?=[\s)）\]］}｝>＞〉」])/g, (_, before, particle) => before + particleCanon[particle])
    .replace(/[\u0001\s]/g, "");
}

// 괄호 짝이 맞는지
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
    result = result.replace(parenGroup, "");
  } while (result !== previous);
  return result;
}

// 단어장 뜻 한 조각을 정답으로 인정하는 모양들(2026-12-09·12-11 대표님 결정):
// 원래 그대로 "(상을)주다", 괄호째 뺀 것 "주다", 괄호 기호만 뺀 것 "상을주다".
// 뜻 맨 앞이 "~을 돌보다"처럼 자리 표시+조사 묶음이면 그 묶음을 뺀 "돌보다"도 인정한다. 빈 글자는 인정하지 않는다
function meaningForms(part) {
  const variants = [part];
  const stripped = part.normalize("NFC").replace(leadingGroup, "");
  if (stripped !== part.normalize("NFC") && Array.from(meaningKey(stripped)).length >= 2) variants.push(stripped);
  const forms = [];
  for (const variant of variants) {
    const key = meaningKey(variant);
    const candidates = [key];
    if (hasBalancedParens(key)) candidates.push(withoutParenGroups(key), key.replace(parenChars, ""));
    for (const form of candidates) {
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

function allMeaningOptions(korean) {
  const options = meaningForms(korean);
  for (const part of meaningParts(korean)) {
    for (const form of meaningForms(part)) {
      if (options.indexOf(form) === -1) options.push(form);
    }
  }
  return options;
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

// 글자(음절) 단위 편집 거리
function editDistance(a, b) {
  const left = Array.from(a);
  const right = Array.from(b);
  let previous = right.map((_, index) => index + 1);
  previous.unshift(0);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[right.length];
}

// "아깝다! 다시 써 볼래?"(2026-12-11): 틀렸지만 한두 글자 차이(오타 수준)인지.
// 2글자 이하 뜻은 기회 없음, 3~5글자는 1글자 차이까지, 6글자 이상은 2글자 차이까지. 정답으로 바꿔 주지는 않는다.
function closeLimit(length) {
  if (length <= 2) return 0;
  return length <= 5 ? 1 : 2;
}

// 둘 다 "~다"로 끝나는데 "다" 바로 앞 글자(동사의 중심)가 다르면 오타가 아니라 다른 낱말로 본다(예: 주다/받다)
function differentVerb(a, b) {
  const left = Array.from(a);
  const right = Array.from(b);
  return left.length >= 2 && right.length >= 2 && left[left.length - 1] === "다" && right[right.length - 1] === "다" &&
    left[left.length - 2] !== right[right.length - 2];
}

function isMeaningClose(answer, korean) {
  if (!meaningKey(answer) || meaningParts(answer).length === 0) return false;
  if (isMeaningCorrect(answer, korean)) return false;
  const answers = answerForms(answer);
  return allMeaningOptions(korean).some(option => {
    const limit = closeLimit(Array.from(option).length);
    return limit > 0 && answers.some(form => {
      const distance = editDistance(form, option);
      return distance > 0 && distance <= limit && !differentVerb(form, option);
    });
  });
}

function createQuiz(words, { answerField, promptField, promptKey, normalize, matches, isClose = null }) {
  const states = words.map(({ id }) => ({
    id,
    attempts: 0,
    wrongAttempts: 0,
    revealed: false,
    passed: false
  }));
  // 아깝다 기회를 쓴 문제(저장되는 단어 상태에는 넣지 않는다. 이어하기는 답 기록을 다시 돌려 똑같이 만든다)
  const closeUsed = new Set();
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

    const expected = words[index][answerField];
    if (matches(normalizedAnswer, expected)) {
      state.attempts += 1;
      state.passed = true;
      return { outcome: "correct" };
    }

    // 아깝다: 한 문제에 한 번, 틀린 횟수·시도 횟수에 넣지 않고 한 번 더 쓰게 한다
    if (isClose && !closeUsed.has(index) && isClose(normalizedAnswer, expected)) {
      closeUsed.add(index);
      return { outcome: "close" };
    }

    state.attempts += 1;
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
    matches: isMeaningCorrect,
    isClose: isMeaningClose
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
    if (!result || result.outcome === "empty" || result.outcome === "close") {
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
    isMeaningCorrect, otherMeanings, isMeaningClose, normalizeSpelling
  };
}
