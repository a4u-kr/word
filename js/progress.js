const Progress = (() => {
  const key = "wordstep.progress.v1";
  const corruptKey = `${key}.corrupt`;
  const STAGES = Object.freeze(["meaning", "meaningReview", "spelling", "spellingReview", "listening", "listeningReview"]);
  const singleQuestionMethods = Object.freeze(["submit", "advance"]);
  const recordedMethods = Object.freeze({
    meaning: singleQuestionMethods,
    meaningReview: singleQuestionMethods,
    spelling: singleQuestionMethods,
    spellingReview: singleQuestionMethods,
    listening: Object.freeze(["grade", "advanceBatch"]),
    listeningReview: Object.freeze(["grade", "advanceBatch", "advanceRound"])
  });
  const MAX_LOG = 5000;
  const MAX_LOG_CHARS = 150000;
  const encoder = new TextEncoder();

  function hash(text) {
    let value = 0x811c9dc5;
    for (const byte of encoder.encode(text)) {
      value = Math.imul(value ^ byte, 0x01000193);
    }
    return (value >>> 0).toString(16).padStart(8, "0");
  }

  function resultHash(result) {
    return hash(result === undefined ? "undefined" : JSON.stringify(result));
  }

  function copyJson(value) {
    return JSON.parse(JSON.stringify(value, (_, item) => {
      if (item === undefined || typeof item === "function" || typeof item === "symbol" ||
          (typeof item === "number" && !Number.isFinite(item))) {
        throw new TypeError("Progress requires JSON-compatible values");
      }
      return item;
    }));
  }

  function record(engine, methodNames, log) {
    const methods = new Set(methodNames);
    return new Proxy(engine, {
      get(target, name) {
        const method = Reflect.get(target, name);
        if (typeof method !== "function") return method;
        if (!methods.has(name)) return method.bind(target);
        return (...args) => {
          const a = copyJson(args);
          const result = method.apply(target, args);
          log.push({ m: name, a, h: resultHash(result) });
          return result;
        };
      }
    });
  }

  function replay(factory, log, methodNames) {
    try {
      if (!Array.isArray(log)) return { ok: false, reason: "invalid-log" };
      const methods = new Set(methodNames);
      const engine = factory();
      const restoredLog = copyJson(log);
      for (const [index, entry] of restoredLog.entries()) {
        if (!entry || !methods.has(entry.m) || typeof engine[entry.m] !== "function" ||
            !Array.isArray(entry.a) || typeof entry.h !== "string") {
          return { ok: false, reason: `invalid-entry:${index}` };
        }
        const result = engine[entry.m](...copyJson(entry.a));
        if (resultHash(result) !== entry.h) {
          return { ok: false, reason: `result-mismatch:${index}` };
        }
      }
      return { ok: true, engine: record(engine, methods, restoredLog), log: restoredLog };
    } catch {
      return { ok: false, reason: "replay-error" };
    }
  }

  function fingerprint(words) {
    return hash(JSON.stringify(words.map(({ id, english, korean }) => [id, english, korean])));
  }

  const emptyData = () => ({ version: 1, records: {} });
  const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const mainStages = new Set(["meaning", "spelling", "listening"]);
  const recordKey = (learnerId, wordbookId) => `${learnerId}|${wordbookId}`;

  function isWordState(state) {
    return isObject(state) && typeof state.id === "string" &&
      Object.entries(state).every(([field, value]) =>
        field === "id" || typeof value === "boolean" || Number.isFinite(value));
  }

  function isStageState([stage, states]) {
    return mainStages.has(stage) && Array.isArray(states) && states.every(isWordState);
  }

  function isRecord(record) {
    return isObject(record) &&
      ["learnerId", "wordbookId", "fingerprint", "updatedAt"].every(key => typeof record[key] === "string") &&
      Array.isArray(record.completedStages) && record.completedStages.every(stage => STAGES.includes(stage)) &&
      isObject(record.stageStates) && Object.entries(record.stageStates).every(isStageState) &&
      (record.current === null || (isObject(record.current) &&
        STAGES.includes(record.current.stage) && Array.isArray(record.current.log)));
  }

  function isData(data) {
    return data?.version === 1 && isObject(data.records) && Object.values(data.records).every(isRecord);
  }

  function parseData(raw) {
    try {
      const data = JSON.parse(raw);
      return isData(data) ? data : null;
    } catch {
      return null;
    }
  }

  function loadProgress(storage) {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      return { status: "unavailable", data: emptyData() };
    }
    if (raw === null) return { status: "ok", data: emptyData() };
    const data = parseData(raw);
    if (data) return { status: "ok", data };
    try {
      storage.setItem(corruptKey, raw);
    } catch {
      return { status: "corrupt", data: emptyData(), backupFailed: true };
    }
    return { status: "corrupt", data: emptyData() };
  }

  function saveProgress(storage, data) {
    try {
      const serialized = JSON.stringify(data);
      if (!parseData(serialized)) return false;
      const raw = storage.getItem(key);
      if (raw !== null && !parseData(raw) && storage.getItem(corruptKey) !== raw) {
        storage.setItem(corruptKey, raw);
      }
      storage.setItem(key, serialized);
      return true;
    } catch {
      return false;
    }
  }

  function getRecord(data, learnerId, wordbookId, fingerprint) {
    const record = data.records[recordKey(learnerId, wordbookId)];
    if (!record) return { status: "none", record: null };
    return { status: record.fingerprint === fingerprint ? "ok" : "stale", record };
  }

  function putRecord(data, record) {
    const key = recordKey(record.learnerId, record.wordbookId);
    return { ...data, records: { ...data.records, [key]: record } };
  }

  function removeRecords(data, keep) {
    return { ...data, records: Object.fromEntries(Object.entries(data.records).filter(([key, record]) => keep(record, key))) };
  }

  const nextStage = record => STAGES.find(stage => !record.completedStages.includes(stage)) ?? null;

  function newRecord(learnerId, wordbookId, fingerprint, now = new Date().toISOString()) {
    return { learnerId, wordbookId, fingerprint, updatedAt: now, completedStages: [], stageStates: {}, current: null };
  }

  function completeStage(record, stage, mainStageStates, now = new Date().toISOString()) {
    const completedStages = STAGES.filter(item => item === stage || record.completedStages.includes(item));
    const stageStates = mainStages.has(stage) && Array.isArray(mainStageStates)
      ? { ...record.stageStates, [stage]: mainStageStates.map(state => ({ ...state })) }
      : record.stageStates;
    return { ...record, completedStages, stageStates, current: null, updatedAt: now };
  }

  function resumeInfo(record) {
    const next = nextStage(record);
    const mainStage = { meaningReview: "meaning", spellingReview: "spelling", listeningReview: "listening" }[next];
    return { next, complete: next === null, missingStates: Boolean(mainStage && !Array.isArray(record.stageStates[mainStage])) };
  }

  function withCurrent(record, stage, log, now = new Date().toISOString()) {
    return { ...record, current: { stage, log: copyJson(log) }, updatedAt: now };
  }

  function currentLog(record, stage) {
    return record.current && record.current.stage === stage ? record.current.log : null;
  }

  // ---------- 공부 순서 고르기: 세 갈래 (2026-12-09) ----------
  // 갈래마다 "시험 → 그 복습"이 짝이다. 갈래는 아무 순서로 해도 된다. 세 갈래를 다 끝내면 단어장 완료.
  // 저장 형식은 그대로(v1)이고, 선택 칸 paused 하나만 더한다:
  //   paused: { meaning|spelling|listening: { stage, log } } = 다른 갈래로 옮길 때 보관한 하던 답 기록.
  // 옛 앱의 isRecord는 모르는 칸을 보지 않으므로 paused가 있어도 기록을 손상으로 보지 않는다.
  const TRACKS = Object.freeze({
    meaning: Object.freeze(["meaning", "meaningReview"]),
    spelling: Object.freeze(["spelling", "spellingReview"]),
    listening: Object.freeze(["listening", "listeningReview"])
  });
  const TRACK_NAMES = Object.freeze(["meaning", "spelling", "listening"]);

  function trackOf(stage) {
    return TRACK_NAMES.find(track => TRACKS[track].indexOf(stage) !== -1) || null;
  }

  function trackNext(record, track) {
    return TRACKS[track].find(stage => record.completedStages.indexOf(stage) === -1) || null;
  }

  function isTrackLog(record, track, entry) {
    return isObject(entry) && typeof entry.stage === "string" && Array.isArray(entry.log) &&
      entry.stage === trackNext(record, track);
  }

  // 이상하거나 쓸 수 없는 paused 칸만 버린다(기록의 나머지는 그대로 살린다).
  // 지금 하던 갈래(current)와 같은 갈래의 paused도 버린다(current가 우선).
  function cleanPaused(record) {
    if (!record || !Object.prototype.hasOwnProperty.call(record, "paused")) return record;
    const source = isObject(record.paused) ? record.paused : {};
    const currentTrack = record.current ? trackOf(record.current.stage) : null;
    const paused = {};
    for (const track of TRACK_NAMES) {
      if (track !== currentTrack && isTrackLog(record, track, source[track])) paused[track] = source[track];
    }
    const result = { ...record };
    if (Object.keys(paused).length) result.paused = paused;
    else delete result.paused;
    return result;
  }

  // 갈래별 상태. record가 없으면(처음) 모두 "안 함"
  function trackInfo(record) {
    const clean = record ? cleanPaused(record) : null;
    const tracks = TRACK_NAMES.map(track => {
      const next = clean ? trackNext(clean, track) : TRACKS[track][0];
      let started = false;
      if (clean && next) {
        started = Boolean(clean.current && clean.current.stage === next && Array.isArray(clean.current.log)) ||
          Boolean(clean.paused && clean.paused[track]);
      }
      return {
        track,
        next,
        done: next === null,
        started,
        missingStates: next === TRACKS[track][1] && !(clean && Array.isArray(clean.stageStates[track]))
      };
    });
    return {
      tracks,
      complete: tracks.every(item => item.done),
      fresh: !clean || (!clean.completedStages.length && !clean.current && !clean.paused)
    };
  }

  // stage를 시작하기 전에 부른다. 하던 다른 갈래의 기록은 paused로 보관하고,
  // 이 갈래에 보관된 기록이 있으면 current로 꺼낸다. 그 뒤 currentLog(record, stage)로 이어하기를 한다.
  function activateStage(record, stage) {
    const clean = cleanPaused(record);
    const track = trackOf(stage);
    const paused = { ...(clean.paused || {}) };
    let current = null;
    if (clean.current) {
      const currentTrack = trackOf(clean.current.stage);
      if (clean.current.stage === stage) {
        current = clean.current;
      } else if (currentTrack && currentTrack !== track && isTrackLog(clean, currentTrack, clean.current)) {
        paused[currentTrack] = clean.current;
      }
    }
    if (!current && paused[track] && paused[track].stage === stage) current = paused[track];
    delete paused[track];
    const result = { ...clean, current };
    if (Object.keys(paused).length) result.paused = paused;
    else delete result.paused;
    return result;
  }

  return {
    TRACKS, TRACK_NAMES, trackOf, trackInfo, activateStage, cleanPaused,
    STAGES, recordedMethods, MAX_LOG, record, replay, fingerprint, loadProgress, saveProgress, getRecord, putRecord,
    removeRecord: (data, learnerId, wordbookId) => removeRecords(data, (_, key) => key !== recordKey(learnerId, wordbookId)),
    removeLearnerRecords: (data, learnerId) => removeRecords(data, record => record.learnerId !== learnerId),
    removeWordbookRecords: (data, wordbookId) => removeRecords(data, record => record.wordbookId !== wordbookId),
    nextStage, newRecord, completeStage, resumeInfo, MAX_LOG_CHARS, withCurrent, currentLog,
    isLogTooLong: log => log.length > MAX_LOG,
    isLogTooLarge: log => JSON.stringify(log).length > MAX_LOG_CHARS
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Progress;
}
