const Restore = (() => {
  // 듣기 줄 하나의 화면 상태를 계산한다. DOM은 다루지 않는다.
  // 이미 통과했거나 공개된 칸의 정답만 채우고, 아직 풀지 않은 칸은 비워 둔다.
  function describeListeningRow(question, word) {
    const status = question.status;
    const settled = status === "passed" || status === "revealed";
    const englishLocked = settled || Boolean(question.englishLocked);
    const meaningLocked = settled || Boolean(question.meaningLocked);
    if ((englishLocked || meaningLocked) && !word) return null;

    const passedMark = status === "revealed" ? "" : "○";
    const field = (locked, value) => locked
      ? { value, readOnly: true, mark: passedMark }
      : { value: "", readOnly: false, mark: "" };

    let message = "";
    if (status === "passed") {
      message = "✓ 통과";
    } else if (status === "revealed") {
      message = "정답 공개 · 복습 필요";
    } else if (question.remaining < 3) {
      message = `남은 기회 ${question.remaining}번`;
    }

    return {
      english: field(englishLocked, englishLocked ? word.english : ""),
      meaning: field(meaningLocked, meaningLocked ? word.korean : ""),
      message,
      checkDisabled: settled
    };
  }

  // grade 결과 중 상태가 바뀐 줄이 하나라도 있으면 true
  function changedState(results) {
    return Array.isArray(results) && results.some(result =>
      Boolean(result) && result.outcome !== "skipped" && result.outcome !== "settled");
  }

  // 단계 이름 마지막 글자의 받침 유무로 목적격 조사를 고른다(받침 있음 "을", 없음 "를").
  function objectParticle(label) {
    const text = String(label);
    const code = text.charCodeAt(text.length - 1);
    if (code >= 0xac00 && code <= 0xd7a3) {
      return (code - 0xac00) % 28 === 0 ? "를" : "을";
    }
    return "를";
  }

  return { describeListeningRow, changedState, objectParticle };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Restore;
}
