const Wordbook = (() => {
  const key = "wordstep.wordbooks.v1";
  const corruptKey = `${key}.corrupt`;
  const exampleTitle = "예시 단어장";
  const titleLimit = 30;
  const wordLimit = 100;
  const hangul = /\p{Script=Hangul}/u;
  const lineNumber = /^\d+[.)]\s+/;
  const spacedDash = /\s+[-–—]\s+/;
  // 앞뒤에 빈칸이 있는 기호는 분명한 구분자라 앞에 한글이 있어도 먼저 쓴다(2026-12-11, "Would you like to + 동사? : 뜻")
  const spacedSymbol = /\s+[:：=→]\s+/;
  const clean = value => value.trim().normalize("NFC").replace(/\s+/g, " ");
  const englishKey = value => value.toLowerCase();
  let sequence = 0;

  // 괄호 짝이 맞으면 괄호와 그 안을 지운 글자, 짝이 안 맞으면 null(js/engine.js의 채점 규칙과 같다)
  const openParens = "(（[［{｛<＜〈「";
  const closeParens = ")）]］}｝>＞〉」";
  function outsideParens(value) {
    let depth = 0;
    for (const char of value) {
      if (openParens.indexOf(char) !== -1) depth += 1;
      else if (closeParens.indexOf(char) !== -1) depth -= 1;
      if (depth < 0) return null;
    }
    if (depth !== 0) return null;
    let result = value;
    let previous;
    do {
      previous = result;
      result = result.replace(/[(（[［{｛<＜〈「][^()（）[\]［］{}｛｝<>＜＞〈〉「」]*[)）\]］}｝>＞〉」]/g, "");
    } while (result !== previous);
    return result;
  }

  function parseWordLines(text) {
    return text.split(/\r?\n/).flatMap((raw, index) => {
      const trimmed = raw.trim().normalize("NFC");
      if (!trimmed) return [];
      const line = trimmed.replace(lineNumber, "");
      let separator = /\t/.exec(line) ?? spacedDash.exec(line) ?? spacedSymbol.exec(line);
      if (!separator) {
        const symbol = /[:：=→]/.exec(line);
        if (symbol && !hangul.test(line.slice(0, symbol.index))) separator = symbol;
      }
      let split = separator ? separator.index : line.search(hangul);
      let separatorLength = separator ? separator[0].length : 0;
      // 영어 끝의 떨어진 하이픈(2026-12-16): "take care of - - 돌보다"처럼 " - "가 이어지면 마지막 것이 구분자이고
      // 앞의 하이픈·줄표는 영어 쪽에 남긴다. 뒤에 뜻 글자가 남을 때만 넘긴다.
      if (separator && /^\s+[-–—]\s+$/.test(separator[0]) && separator.index === line.search(spacedDash)) {
        let leading = /^\s+/.exec(separator[0])[0].length;
        let next = /^[-–—](\s+)/.exec(line.slice(split + separatorLength));
        while (next && line.slice(split + separatorLength + next[0].length).trim()) {
          const trailing = separatorLength - leading - 1;
          split += leading + 1;
          separatorLength = trailing + next[0].length;
          leading = trailing;
          next = /^[-–—](\s+)/.exec(line.slice(split + separatorLength));
        }
      }
      const english = split < 0 ? clean(line) : clean(line.slice(0, split));
      const korean = split < 0 ? "" : clean(line.slice(split + separatorLength));
      return [{ line: index + 1, english, korean, separated: split >= 0 }];
    });
  }

  function formatWordLines(words) {
    return words.map(({ english, korean }, index) => {
      const prefix = lineNumber.test(english) ? `${index + 1}. ` : "";
      // 영어에 떨어진 하이픈·줄표가 있거나(가운데·맨 앞·맨 끝) 뜻이 떨어진 하이픈·줄표로 시작하면(2026-12-16)
      // 탭으로 나눠 두 칸이 서로 넘어가지 않게 한다
      const loneDash = /(?:^|\s)[-–—](?:\s|$)/.test(english) || /^[-–—](?:\s|$)/.test(korean);
      const separator = loneDash ? "\t" : " - ";
      return `${prefix}${english}${separator}${korean}`;
    }).join("\n");
  }

  function validateWordbook(titleInput, text, books, editingId) {
    const title = titleInput.trim().normalize("NFC");
    const errors = [];
    if (!title) errors.push("제목을 입력해 주세요");
    if ([...title].length > titleLimit) errors.push(`제목은 ${titleLimit}자까지 입력할 수 있어요`);
    if (englishKey(title) === englishKey(exampleTitle) ||
        books.some(book => book.id !== editingId && englishKey(book.title) === englishKey(title))) {
      errors.push("같은 제목의 단어장이 있어요");
    }

    const rows = parseWordLines(text);
    const firstEnglish = new Map();
    const meanings = new Map();
    for (const row of rows) {
      row.errors = [];
      row.warnings = [];
      if (!row.separated) row.errors.push("영어와 뜻을 구분할 수 없어요");
      if (!row.english || !row.korean) row.errors.push("영어와 뜻을 모두 입력해 주세요");
      else if (!/[^\s,，、;/]/u.test(row.korean)) row.errors.push("뜻에 글자가 없어요");
      if (hangul.test(row.english)) row.errors.push("영어 칸에 한글이 있어요");
      const spelling = englishKey(row.english);
      if (spelling && firstEnglish.has(spelling)) {
        row.errors.push(`${firstEnglish.get(spelling)}번째 줄과 영어가 같아요`);
      } else if (spelling) {
        firstEnglish.set(spelling, row.line);
      }
      const outside = outsideParens(row.korean);
      // 괄호 안의 쉼표 등은 여러 뜻으로 나누지 않는다(2026-12-09)
      if (/[,，、;/]/u.test(outside === null ? row.korean : outside) && !row.errors.length) {
        row.warnings.push("뜻 중 하나만 맞게 써도 정답이에요");
      }
      if (/[()（）[\]［］{}｛｝<>＜＞〈〉「」]/u.test(row.korean)) {
        row.warnings.push(outside === null
          ? "괄호 짝이 맞지 않아요(괄호까지 그대로 써야 정답이에요)"
          : "괄호 안은 안 써도 정답이에요");
      }
      if (/[^a-zA-Z '.-]/u.test(row.english)) row.warnings.push("영어 칸에 영문자·공백·하이픈·작은따옴표·마침표 외의 문자가 있어요");
      if (row.korean && spelling) {
        if (!meanings.has(row.korean)) meanings.set(row.korean, new Set());
        meanings.get(row.korean).add(spelling);
      }
    }
    for (const row of rows) {
      if (meanings.get(row.korean)?.size > 1) {
        row.warnings.push("같은 뜻의 단어가 있어요(영어 쓰기에서 헷갈릴 수 있어요)");
      }
    }
    const words = rows.filter(row => !row.errors.length).map(({ english, korean }) => ({ english, korean }));
    if (!words.length) errors.push("단어를 한 개 이상 입력해 주세요");
    if (rows.length > wordLimit) errors.push(`단어는 ${wordLimit}개까지 저장할 수 있어요`);
    return {
      title, words, rows, errors,
      errorCount: errors.length + rows.reduce((count, row) => count + row.errors.length, 0),
      warningCount: rows.reduce((count, row) => count + row.warnings.length, 0)
    };
  }

  function isWordbookData(data) {
    if (data?.version !== 1 || !Array.isArray(data.wordbooks)) return false;
    const ids = new Set();
    function hasId(record) {
      if (typeof record?.id !== "string" || !record.id || ids.has(record.id)) return false;
      ids.add(record.id);
      return true;
    }
    return data.wordbooks.every(book => hasId(book) && typeof book.title === "string" &&
      typeof book.createdAt === "string" && typeof book.updatedAt === "string" &&
      (!Object.prototype.hasOwnProperty.call(book, "learnerId") || book.learnerId === null ||
        (typeof book.learnerId === "string" && Boolean(book.learnerId.trim()))) &&
      Array.isArray(book.words) && book.words.length > 0 &&
      book.words.every(word => hasId(word) && typeof word.english === "string" && Boolean(word.english) &&
        typeof word.korean === "string" && Boolean(word.korean)));
  }

  function parseStoredWordbooks(raw) {
    try {
      const data = JSON.parse(raw);
      return isWordbookData(data) ? data.wordbooks : null;
    } catch {
      return null;
    }
  }

  function loadWordbooks(storage) {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      return { status: "unavailable", wordbooks: [] };
    }
    if (raw === null) return { status: "ok", wordbooks: [] };
    const wordbooks = parseStoredWordbooks(raw);
    if (wordbooks) return { status: "ok", wordbooks };
    try {
      storage.setItem(corruptKey, raw);
    } catch {
      return { status: "corrupt", wordbooks: [], backupFailed: true };
    }
    return { status: "corrupt", wordbooks: [] };
  }

  function saveWordbooks(storage, wordbooks) {
    try {
      const raw = storage.getItem(key);
      if (raw !== null && !parseStoredWordbooks(raw) && storage.getItem(corruptKey) !== raw) {
        storage.setItem(corruptKey, raw);
      }
      storage.setItem(key, JSON.stringify({ version: 1, wordbooks }));
      return true;
    } catch {
      return false;
    }
  }

  function updateWordbook(books, { title, words, learnerId }, editingId, now = new Date().toISOString()) {
    const used = new Set(books.flatMap(book => [book.id, ...book.words.map(word => word.id)]));
    function newId(prefix) {
      let id;
      do {
        const token = globalThis.crypto?.randomUUID?.() ??
          `${Date.now().toString(36)}-${(sequence += 1).toString(36)}-${Math.random().toString(36).slice(2)}`;
        id = `${prefix}-${token}`;
      } while (used.has(id));
      used.add(id);
      return id;
    }
    const previous = books.find(book => book.id === editingId);
    const oldIds = new Map(previous?.words.map(word => [englishKey(word.english), word.id]));
    const book = {
      id: previous?.id ?? newId("b"),
      title,
      words: words.map(word => ({ ...word, id: oldIds.get(englishKey(word.english)) ?? newId("w") })),
      createdAt: previous?.createdAt ?? now,
      updatedAt: now
    };
    const owner = learnerId === undefined ? previous?.learnerId : learnerId;
    if (!previous || owner !== undefined) book.learnerId = owner ?? null;
    return previous ? books.map(item => item.id === editingId ? book : item) : [...books, book];
  }

  function effectiveLearnerId(book, learnerIds) {
    return learnerIds.has(book.learnerId) ? book.learnerId : null;
  }

  function visibleWordbooks(books, learnerId, learnerIds, showAll) {
    const visible = showAll ? books : books.filter(book => {
      const owner = effectiveLearnerId(book, learnerIds);
      return owner === null || owner === learnerId;
    });
    return { wordbooks: visible, hiddenCount: books.length - visible.length };
  }

  function releaseLearnerBooks(books, learnerId) {
    let count = 0;
    const wordbooks = books.map(book => {
      if (learnerId === null || book.learnerId !== learnerId) return book;
      count += 1;
      return { ...book, learnerId: null };
    });
    return { wordbooks, count };
  }

  return {
    exampleTitle, titleLimit, wordLimit, parseWordLines, formatWordLines,
    validateWordbook, loadWordbooks, saveWordbooks, updateWordbook,
    effectiveLearnerId, visibleWordbooks, releaseLearnerBooks
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Wordbook;
}
