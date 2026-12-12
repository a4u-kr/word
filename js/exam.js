// 시험 대비 모드(2026-12-12 대표님 승인, 기획-시험대비모드-20261212.md). 화면은 다루지 않는다.
// 듣기 시험 엔진(js/engine.js의 createListeningBatches·isMeaningCorrect·isMeaningClose·normalizeSpelling)을 그대로 쓴다.
// 저장은 wordstep.exam.v1 하나이고 진행 기록(wordstep.progress.v1)은 읽지도 쓰지도 않는다.
const Exam = (() => {
  const key = "wordstep.exam.v1";
  const corruptKey = `${key}.corrupt`;
  const MAX_BOOKS = 3;
  const BIG = 50;          // 이보다 많으면 연습·점검을 나눈다
  const PRACTICE_CHUNK = 25;
  const CHECK_CHUNK = 50;
  const CHECK_BATCH = 10;  // 점검 한 화면 줄 수(듣기 시험과 같게)
  const KINDS = ["practice", "weak", "full", "check", "recheck"];
  const WHENS = ["now", "later", "morning", "day", "before"];
  const WEAK_TYPES = ["spelling", "meaning", "both"];
  const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const wordKey = english => String(english).trim().normalize("NFC").toLowerCase();

  // ---------- 날짜(기기 시계, 날짜만 씀) ----------
  function dayString(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function addDays(day, count) {
    const [year, month, date] = day.split("-").map(Number);
    return dayString(new Date(year, month - 1, date + count));
  }

  function daysBetween(from, to) {
    const toTime = day => {
      const [year, month, date] = day.split("-").map(Number);
      return Date.UTC(year, month - 1, date);
    };
    return Math.round((toTime(to) - toTime(from)) / 86400000);
  }

  // ---------- 여러 단어장 합치기 ----------
  // 영어(대소문자 무시)가 같으면 한 번만. 뜻이 다르면 "뜻1, 뜻2"로 합쳐 둘 중 하나만 맞아도 정답(여러 뜻 채점 그대로).
  function mergeBooks(books) {
    const byKey = new Map();
    const merged = [];
    for (const book of books) {
      for (const word of book.words) {
        const id = wordKey(word.english);
        if (!id) continue;
        const korean = String(word.korean).trim();
        const found = byKey.get(id);
        if (!found) {
          byKey.set(id, { id, english: word.english, korean, from: [book.id] });
          continue;
        }
        if (merged.indexOf(found.english) === -1) merged.push(found.english);
        if (found.from.indexOf(book.id) === -1) found.from.push(book.id);
        if (korean && found.korean.split(", ").indexOf(korean) === -1 && found.korean !== korean) {
          found.korean = `${found.korean}, ${korean}`;
        }
      }
    }
    return { words: [...byKey.values()], merged };
  }

  // 단어 하나에 듣기 + 두 칸 쓰기 약 20~25초(추정)
  function estimateMinutes(count) {
    return [Math.round(count * 20 / 60), Math.round(count * 25 / 60)];
  }

  // size개 안쪽으로 고르게 나눈다(끝에 아주 작은 조각이 남지 않게. 204개 → 23·23·…·22)
  function chunk(keys, size) {
    const parts = Math.max(1, Math.ceil(keys.length / size));
    const base = Math.floor(keys.length / parts);
    const extra = keys.length % parts;
    const pieces = [];
    let start = 0;
    for (let index = 0; index < parts; index += 1) {
      const length = base + (index < extra ? 1 : 0);
      pieces.push(keys.slice(start, start + length));
      start += length;
    }
    return pieces;
  }

  // ---------- 계획 만들기 ----------
  // choice: 0 오늘, 1 내일, 2 모레. 간격은 추천만 하고 잠그지 않는다.
  function createPlan({ learnerId, books, choice, now = new Date(), random = Math.random }) {
    const { words } = mergeBooks(books);
    const keys = words.map(word => word.id);
    const big = keys.length > BIG;
    const today = dayString(now);
    const tasks = [];
    const add = (kind, day, when, extra = {}) => tasks.push(Object.assign({
      id: `t${tasks.length + 1}`, kind, day, when, done: false, doneAt: null, result: null
    }, extra));
    const practice = () => {
      const pieces = big ? chunk(keys, PRACTICE_CHUNK) : [keys];
      pieces.forEach((piece, index) => add("practice", 0, "now",
        { keys: piece, part: pieces.length > 1 ? index + 1 : 0, parts: pieces.length > 1 ? pieces.length : 0 }));
    };
    const finals = day => {
      const pieces = big ? chunk(keys, CHECK_CHUNK) : [keys];
      pieces.forEach((piece, index) => add("check", day, "before",
        { keys: piece, final: true, part: pieces.length > 1 ? index + 1 : 0, parts: pieces.length > 1 ? pieces.length : 0 }));
    };
    const shuffled = () => {
      const copy = keys.slice();
      for (let index = copy.length - 1; index > 0; index -= 1) {
        const pick = Math.floor(random() * (index + 1));
        const held = copy[index];
        copy[index] = copy[pick];
        copy[pick] = held;
      }
      return copy;
    };

    practice();
    add("weak", 0, "later");
    if (choice === 1) {
      // 많으면 두 번째 전체 연습 대신 약한 단어 중심(하루에 200개를 두 번 하기 어려움)
      if (big) add("weak", 1, "morning");
      else add("full", 1, "morning", { keys: shuffled() });
      finals(1);
    } else if (choice === 2) {
      if (big) add("weak", 1, "day");
      else add("check", 1, "day", { keys: keys.slice(), final: false });
      add("weak", 2, "morning");
      finals(2);
    } else {
      finals(0);
    }
    const createdAt = now.toISOString();
    return {
      id: `exam-${now.getTime().toString(36)}${Math.floor(random() * 1296).toString(36)}`,
      learnerId: learnerId === undefined ? null : learnerId,
      createdAt,
      updatedAt: createdAt,
      startDate: today,
      examDate: addDays(today, choice === 1 || choice === 2 ? choice : 0),
      books: books.map(book => ({ id: book.id, title: book.title, fingerprint: book.fingerprint })),
      keys,
      tasks,
      weak: {},
      ready: false,
      current: null
    };
  }

  // ---------- 할 일 ----------
  function nextTask(plan) {
    return plan.tasks.find(task => !task.done) || null;
  }

  const isWeak = (plan, id) => Object.prototype.hasOwnProperty.call(plan.weak, id);

  // 약한 단어 할 일이 맡은 단어 전부(이어서 할 일은 자기 몫 중 아직 약한 단어, 아니면 그때의 약한 단어)
  function weakPool(plan, task) {
    if (task.keys) {
      const known = new Set(plan.keys);
      return task.keys.filter(id => known.has(id) && isWeak(plan, id));
    }
    return plan.keys.filter(id => isWeak(plan, id));
  }

  // 할 일에 나오는 단어 이름표(약한 단어는 한 번에 25개까지, 계획 순서대로)
  function taskKeys(plan, task) {
    if (task.kind === "weak") return weakPool(plan, task).slice(0, PRACTICE_CHUNK);
    const known = new Set(plan.keys);
    return (task.keys || []).filter(id => known.has(id));
  }

  function taskWords(plan, task, words) {
    const byKey = new Map(words.map(word => [word.id, word]));
    return taskKeys(plan, task).map(id => byKey.get(id)).filter(Boolean);
  }

  function isCheckTask(task) {
    return task.kind === "check" || task.kind === "recheck";
  }

  // 화면에 보일 할 일 이름
  function taskLabel(task) {
    const part = task.parts ? ` ${task.part}/${task.parts}` : "";
    if (task.kind === "practice") return `받아쓰기 연습${part}`;
    if (task.kind === "weak") return task.keys ? "약한 단어 연습(이어서)" : "약한 단어 연습";
    if (task.kind === "full") return "연습 전체(순서 섞음)";
    if (task.kind === "recheck") return "틀린 단어 한 번 더 점검";
    return task.final ? `마지막 점검${part}` : "점검 전체 한 번";
  }

  // "언제" 추천 문구. 지난 날의 할 일은 "지금"으로 보여 준다.
  function dueText(plan, task, today) {
    const date = addDays(plan.startDate, task.day);
    const gap = daysBetween(today, date);
    if (gap < 0) return "지금";
    const dayName = gap === 0 ? "오늘" : gap === 1 ? "내일" : gap === 2 ? "모레" : `${gap}일 뒤`;
    if (task.when === "before") return gap === 0 ? "시험 직전" : `${dayName} 시험 직전`;
    if (task.when === "now") return gap === 0 ? "지금" : dayName;
    if (task.when === "later") {
      if (gap > 0) return dayName;
      return plan.examDate === plan.startDate ? "30분~1시간 뒤" : "2~3시간 뒤";
    }
    if (task.when === "morning") return `${dayName} 아침`;
    return dayName;
  }

  // ---------- 약한 단어 ----------
  // 첫 채점에서 두 칸 모두 맞으면 약한 단어에서 빠지고, 하나라도 틀리면 들어간다(아깝다·공개 포함)
  function applyFirstTry(plan, firstTry) {
    const weak = Object.assign({}, plan.weak);
    let passed = 0;
    let spelling = 0;
    let meaning = 0;
    let close = 0;
    for (const id of Object.keys(firstTry)) {
      const { english, meaning: meaningOk, close: wasClose } = firstTry[id];
      if (!english) spelling += 1;
      if (!meaningOk) meaning += 1;
      if (wasClose) close += 1;
      if (english && meaningOk) {
        passed += 1;
        delete weak[id];
      } else {
        weak[id] = !english && !meaningOk ? "both" : !english ? "spelling" : "meaning";
      }
    }
    return { weak, result: { total: Object.keys(firstTry).length, passed, spelling, meaning, close } };
  }

  // 연습·점검 하나를 끝낸다. 마지막 점검을 다 하면 틀린 단어만 "한 번 더 점검"을 더하거나 준비 완료.
  function finishTask(plan, taskId, firstTry, now = new Date()) {
    const task = plan.tasks.find(item => item.id === taskId);
    if (!task || task.done) return plan;
    const { weak, result } = applyFirstTry(plan, firstTry);
    if (isCheckTask(task)) {
      result.failed = Object.keys(firstTry).filter(id => !(firstTry[id].english && firstTry[id].meaning));
    }
    let tasks = plan.tasks.map(item => item.id === taskId
      ? Object.assign({}, item, { done: true, doneAt: now.toISOString(), result })
      : item);
    if (task.kind === "weak") {
      // 25개를 넘어 이번에 못 한 약한 단어는 바로 뒤 "이어서" 할 일로 넘긴다
      const rest = weakPool(plan, task).filter(id => !Object.prototype.hasOwnProperty.call(firstTry, id));
      if (rest.length) {
        const at = tasks.findIndex(item => item.id === taskId) + 1;
        const follow = { id: newTaskId(tasks), kind: "weak", day: task.day, when: task.when, keys: rest,
          done: false, doneAt: null, result: null };
        tasks = tasks.slice(0, at).concat([follow], tasks.slice(at));
      }
    }
    const next = Object.assign({}, plan, { tasks, weak, current: null, updatedAt: now.toISOString() });
    return settleReady(next);
  }

  // 겹치지 않는 새 할 일 이름표
  function newTaskId(tasks) {
    let number = tasks.length + 1;
    const used = new Set(tasks.map(task => task.id));
    while (used.has(`t${number}`)) number += 1;
    return `t${number}`;
  }

  // 마지막 점검(check) 조각 번호를 다시 매긴다
  function numberFinals(tasks) {
    const finals = tasks.filter(task => task.kind === "check" && task.final);
    return tasks.map(task => {
      const index = finals.indexOf(task);
      if (index === -1) return task;
      return Object.assign({}, task, { part: finals.length > 1 ? index + 1 : 0, parts: finals.length > 1 ? finals.length : 0 });
    });
  }

  // 할 일에 단어가 없으면(약한 단어 0개 등) 건너뛴다
  function skipTask(plan, taskId, now = new Date()) {
    const tasks = plan.tasks.map(item => item.id === taskId && !item.done
      ? Object.assign({}, item, { done: true, doneAt: now.toISOString(), result: { total: 0, passed: 0, spelling: 0, meaning: 0, close: 0, skipped: true } })
      : item);
    return settleReady(Object.assign({}, plan, { tasks, current: null, updatedAt: now.toISOString() }));
  }

  // 마지막 점검(조각들)과 한 번 더 점검을 모두 끝냈을 때, 단어마다 가장 최근 점검 결과를 본다
  function settleReady(plan) {
    const finals = plan.tasks.filter(task => task.final);
    if (!finals.length || finals.some(task => !task.done)) return Object.assign({}, plan, { ready: false });
    const latest = new Map();
    for (const task of finals) {
      const failed = new Set((task.result && task.result.failed) || []);
      for (const id of taskKeys(plan, task)) latest.set(id, !failed.has(id));
    }
    const failing = plan.keys.filter(id => latest.get(id) === false);
    const missing = plan.keys.filter(id => !latest.has(id));
    const left = failing.concat(missing);
    if (!left.length) return Object.assign({}, plan, { ready: true });
    const day = finals[finals.length - 1].day;
    const recheck = {
      id: newTaskId(plan.tasks), kind: "recheck", day, when: "before", keys: left, final: true,
      done: false, doneAt: null, result: null
    };
    return Object.assign({}, plan, { ready: false, tasks: plan.tasks.concat([recheck]) });
  }

  // ---------- 단어장이 바뀌거나 지워졌을 때 (계획은 유지) ----------
  // findBook(id) → { id, title, words, fingerprint } 또는 없음
  function syncPlan(plan, findBook, now = new Date()) {
    const notices = [];
    const books = [];
    let changed = false;
    for (const entry of plan.books) {
      const book = findBook(entry.id);
      if (!book) {
        notices.push(`'${entry.title}' 단어장이 지워져 그 단어를 뺐어요`);
        changed = true;
        continue;
      }
      if (book.fingerprint !== entry.fingerprint || book.title !== entry.title) changed = true;
      books.push(book);
    }
    if (!books.length) return { plan: null, notices, removed: true };
    const { words } = mergeBooks(books);
    const keys = words.map(word => word.id);
    if (!changed) return { plan, words, notices, removed: false };

    const known = new Set(keys);
    const before = new Set(plan.keys);
    const added = keys.filter(id => !before.has(id));
    const dropped = plan.keys.filter(id => !known.has(id));
    for (const entry of plan.books) {
      const book = findBook(entry.id);
      if (book && book.fingerprint !== entry.fingerprint && (added.length || dropped.length)) {
        const parts = [];
        if (dropped.length) parts.push(`${dropped.length}개를 빼고`);
        if (added.length) parts.push(`${added.length}개를 더했어요`);
        const text = parts.join(" ").replace(/빼고$/, "뺐어요");
        notices.push(`'${book.title}' 단어장이 바뀌어 단어 ${text}`);
      }
    }
    const weak = {};
    for (const id of Object.keys(plan.weak)) if (known.has(id)) weak[id] = plan.weak[id];
    for (const id of added) weak[id] = "both"; // 아직 연습하지 않은 단어
    let tasks = plan.tasks.map(task => task.keys
      ? Object.assign({}, task, { keys: task.keys.filter(id => known.has(id)) })
      : task);
    let ready = plan.ready;
    if (added.length) {
      const openFinals = tasks.filter(task => task.final && !task.done);
      if (openFinals.length) {
        // 남은 마지막 점검의 빈자리(50개까지)를 먼저 채우고, 나머지는 50개 이하 조각으로 바로 뒤에 더한다
        const last = openFinals[openFinals.length - 1];
        const room = Math.max(0, CHECK_CHUNK - last.keys.length);
        const filled = Object.assign({}, last, { keys: last.keys.concat(added.slice(0, room)) });
        const extra = added.slice(room);
        const at = tasks.indexOf(last);
        const pieces = [];
        if (extra.length) {
          for (const piece of chunk(extra, CHECK_CHUNK)) {
            pieces.push({ id: newTaskId(tasks.concat(pieces)), kind: last.kind, day: last.day, when: last.when, keys: piece,
              final: true, done: false, doneAt: null, result: null });
          }
        }
        tasks = numberFinals(tasks.slice(0, at).concat([filled], pieces, tasks.slice(at + 1)));
      } else if (tasks.some(task => task.final)) {
        const day = tasks.filter(task => task.final).pop().day;
        for (const piece of chunk(added, CHECK_CHUNK)) {
          tasks = tasks.concat([{ id: newTaskId(tasks), kind: "recheck", day, when: "before", keys: piece, final: true,
            done: false, doneAt: null, result: null }]);
        }
        ready = false;
      }
    }
    const current = added.length || dropped.length ? null : plan.current;
    const next = Object.assign({}, plan, {
      books: books.map(book => ({ id: book.id, title: book.title, fingerprint: book.fingerprint })),
      keys, weak, tasks, ready, current, updatedAt: now.toISOString()
    });
    return { plan: ready ? next : settleIfDone(next, plan), words, notices, removed: false };
  }

  // 단어가 빠져 마지막 점검이 모두 끝난 상태가 되면 준비 완료를 다시 계산한다
  function settleIfDone(next, previous) {
    if (previous.ready && next.ready) return next;
    const finals = next.tasks.filter(task => task.final);
    return finals.length && finals.every(task => task.done) ? settleReady(next) : next;
  }

  // 시험 날이 지났으면 "over", 이틀 지나면 "expired"(정리 대상)
  function planStatus(plan, today) {
    const gap = daysBetween(plan.examDate, today);
    if (gap >= 2) return "expired";
    if (gap >= 1) return "over";
    return plan.ready ? "ready" : "active";
  }

  // ---------- 첫 채점 기록을 남기는 연습 엔진 ----------
  // 듣기 시험 묶음을 감싸 첫 채점의 칸별 결과를 모은다. 이어하기 되감기에서도 같은 결과가 나온다.
  function createPractice(words) {
    const engine = createListeningBatches(words);
    const first = {};
    function grade(inputs) {
      const offset = engine.batchInfo().start - 1;
      const results = engine.grade(inputs);
      results.forEach((result, index) => {
        if (!result || result.outcome === "settled" || result.outcome === "skipped") return;
        const word = words[offset + index];
        if (!word || first[word.id]) return;
        const meaningInput = inputs[index] && typeof inputs[index].meaning === "string" ? inputs[index].meaning : "";
        first[word.id] = {
          english: result.englishPassed,
          meaning: result.meaningPassed,
          close: !result.meaningPassed && isMeaningClose(meaningInput.trim(), word.korean)
        };
      });
      return results;
    }
    return {
      questions: () => engine.questions(),
      grade,
      pronunciation: number => engine.pronunciation(number),
      batchInfo: () => engine.batchInfo(),
      batchFinished: () => engine.batchFinished(),
      advanceBatch: () => engine.advanceBatch(),
      isDone: () => engine.isDone(),
      summary: () => engine.summary(),
      wordStates: () => engine.wordStates(),
      firstTry: () => JSON.parse(JSON.stringify(first))
    };
  }

  // ---------- 학원식 점검: 다 쓰고 한 번만 채점 ----------
  // 묶음마다 한 번 채점하면 그 묶음은 끝. 빈 칸도 틀림. 아깝다도 틀림(결과에 따로 표시).
  function createCheck(words) {
    const states = words.map(word => ({ id: word.id, graded: false, english: false, meaning: false, close: false }));
    const total = Math.ceil(words.length / CHECK_BATCH);
    let index = 0;
    const range = () => [index * CHECK_BATCH, Math.min(index * CHECK_BATCH + CHECK_BATCH, words.length)];
    const batchFinished = () => {
      const [start, end] = range();
      return states.slice(start, end).every(state => state.graded);
    };
    function questions() {
      const [start, end] = range();
      return states.slice(start, end).map((state, offset) => ({
        number: offset + 1,
        status: !state.graded ? "open" : state.english && state.meaning ? "passed" : "revealed",
        englishLocked: false,
        meaningLocked: false,
        remaining: 1
      }));
    }
    function grade(inputs) {
      const [start, end] = range();
      if (batchFinished()) return states.slice(start, end).map(() => ({ outcome: "settled" }));
      return states.slice(start, end).map((state, offset) => {
        const word = words[start + offset];
        const input = inputs[offset] || {};
        const english = typeof input.english === "string" ? input.english : "";
        const meaning = typeof input.meaning === "string" ? input.meaning.trim() : "";
        state.graded = true;
        state.english = Boolean(normalizeSpelling(english)) && normalizeSpelling(english) === normalizeSpelling(word.english);
        state.meaning = Boolean(meaning) && isMeaningCorrect(meaning, word.korean);
        state.close = !state.meaning && Boolean(meaning) && isMeaningClose(meaning, word.korean);
        const passed = state.english && state.meaning;
        const result = { outcome: passed ? "passed" : "revealed", englishPassed: state.english, meaningPassed: state.meaning,
          close: state.close, remaining: 0 };
        if (!passed) result.answers = { english: word.english, meaning: word.korean };
        return result;
      });
    }
    return {
      questions,
      grade,
      pronunciation: number => {
        const word = words[range()[0] + number - 1];
        return word ? word.english : undefined;
      },
      batchInfo: () => {
        const [start, end] = range();
        return { number: total ? index + 1 : 0, total, start: total ? start + 1 : 0, end };
      },
      batchFinished,
      advanceBatch: () => {
        if (!batchFinished() || index + 1 >= total) return false;
        index += 1;
        return true;
      },
      isDone: () => states.every(state => state.graded),
      summary: () => ({
        passed: states.filter(state => state.english && state.meaning).length,
        total: states.length,
        spelling: states.filter(state => !state.english).length,
        meaning: states.filter(state => !state.meaning).length,
        close: states.filter(state => state.close).length
      }),
      firstTry: () => {
        const map = {};
        for (const state of states) {
          if (state.graded) map[state.id] = { english: state.english, meaning: state.meaning, close: state.close };
        }
        return map;
      }
    };
  }

  // ---------- 저장 ----------
  const emptyData = () => ({ version: 1, plans: {} });
  const isKeyList = value => Array.isArray(value) && value.every(item => typeof item === "string");

  function isTask(task) {
    return isObject(task) && typeof task.id === "string" && KINDS.indexOf(task.kind) !== -1 &&
      [0, 1, 2].indexOf(task.day) !== -1 && WHENS.indexOf(task.when) !== -1 && typeof task.done === "boolean" &&
      (task.keys === undefined || isKeyList(task.keys)) && (task.kind === "weak" || isKeyList(task.keys)) &&
      (task.result === null || task.result === undefined || isObject(task.result));
  }

  function isPlan(plan) {
    return isObject(plan) && typeof plan.id === "string" &&
      (plan.learnerId === null || typeof plan.learnerId === "string") &&
      /^\d{4}-\d{2}-\d{2}$/.test(plan.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(plan.examDate) &&
      Array.isArray(plan.books) && plan.books.length >= 1 && plan.books.length <= MAX_BOOKS &&
      plan.books.every(book => isObject(book) && typeof book.id === "string" && typeof book.title === "string" &&
        typeof book.fingerprint === "string") &&
      isKeyList(plan.keys) && Array.isArray(plan.tasks) && plan.tasks.every(isTask) &&
      isObject(plan.weak) && Object.keys(plan.weak).every(id => WEAK_TYPES.indexOf(plan.weak[id]) !== -1) &&
      typeof plan.ready === "boolean";
  }

  // 끝낸 할 일의 결과가 망가졌으면 그 할 일만 안 한 상태로 되돌린다(점검은 틀린 단어 목록이 있어야 함)
  function cleanTasks(plan) {
    let broken = false;
    const tasks = plan.tasks.map(task => {
      if (!task.done) return task;
      const result = task.result;
      const ok = isObject(result) && (result.skipped === true ||
        (!isCheckTask(task) && result.failed === undefined) || isKeyList(result.failed));
      if (ok) return task;
      broken = true;
      return Object.assign({}, task, { done: false, doneAt: null, result: null });
    });
    return broken ? Object.assign({}, plan, { tasks, ready: false }) : plan;
  }

  // 중간 기록이 이상하면 그 칸만 버린다
  function cleanCurrent(plan) {
    const current = plan.current;
    const ok = isObject(current) && typeof current.taskId === "string" &&
      (current.stage === "listening" || current.stage === "listeningReview") && Array.isArray(current.log) &&
      (current.stage === "listening" || (Array.isArray(current.mainStates) && isObject(current.first)));
    return ok ? plan : Object.assign({}, plan, { current: null });
  }

  function loadExams(storage) {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch (error) {
      return { status: "unavailable", data: emptyData() };
    }
    if (raw === null) return { status: "ok", data: emptyData() };
    let data = null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && isObject(parsed.plans)) {
        data = emptyData();
        // 이상한 계획 하나 때문에 나머지를 버리지 않는다
        for (const id of Object.keys(parsed.plans)) {
          if (isPlan(parsed.plans[id]) && parsed.plans[id].id === id) data.plans[id] = cleanCurrent(cleanTasks(parsed.plans[id]));
        }
      }
    } catch (error) {
      data = null;
    }
    if (data) return { status: "ok", data };
    try {
      storage.setItem(corruptKey, raw);
    } catch (error) {
      return { status: "corrupt", data: emptyData(), backupFailed: true };
    }
    return { status: "corrupt", data: emptyData() };
  }

  function saveExams(storage, data) {
    try {
      storage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
      return false;
    }
  }

  function putPlan(data, plan) {
    const plans = Object.assign({}, data.plans);
    plans[plan.id] = plan;
    return { version: 1, plans };
  }

  function removePlans(data, keep) {
    const plans = {};
    for (const id of Object.keys(data.plans)) if (keep(data.plans[id])) plans[id] = data.plans[id];
    return { version: 1, plans };
  }

  // 이 학습자의 계획(시험 날짜가 가까운 순). 정리 대상(시험 이틀 뒤)은 뺀다.
  function plansFor(data, learnerId, today) {
    return Object.keys(data.plans).map(id => data.plans[id])
      .filter(plan => plan.learnerId === learnerId && planStatus(plan, today) !== "expired")
      .sort((left, right) => left.examDate < right.examDate ? -1 : left.examDate > right.examDate ? 1 :
        left.createdAt < right.createdAt ? -1 : 1);
  }

  function planForBook(data, learnerId, bookId, today) {
    return plansFor(data, learnerId, today).find(plan => plan.books.some(book => book.id === bookId)) || null;
  }

  function title(plan) {
    const names = plan.books.map(book => book.title);
    const joined = names.join(" + ");
    return [...joined].length <= 24 || names.length === 1 ? joined : `${names[0]} 외 ${names.length - 1}개`;
  }

  return {
    key, MAX_BOOKS, BIG, PRACTICE_CHUNK, CHECK_CHUNK,
    wordKey, dayString, addDays, daysBetween, mergeBooks, estimateMinutes, createPlan, nextTask, taskKeys, taskWords,
    isCheckTask, taskLabel, dueText, applyFirstTry, finishTask, skipTask, syncPlan, planStatus,
    createPractice, createCheck, loadExams, saveExams, putPlan, removePlans, plansFor, planForBook, title, isPlan
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Exam;
}
