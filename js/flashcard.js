// 카드로 익히기(플래시카드) 로직. 화면(DOM)·저장소를 다루지 않는 순수 함수 모음.
// 원칙: 여섯 단계 기록(wordstep.progress.v1)과 완료 판정에 손대지 않는다. 카드 결과는 저장하지 않는다(A안, 2026-12-07 결정).
const Flashcard = (() => {
  const DIRECTIONS = ["en-ko", "ko-en"];

  function isCardWord(word) {
    return Boolean(word) && typeof word.english === "string" && word.english.trim() !== "" &&
      typeof word.korean === "string" && word.korean.trim() !== "";
  }

  // Fisher–Yates. random은 0 이상 1 미만을 돌려주는 함수(시험에서 바꿔 끼운다)
  function shuffleInPlace(list, from, random) {
    for (let i = list.length - 1; i > from; i -= 1) {
      let value = Number(random());
      if (!(value >= 0 && value < 1)) value = 0;
      const j = from + Math.floor(value * (i - from + 1));
      const temp = list[i];
      list[i] = list[j];
      list[j] = temp;
    }
  }

  // words: [{ english, korean, ... }]. 올바른 단어가 하나도 없으면 null
  function createDeck(words, options) {
    const settings = options || {};
    const random = typeof settings.random === "function" ? settings.random : Math.random;
    const source = Array.isArray(words) ? words : [];
    // 카드 하나 = 단어 목록의 한 줄. 같은 뜻 단어가 있어도 순서 번호(index)로 구분한다
    const cards = [];
    source.forEach(word => {
      if (isCardWord(word)) {
        cards.push({ index: cards.length, word: { id: word.id, english: word.english, korean: word.korean } });
      }
    });
    if (!cards.length) return null;

    let direction = DIRECTIONS.indexOf(settings.direction) >= 0 ? settings.direction : "en-ko";
    let shuffle = settings.shuffle === true;
    let round = 1;
    let order = [];
    let position = 0;
    let flipped = false;
    let known = [];
    let unknown = [];

    function startRound(list) {
      order = list.slice();
      if (shuffle) shuffleInPlace(order, 0, random);
      position = 0;
      flipped = false;
      known = [];
      unknown = [];
    }

    function isFinished() {
      return position >= order.length;
    }

    function faces(word) {
      return direction === "en-ko"
        ? { front: word.english, back: word.korean }
        : { front: word.korean, back: word.english };
    }

    function current() {
      if (isFinished()) return null;
      const card = order[position];
      const face = faces(card.word);
      return {
        word: { id: card.word.id, english: card.word.english, korean: card.word.korean },
        index: card.index,
        number: position + 1,
        total: order.length,
        round,
        direction,
        flipped,
        front: face.front,
        back: face.back,
        // 뜻→영어에서는 앞면 발음이 답을 알려 주므로 뒷면에서만 소리를 낸다
        canSpeak: direction === "en-ko" || flipped
      };
    }

    function flip() {
      if (isFinished()) return false;
      flipped = !flipped;
      return true;
    }

    // 뒤집은 뒤에만 매길 수 있다(결정 ④). 매기면 다음 카드 앞면으로 간다
    function mark(isKnown) {
      if (isFinished() || !flipped) return false;
      const card = order[position];
      (isKnown ? known : unknown).push(card);
      position += 1;
      flipped = false;
      return true;
    }

    // 방향을 바꾸면 지금 카드는 앞면으로 돌아간다. 진행 수와 매긴 결과는 그대로
    function setDirection(value) {
      if (DIRECTIONS.indexOf(value) < 0) return false;
      if (value !== direction) {
        direction = value;
        flipped = false;
      }
      return true;
    }

    // 섞기는 아직 안 본 카드(지금 카드 다음부터)만 바꾼다. 끄면 남은 카드를 단어 목록 순서로 되돌린다
    function setShuffle(value) {
      shuffle = value === true;
      const start = Math.min(position + 1, order.length);
      const rest = order.slice(start);
      if (shuffle) {
        shuffleInPlace(rest, 0, random);
      } else {
        rest.sort((a, b) => a.index - b.index);
      }
      order = order.slice(0, start).concat(rest);
      return shuffle;
    }

    function toWords(list) {
      return list.map(card => ({ id: card.word.id, english: card.word.english, korean: card.word.korean }));
    }

    function result() {
      return {
        finished: isFinished(),
        round,
        total: order.length,
        knownCount: known.length,
        unknownCount: unknown.length,
        known: toWords(known),
        unknown: toWords(unknown)
      };
    }

    // 몰라요 카드만 다음 바퀴로. 한 바퀴를 끝냈고 몰라요가 있을 때만 된다
    function retryUnknown() {
      if (!isFinished() || !unknown.length) return false;
      const next = unknown.slice().sort((a, b) => a.index - b.index);
      round += 1;
      startRound(next);
      return true;
    }

    // 모든 카드, 1바퀴부터 다시
    function restart() {
      round = 1;
      startRound(cards);
      return true;
    }

    startRound(cards);

    return {
      current, flip, mark, setDirection, setShuffle, result, retryUnknown, restart, isFinished,
      direction: () => direction,
      shuffle: () => shuffle,
      round: () => round,
      size: () => cards.length
    };
  }

  return { DIRECTIONS, createDeck, shuffleInPlace };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Flashcard;
}
