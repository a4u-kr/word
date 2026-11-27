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

  return {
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
