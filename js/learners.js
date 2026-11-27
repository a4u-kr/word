const Learners = (() => {
  const key = "wordstep.learners.v1";
  const corruptKey = `${key}.corrupt`;
  const limit = 10;
  const nameLimit = 10;
  const emptyData = () => ({ version: 1, learners: [], currentId: null });
  let sequence = 0;

  function validateName(input, learners) {
    const name = input.trim().normalize("NFC").replace(/\s+/g, " ");
    if (!name) return { error: "이름을 입력해 주세요" };
    if ([...name].length > nameLimit) return { error: "이름은 10자까지 입력할 수 있어요" };
    if (name === "손님") return { error: "손님은 학습자 이름으로 쓸 수 없어요" };
    if (learners.some(learner => learner.name.toLowerCase() === name.toLowerCase())) {
      return { error: "같은 이름이 있어요" };
    }
    if (learners.length >= limit) return { error: "학습자는 10명까지 만들 수 있어요" };
    return { name };
  }

  function addLearner(data, input, now = new Date().toISOString()) {
    const result = validateName(input, data.learners);
    if (result.error) return result;
    let id;
    do {
      const token = globalThis.crypto?.randomUUID?.() ??
        `${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2)}`;
      id = `l-${token}`;
    } while (data.learners.some(learner => learner.id === id));
    const learner = { id, name: result.name, createdAt: now };
    return { data: { ...data, learners: [...data.learners, learner], currentId: id } };
  }

  function removeLearner(data, id) {
    return {
      ...data,
      learners: data.learners.filter(learner => learner.id !== id),
      currentId: data.currentId === id ? null : data.currentId
    };
  }

  function selectLearner(data, id) {
    return { ...data, currentId: data.learners.some(learner => learner.id === id) ? id : null };
  }

  function parseData(raw) {
    try {
      const data = JSON.parse(raw);
      if (data?.version !== 1 || !Array.isArray(data.learners) ||
          (data.currentId !== null && typeof data.currentId !== "string")) {
        return null;
      }
      const ids = new Set();
      for (const learner of data.learners) {
        if (!["id", "name", "createdAt"].every(field =>
          typeof learner?.[field] === "string" && learner[field].trim()) || ids.has(learner.id)) {
          return null;
        }
        ids.add(learner.id);
      }
      return { ...data, currentId: ids.has(data.currentId) ? data.currentId : null };
    } catch {
      return null;
    }
  }

  function loadLearners(storage) {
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

  function saveLearners(storage, data) {
    try {
      const normalized = parseData(JSON.stringify(data));
      if (!normalized) return false;
      const raw = storage.getItem(key);
      if (raw !== null && !parseData(raw) && storage.getItem(corruptKey) !== raw) {
        storage.setItem(corruptKey, raw);
      }
      storage.setItem(key, JSON.stringify(normalized));
      return true;
    } catch {
      return false;
    }
  }

  return { validateName, addLearner, removeLearner, selectLearner, loadLearners, saveLearners };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Learners;
}
