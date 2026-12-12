(() => {
  const listView = document.querySelector("#list-view");
  const homeView = document.querySelector("#home-view");
  const learnerOptions = document.querySelector("#learner-options");
  const learnerName = document.querySelector("#learner-name");
  const learnerMessage = document.querySelector("#learner-message");
  const editorView = document.querySelector("#editor-view");
  const cards = document.querySelector("#wordbook-cards");
  const showAllBooks = document.querySelector("#show-all-wordbooks");
  const hiddenBooks = document.querySelector("#hidden-wordbooks");
  const homeMessage = document.querySelector("#home-message");
  const editorMessage = document.querySelector("#editor-message");
  const bookForm = document.querySelector("#wordbook-form");
  const bookTitle = document.querySelector("#book-title");
  const bookLearner = document.querySelector("#book-learner");
  const bookText = document.querySelector("#book-text");
  const preview = document.querySelector("#wordbook-preview");
  const saveButton = document.querySelector("#save-wordbook");
  const exampleBook = { id: "example", title: Wordbook.exampleTitle, words };
  const storage = {
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value)
  };
  const storageError = "이 브라우저에서는 단어장을 저장할 수 없어요";
  const learnerStorageError = "이 브라우저에서는 학습자를 저장할 수 없어요";
  let learnerData;
  let books = [];
  let editingBook;
  let confirmedDraft;
  let selectedWords;
  const quizView = document.querySelector("#quiz-view");
  const summaryView = document.querySelector("#summary-view");
  const reviewSummaryView = document.querySelector("#review-summary-view");
  const reviewSummaryTitle = document.querySelector("#review-summary-title");
  const trackCards = document.querySelector("#track-cards");
  const guestRecords = new Map();
  const reviewButton = document.querySelector("#start-review");
  const nextTrackButtons = document.querySelectorAll(".next-track");
  const listeningView = document.querySelector("#listening-view");
  const listeningForm = document.querySelector("#listening-form");
  const listeningRows = document.querySelector("#listening-rows");
  const listeningTemplate = document.querySelector("#listening-row-template");
  const listeningProgress = document.querySelector("#listening-progress");
  const listeningBatchInfo = document.querySelector("#listening-batch-info");
  const gradeListeningButton = document.querySelector("#grade-listening");
  const nextListeningRoundButton = document.querySelector("#next-listening-round");
  const nextListeningBatchButton = document.querySelector("#next-listening-batch");
  const examCheckResultButton = document.querySelector("#exam-check-result");
  const listeningRoundEnd = document.querySelector("#listening-round-end");
  const learningResultButton = document.querySelector("#learning-result");
  const reviewLearningResultButton = document.querySelector("#review-learning-result");
  const completionView = document.querySelector("#completion-view");
  const guardianView = document.querySelector("#guardian-view");
  const flashcardView = document.querySelector("#flashcard-view");
  const shareView = document.querySelector("#share-view");
  const importView = document.querySelector("#import-view");
  const examSetupView = document.querySelector("#exam-setup-view");
  const examPlanView = document.querySelector("#exam-plan-view");
  const examResultView = document.querySelector("#exam-result-view");
  const views = [homeView, guardianView, editorView, listView, quizView, listeningView, summaryView, reviewSummaryView, completionView, flashcardView,
    shareView, importView, examSetupView, examPlanView, examResultView];
  const guardianButton = document.querySelector("#guardian-button");
  const guardianMessage = document.querySelector("#guardian-message");
  const guardianPanels = {
    setup: document.querySelector("#guardian-setup-form"),
    code: document.querySelector("#guardian-code-panel"),
    unlock: document.querySelector("#guardian-unlock-form"),
    recover: document.querySelector("#guardian-recover-form")
  };
  const guardianCode = document.querySelector("#guardian-code");
  const guardianCodeSaved = document.querySelector("#guardian-code-saved");
  const guardianCodeDone = document.querySelector("#guardian-code-done");
  const guardianStorageError = "이 브라우저에서는 보호자 설정을 저장할 수 없어요";
  // 보호자 잠금(아이 방지용). 풀린 상태는 메모리에만 두며 새로고침·학습 시작·잠그기에서 다시 잠긴다.
  let guardianData = null;
  let guardianStatus = "ok";
  let guardianUnlocked = false;
  let guardianReturn = "home";
  const exitConfirmation = document.querySelector("#exit-confirmation");
  const continueButton = document.querySelector("#continue-learning");
  const stages = [
    ["meaning", "뜻 쓰기"], ["meaningReview", "뜻 복습"],
    ["spelling", "영어 쓰기"], ["spellingReview", "영어 복습"],
    ["listening", "듣기 시험"], ["listeningReview", "듣기 복습"]
  ];
  const stageLabels = new Map(stages);
  const resumeNotice = document.querySelector("#resume-notice");
  const restartButton = document.querySelector("#restart-study");
  const repeatButton = document.querySelector("#repeat-study");
  const restartConfirmation = document.querySelector("#restart-confirmation");
  const progressWarning = document.querySelector("#progress-warning");
  let bookContext;
  let runRecord;
  let resumeRecord;
  let progressFailed = false;
  let currentLog = null;
  let currentSaveStopped = false;
  let stageWarning = "";
  const summaryTitle = document.querySelector("#summary-title");
  const reviewTargets = document.querySelector("#review-targets");
  const quizTitle = document.querySelector("#quiz-title");
  const roundNotice = document.querySelector("#round-notice");
  const questionProgress = document.querySelector("#question-progress");
  const questionProgressFill = document.querySelector("#question-progress-fill");
  const listeningBatch = document.querySelector("#listening-batch");
  const listeningBatchFill = document.querySelector("#listening-batch-fill");
  const listeningProgressFill = document.querySelector("#listening-progress-fill");
  let shownQuestion = null;

  // 진행 막대(화면 표시 전용)
  function setBar(fill, done, total) {
    fill.style.width = total > 0 ? `${Math.round(Math.min(done, total) / total * 100)}%` : "0%";
  }

  function setFeedback(text, tone) {
    feedback.textContent = text;
    feedback.className = tone ? `feedback-${tone}` : "";
  }
  const questionWord = document.querySelector("#question-word");
  const form = document.querySelector("#answer-form");
  const input = document.querySelector("#answer");
  const checkButton = document.querySelector("#check-answer");
  const feedback = document.querySelector("#answer-feedback");
  const nextButton = document.querySelector("#next-question");
  const status = document.querySelector("#speech-status");
  const synthesis = window.speechSynthesis;
  const supportsSpeech = Boolean(synthesis && window.SpeechSynthesisUtterance);
  let currentUtterance;
  let quiz;
  let review;
  let listeningQuiz;
  let listeningReview;
  let listeningFields = [];
  let mode = "meaning";
  let composing = false;
  let exitOpener;

  function usesEnglishInput() {
    return mode === "spelling" || mode === "spellingReview";
  }

  function isReview() {
    return mode === "meaningReview" || mode === "spellingReview";
  }

  if (!supportsSpeech) {
    status.textContent = "이 브라우저는 발음 재생을 지원하지 않습니다";
  }

  // ---------- 발음 속도 (F7-1) ----------
  // 속도 값은 여기 한 곳에서만 바꾼다.
  const SPEECH_RATES = { normal: 1.0, slow: 0.7 };
  const speechKey = "wordstep.speech.v1";
  const speedToggles = document.querySelectorAll(".speed-toggle");

  // 저장소를 못 쓰거나 값이 이상하면 기본값 "보통"
  function loadSpeechSpeed() {
    try {
      const data = JSON.parse(window.localStorage.getItem(speechKey));
      return data && data.version === 1 && data.speed === "slow" ? "slow" : "normal";
    } catch {
      return "normal";
    }
  }

  function saveSpeechSpeed(speed) {
    try {
      window.localStorage.setItem(speechKey, JSON.stringify({ version: 1, speed }));
    } catch {
      // 저장소를 못 쓰면 이번 실행 동안만 기억한다
    }
  }

  let speechSpeed = loadSpeechSpeed();

  function renderSpeedToggles() {
    const slow = speechSpeed === "slow";
    for (const toggle of speedToggles) {
      toggle.hidden = !supportsSpeech;
      toggle.setAttribute("aria-pressed", String(slow));
      toggle.querySelector(".speed-state").textContent = slow ? "켜짐" : "꺼짐";
    }
  }

  for (const toggle of speedToggles) {
    toggle.addEventListener("click", () => {
      speechSpeed = speechSpeed === "slow" ? "normal" : "slow";
      saveSpeechSpeed(speechSpeed);
      renderSpeedToggles();
    });
  }
  renderSpeedToggles();

  function speakWord(english, onError) {
    const utterance = new SpeechSynthesisUtterance(english);
    utterance.lang = "en-US";
    utterance.rate = SPEECH_RATES[speechSpeed];
    currentUtterance = utterance;
    status.textContent = "";

    utterance.addEventListener("end", () => {
      if (currentUtterance === utterance) {
        currentUtterance = null;
      }
    });
    utterance.addEventListener("error", event => {
      if (currentUtterance === utterance) {
        currentUtterance = null;
        status.textContent = "발음을 재생할 수 없습니다. 다시 눌러 주세요.";
        if (onError) onError();
      } else if (onError && event && event.error !== "interrupted" && event.error !== "canceled") {
        onError();
      }
    });

    synthesis.cancel();
    synthesis.speak(utterance);
  }

  function createWordButton(english) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "word-button";
    button.setAttribute("aria-label", `발음 듣기: ${english}`);
    button.disabled = !supportsSpeech;
    button.addEventListener("click", () => speakWord(english));

    const word = document.createElement("span");
    word.lang = "en-US";
    word.textContent = english;
    button.append(word);
    return button;
  }

  const list = document.querySelector("#word-list");

  function closeExitConfirmation() {
    exitConfirmation.hidden = true;
    exitOpener?.setAttribute("aria-expanded", "false");
    exitOpener = null;
  }

  function showView(view) {
    closeExitConfirmation();
    if (view !== listView && !listView.hidden) {
      list.replaceChildren();
    }
    for (const section of views) {
      section.hidden = section !== view;
    }
    guardianButton.hidden = ![homeView, editorView, listView].includes(view);
    updateProgressWarning(view);
  }

  function renderWordList() {
    list.replaceChildren(...selectedWords.map(({ id, english, korean }, index) => {
      const row = document.createElement("li");
      row.className = "word-row";
      row.dataset.wordId = id;

      const number = document.createElement("span");
      number.className = "word-number";
      number.textContent = index + 1;
      number.setAttribute("aria-hidden", "true");

      const meaning = document.createElement("span");
      meaning.className = "word-meaning";
      meaning.textContent = korean;

      row.append(number, createWordButton(english), meaning);
      return row;
    }));
  }

  function chooseBook(book) {
    selectedWords = book.words;
    bookContext = { learnerId: learnerData.currentId, wordbookId: book.id, fingerprint: Progress.fingerprint(book.words) };
    progressFailed = false;
    runRecord = null;
    quiz = review = listeningQuiz = listeningReview = null;
    mode = "meaning";
    document.querySelector("#list-title").textContent = book.title;
    document.querySelector("#list-learner").textContent = `학습자: ${currentLearnerName()}`;
    document.querySelector("#word-count").textContent = `단어 ${selectedWords.length}개`;
    renderWordList();
    renderProgress();
    showView(listView);
    focusListAction();
  }

  // variant: 없음=주 버튼, "btn-secondary"=보조 버튼, "btn-text"=글자 버튼(디자인 전용)
  function action(label, handler, variant) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = variant ? `action-button ${variant}` : "action-button";
    button.textContent = label;
    button.addEventListener("click", handler);
    return button;
  }

  function currentLearnerName() {
    const learner = learnerData.learners.find(item => item.id === learnerData.currentId);
    return learner ? learner.name : "손님";
  }

  function updateBand() {
    document.querySelector("#band-learner").textContent = currentLearnerName();
  }

  // 저장된 completedStages를 읽기만 해서 6단계 점을 그린다(두 개씩 세 갈래 묶음, 정해진 "다음"은 없다).
  function renderStageTrack(completedStages, target = document.querySelector("#stage-track"), todoText = "") {
    const done = new Set(completedStages);
    target.replaceChildren(...stages.map(([stage, label], index) => {
      const item = document.createElement("li");
      item.className = done.has(stage) ? "stage-done" : "stage-todo";
      const dot = document.createElement("span");
      dot.className = "stage-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.textContent = done.has(stage) ? "✓" : String(index + 1);
      const name = document.createElement("span");
      name.className = "stage-label";
      name.textContent = label;
      const state = document.createElement("span");
      state.className = "visually-hidden";
      state.textContent = done.has(stage) ? " 완료" : todoText;
      item.append(dot, name, state);
      return item;
    }));
  }

  function commitLearners(nextData) {
    if (!Learners.saveLearners(storage, nextData)) {
      learnerMessage.textContent = learnerStorageError;
      return false;
    }
    learnerData = nextData;
    learnerMessage.textContent = "";
    updateBand();
    renderBookCards();
    return true;
  }

  function renderLearners() {
    learnerOptions.replaceChildren(...[null, ...learnerData.learners].map(learner => {
      const id = learner?.id ?? null;
      const container = document.createElement("div");
      const row = document.createElement("div");
      row.className = "learner-row";
      const label = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "current-learner";
      radio.value = id ?? "";
      radio.checked = id === learnerData.currentId;
      radio.addEventListener("change", () => {
        if (!commitLearners(Learners.selectLearner(learnerData, id))) {
          for (const option of learnerOptions.querySelectorAll("input")) {
            option.checked = option.value === (learnerData.currentId ?? "");
          }
        }
      });
      label.append(radio, ` ${learner?.name ?? "손님(기록 저장 안 함)"}`);
      row.append(label);
      container.append(row);

      if (learner && !managementLocked()) {
        const confirmation = document.createElement("div");
        confirmation.hidden = true;
        const releaseNotice = document.createElement("p");
        function updateReleaseNotice() {
          const count = books.filter(book => book.learnerId === id).length;
          releaseNotice.hidden = count === 0;
          releaseNotice.textContent = `이 학습자의 단어장 ${count}개는 '모두'로 바뀌어요`;
        }
        const reveal = action("삭제", () => {
          if (managementLocked()) return;
          updateReleaseNotice();
          confirmation.hidden = false;
          confirm.focus();
        }, "btn-text");
        reveal.setAttribute("aria-label", `${learner.name} 삭제`);
        const confirm = action("삭제", () => {
          if (managementLocked()) return;
          const released = Wordbook.releaseLearnerBooks(books, id);
          if (released.count) {
            if (!Wordbook.saveWordbooks(storage, released.wordbooks)) {
              learnerMessage.textContent = storageError;
              return;
            }
            books = released.wordbooks;
            updateReleaseNotice();
            renderBookCards();
          }
          if (commitLearners(Learners.removeLearner(learnerData, id))) {
            changeStoredProgress(data => Progress.removeLearnerRecords(data, id));
            removeLearnerExams(id);
            renderLearners();
            learnerOptions.querySelector(":checked").focus();
          }
        }, "btn-secondary");
        confirmation.append(textElement("p", "삭제할까요?"), releaseNotice, confirm, action("취소", () => {
          confirmation.hidden = true;
          reveal.focus();
        }, "btn-text"));
        row.append(reveal);
        container.append(confirmation);
      }
      return container;
    }));
  }

  document.querySelector("#learner-form").addEventListener("submit", event => {
    event.preventDefault();
    if (managementLocked()) return;
    const result = Learners.addLearner(learnerData, learnerName.value);
    if (result.error) {
      learnerMessage.textContent = result.error;
      learnerName.focus();
      return;
    }
    if (commitLearners(result.data)) {
      learnerName.value = "";
      renderLearners();
      learnerOptions.querySelector(":checked").focus();
    }
  });

  // 현재 학습자가 이 단어장에서 끝낸 단계 수(저장된 기록을 읽기만 함). 손님이면 null.
  function completedStageCount(progressData, book) {
    if (learnerData.currentId === null) return null;
    const { status, record } = Progress.getRecord(progressData, learnerData.currentId, book.id, Progress.fingerprint(book.words));
    return status === "ok" ? record.completedStages.length : 0;
  }

  function renderCardProgress(completed) {
    const progress = document.createElement("div");
    progress.className = "card-progress";
    const text = document.createElement("p");
    if (completed === null) {
      text.textContent = "손님은 진행 기록이 남지 않아요";
      progress.append(text);
      return progress;
    }
    const total = stages.length;
    text.textContent = completed >= total ? "전체 완료 ✓"
      : completed === 0 ? `시작 전 · 0/${total}단계` : `끝낸 단계 ${completed}/${total}`;
    const bar = document.createElement("span");
    bar.className = "card-progress-bar";
    bar.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.style.width =`${Math.round(Math.min(completed, total) / total * 100)}%`;
    bar.append(fill);
    progress.append(text, bar);
    return progress;
  }

  function renderBookCard(book, owner, completed) {
    const card = document.createElement("article");
    card.className = "wordbook-card";
    const title = document.createElement("h2");
    title.textContent = book.title;
    const count = document.createElement("p");
    count.className = "card-count";
    count.textContent = `단어 ${book.words.length}개${book === exampleBook ? " · 예시" : ""}`;
    const buttons = document.createElement("div");
    buttons.className = "summary-actions";
    buttons.append(action("학습하기", () => chooseBook(book)));
    card.append(title, count, renderCardProgress(completed), buttons);
    if (book !== exampleBook) {
      buttons.before(textElement("p", `사용: ${owner ?? "모두"}`));
    }
    if (book !== exampleBook && !managementLocked()) {
      const confirmation = document.createElement("div");
      confirmation.hidden = true;
      const question = document.createElement("p");
      question.textContent = "삭제할까요?";
      const deleteButton = action("삭제", () => {
        if (managementLocked()) return;
        confirmation.hidden = false;
        confirmButton.focus();
      }, "btn-text");
      const confirmButton = action("삭제", () => {
        if (managementLocked()) return;
        if (Wordbook.saveWordbooks(storage, books.filter(item => item.id !== book.id))) {
          changeStoredProgress(data => Progress.removeWordbookRecords(data, book.id));
          showHome();
        } else {
          homeMessage.textContent = storageError;
        }
      }, "btn-secondary");
      confirmation.append(question, confirmButton, action("취소", () => {
        confirmation.hidden = true;
        deleteButton.focus();
      }, "btn-text"));
      buttons.append(action("수정", () => openEditor(book), "btn-secondary"), deleteButton);
      card.append(confirmation);
    }
    return card;
  }

  function renderBookCards() {
    const names = new Map(learnerData.learners.map(({ id, name }) => [id, name]));
    const learnerIds = new Set(names.keys());
    const { wordbooks, hiddenCount } = Wordbook.visibleWordbooks(
      books, learnerData.currentId, learnerIds, showAllBooks.checked && !managementLocked()
    );
    hiddenBooks.hidden = hiddenCount === 0;
    hiddenBooks.textContent = hiddenCount ? `다른 학습자의 단어장 ${hiddenCount}개는 숨겨져 있어요` : "";
    const progressData = Progress.loadProgress(storage).data;
    cards.replaceChildren(renderBookCard(exampleBook, undefined, completedStageCount(progressData, exampleBook)),
      ...wordbooks.map(book => renderBookCard(book, names.get(Wordbook.effectiveLearnerId(book, learnerIds)),
        completedStageCount(progressData, book))));
    renderExamHome();
  }

  showAllBooks.checked = false;
  showAllBooks.addEventListener("change", () => {
    if (managementLocked()) showAllBooks.checked = false;
    renderBookCards();
  });

  // ---------- 보호자 잠금 (F5-2) ----------
  function managementLocked() {
    return Guardian.isConfigured(guardianData) && !guardianUnlocked;
  }

  function loadGuardianState() {
    const loaded = Guardian.loadGuardian(storage);
    guardianData = loaded.data;
    guardianStatus = loaded.status;
  }

  function saveGuardianData(data) {
    if (data === guardianData) return true;
    guardianData = data;
    return Guardian.saveGuardian(storage, data);
  }

  // 잠금 상태에 맞춰 관리 기능을 보이거나 숨긴다(동작 차단은 각 처리 함수 첫 줄에서 따로 한다)
  function updateGuardianUI() {
    const configured = Guardian.isConfigured(guardianData);
    const locked = managementLocked();
    guardianButton.textContent = configured && !locked ? "🔓 보호자 · 잠그기" : "🔒 보호자";
    document.querySelector("#new-wordbook").hidden = locked;
    document.querySelector("#learner-form").hidden = locked;
    document.querySelector("#show-all-row").hidden = locked;
    if (locked) showAllBooks.checked = false;
    const notice = document.querySelector("#guardian-notice");
    notice.hidden = configured;
    document.querySelector("#guardian-notice-text").textContent = guardianStatus === "unavailable"
      ? guardianStorageError
      : guardianStatus === "corrupt"
        ? "저장된 보호자 설정을 읽을 수 없어요. 보호자 비밀번호를 다시 설정해 주세요"
        : "보호자 비밀번호를 설정해 주세요";
    document.querySelector("#guardian-setup-start").hidden = guardianStatus === "unavailable";
  }

  function lockGuardian() {
    guardianUnlocked = false;
    updateGuardianUI();
    if (!editorView.hidden) {
      showHome();
    } else if (!homeView.hidden) {
      renderLearners();
      renderBookCards();
    } else if (!listView.hidden && bookContext) {
      renderProgress(false);
    }
  }

  function clearGuardianInputs() {
    for (const field of guardianView.querySelectorAll("input")) {
      if (field.type === "checkbox") field.checked = false;
      else field.value = "";
    }
  }

  function remainingLockSeconds() {
    const until = guardianData && guardianData.lockedUntil;
    return typeof until === "number" && until > Date.now() ? Math.ceil((until - Date.now()) / 1000) : 0;
  }

  function showGuardianPanel(name, message = "") {
    clearGuardianInputs();
    guardianCode.textContent = "";
    guardianCodeDone.disabled = true;
    for (const [key, panel] of Object.entries(guardianPanels)) panel.hidden = key !== name;
    const seconds = name === "unlock" || name === "recover" ? remainingLockSeconds() : 0;
    guardianMessage.textContent = message || (seconds ? `잠시 후 다시 해 주세요 (${seconds}초)` : "");
    const first = guardianPanels[name].querySelector("input");
    (first || document.querySelector("#guardian-title")).focus();
  }

  function openGuardian(name) {
    guardianReturn = !listView.hidden && bookContext ? "list" : "home";
    showView(guardianView);
    showGuardianPanel(name);
  }

  function finishGuardian() {
    clearGuardianInputs();
    guardianCode.textContent = "";
    guardianMessage.textContent = "";
    updateGuardianUI();
    if (guardianReturn === "list" && bookContext) {
      renderWordList();
      renderProgress(false);
      showView(listView);
      focusListAction();
    } else {
      showHome();
    }
  }

  function failureMessage(result, label) {
    if (result.error) return result.error;
    if (result.locked) return `잠시 후 다시 해 주세요 (${result.remainingSeconds}초)`;
    return `${label} 맞지 않아요 (남은 기회 ${result.remainingAttempts}번)`;
  }

  function showRecoveryCode(code) {
    showGuardianPanel("code");
    guardianCode.textContent = code;
    document.querySelector("#guardian-title").focus();
  }

  guardianButton.addEventListener("click", () => {
    if (Guardian.isConfigured(guardianData) && guardianUnlocked) {
      lockGuardian();
      guardianButton.focus();
      return;
    }
    openGuardian(Guardian.isConfigured(guardianData) ? "unlock" : "setup");
  });
  document.querySelector("#guardian-setup-start").addEventListener("click", () => {
    if (!Guardian.isConfigured(guardianData)) openGuardian("setup");
  });
  for (const button of guardianView.querySelectorAll(".guardian-cancel")) {
    button.addEventListener("click", finishGuardian);
  }
  document.querySelector("#guardian-forgot").addEventListener("click", () => showGuardianPanel("recover"));

  guardianPanels.setup.addEventListener("submit", event => {
    event.preventDefault();
    if (Guardian.isConfigured(guardianData)) return;
    const pin = document.querySelector("#guardian-new-pin").value;
    const again = document.querySelector("#guardian-new-pin-again").value;
    clearGuardianInputs();
    const checked = Guardian.validatePin(pin);
    if (!checked.ok) return showGuardianPanel("setup", checked.error);
    if (pin.trim() !== again.trim()) return showGuardianPanel("setup", "두 번 입력한 번호가 달라요");
    const result = Guardian.setup(guardianData, pin, Date.now());
    if (!Guardian.saveGuardian(storage, result.data)) return showGuardianPanel("setup", guardianStorageError);
    guardianData = result.data;
    guardianStatus = "ok";
    guardianUnlocked = true;
    showRecoveryCode(result.recoveryCode);
  });

  guardianPanels.unlock.addEventListener("submit", event => {
    event.preventDefault();
    const pin = document.querySelector("#guardian-pin").value;
    clearGuardianInputs();
    const result = Guardian.verify(guardianData, pin, Date.now());
    const saved = saveGuardianData(result.data);
    if (result.ok) {
      guardianUnlocked = true;
      finishGuardian();
      if (!saved) homeMessage.textContent = guardianStorageError;
      return;
    }
    showGuardianPanel("unlock", failureMessage(result, "번호가") + (saved ? "" : ` · ${guardianStorageError}`));
  });

  guardianPanels.recover.addEventListener("submit", event => {
    event.preventDefault();
    const code = document.querySelector("#guardian-recovery-code").value;
    const pin = document.querySelector("#guardian-recover-pin").value;
    const again = document.querySelector("#guardian-recover-pin-again").value;
    clearGuardianInputs();
    if (remainingLockSeconds()) return showGuardianPanel("recover");
    const checked = Guardian.validatePin(pin);
    if (!checked.ok) return showGuardianPanel("recover", checked.error);
    if (pin.trim() !== again.trim()) return showGuardianPanel("recover", "두 번 입력한 번호가 달라요");
    const result = Guardian.recover(guardianData, code, pin, Date.now());
    if (!result.ok) {
      const saved = saveGuardianData(result.data);
      return showGuardianPanel("recover", failureMessage(result, "복구 코드가") + (saved ? "" : ` · ${guardianStorageError}`));
    }
    if (!Guardian.saveGuardian(storage, result.data)) return showGuardianPanel("recover", guardianStorageError);
    guardianData = result.data;
    guardianUnlocked = true;
    showRecoveryCode(result.recoveryCode);
  });

  guardianCodeSaved.addEventListener("change", () => {
    guardianCodeDone.disabled = !guardianCodeSaved.checked;
  });
  guardianCodeDone.addEventListener("click", () => {
    if (!guardianCodeSaved.checked) return;
    finishGuardian();
  });

  function showHome() {
    bookContext = runRecord = resumeRecord = null;
    progressFailed = false;
    loadGuardianState();
    updateGuardianUI();
    const learnerLoad = Learners.loadLearners(storage);
    learnerData = learnerLoad.data;
    learnerMessage.textContent = learnerLoad.status === "corrupt"
      ? `저장된 학습자 정보를 읽을 수 없어 빈 상태로 시작했어요${learnerLoad.backupFailed ? ` · ${learnerStorageError}` : ""}`
      : learnerLoad.status === "unavailable" ? learnerStorageError : "";
    updateBand();
    renderLearners();
    const loaded = Wordbook.loadWordbooks(storage);
    books = loaded.wordbooks;
    homeMessage.textContent = loaded.status === "corrupt"
      ? `저장된 단어장을 읽을 수 없어 빈 상태로 시작했어요${loaded.backupFailed ? ` · ${storageError}` : ""}`
      : loaded.status === "unavailable" ? storageError : "";
    renderBookCards();
    showView(homeView);
    document.querySelector("#home-title").focus();
  }

  function openEditor(book) {
    if (managementLocked()) return;
    editingBook = book;
    document.querySelector("#editor-title").textContent = book ? "단어장 수정" : "새 단어장 만들기";
    bookTitle.value = book?.title ?? "";
    bookText.value = book ? Wordbook.formatWordLines(book.words) : "";
    bookLearner.replaceChildren(new Option("모두", ""), ...learnerData.learners.map(({ id, name }) => new Option(name, id)));
    const learnerIds = new Set(learnerData.learners.map(({ id }) => id));
    bookLearner.value = (book ? Wordbook.effectiveLearnerId(book, learnerIds) : learnerData.currentId) ?? "";
    confirmedDraft = null;
    saveButton.disabled = true;
    linkDraft = null;
    makeLinkButton.disabled = true;
    editorMessage.textContent = "";
    preview.hidden = true;
    showView(editorView);
    bookTitle.focus();
  }

  function textElement(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
  }

  bookForm.addEventListener("submit", event => {
    event.preventDefault();
    if (managementLocked()) return;
    const result = Wordbook.validateWordbook(bookTitle.value, bookText.value, books, editingBook?.id);
    confirmedDraft = result;
    saveButton.disabled = result.errorCount > 0;
    // 링크는 이 기기의 단어장과 제목이 겹쳐도 만들 수 있다(받는 쪽에서 이름을 바꿔 준다)
    linkDraft = Wordbook.validateWordbook(bookTitle.value, bookText.value, [], null);
    makeLinkButton.disabled = linkDraft.errorCount > 0;
    editorMessage.textContent = "";
    document.querySelector("#preview-summary").textContent =
      `단어 ${result.words.length}개, 오류 ${result.errorCount}개, 주의 ${result.warningCount}개`;
    document.querySelector("#preview-errors").replaceChildren(...result.errors.map(error => textElement("li", `오류: ${error}`)));
    document.querySelector("#preview-rows").replaceChildren(...result.rows.map(row => {
      const element = document.createElement("tr");
      const notes = [
        ...row.errors.map(error => `오류: ${error}`),
        ...row.warnings.map(warning => `주의: ${warning}`)
      ];
      element.append(...[row.line, row.english, row.korean, notes.join(" / ") || "정상"].map(value => textElement("td", value)));
      return element;
    }));
    preview.hidden = false;
  });

  bookForm.addEventListener("input", event => {
    if (event.target === bookLearner) return;
    confirmedDraft = null;
    saveButton.disabled = true;
    linkDraft = null;
    makeLinkButton.disabled = true;
  });
  saveButton.addEventListener("click", () => {
    if (managementLocked() || !confirmedDraft || confirmedDraft.errorCount) return;
    const draft = { ...confirmedDraft, learnerId: bookLearner.value || null };
    if (Wordbook.saveWordbooks(storage, Wordbook.updateWordbook(books, draft, editingBook?.id))) {
      showHome();
    } else {
      editorMessage.textContent = storageError;
    }
  });
  document.querySelector("#new-wordbook").addEventListener("click", () => openEditor());
  document.querySelector("#cancel-editor").addEventListener("click", showHome);
  document.querySelector("#choose-wordbook").addEventListener("click", showHome);

  function changeStoredProgress(change, loaded = Progress.loadProgress(storage)) {
    if (loaded.status === "unavailable") return false;
    const updated = change(loaded.data);
    if (Object.keys(updated.records).length === Object.keys(loaded.data.records).length &&
        Object.entries(updated.records).every(([key, record]) => loaded.data.records[key] === record)) {
      return true;
    }
    return Progress.saveProgress(storage, updated);
  }

  function updateProgressWarning(view = views.find(section => !section.hidden)) {
    const message = stageWarning || (progressFailed ? "이 브라우저에서는 진행을 저장할 수 없어요" : "");
    if (progressWarning.textContent !== message) progressWarning.textContent = message;
    progressWarning.hidden = !message || ![listView, quizView, listeningView, summaryView, reviewSummaryView].includes(view);
  }

  function warnProgress() {
    progressFailed = true;
    updateProgressWarning();
  }

  function savesProgress() {
    // 시험 대비는 진행 기록이 아니라 시험 대비 기록에 남긴다(점검은 중간 저장 없음)
    if (examRun) return examRun.learnerId !== null && !examRun.check && !examRun.review;
    return runRecord.learnerId !== null;
  }

  function saveRunRecord() {
    if (!changeStoredProgress(data => Progress.putRecord(data, runRecord))) warnProgress();
  }

  function persistCurrent() {
    if (!currentLog || currentSaveStopped) return;
    if (Progress.isLogTooLong(currentLog) || Progress.isLogTooLarge(currentLog)) {
      currentSaveStopped = true;
      stageWarning = "이 단계는 기록이 길어져 이후 진행은 저장되지 않아요";
      updateProgressWarning();
      return;
    }
    if (examRun) {
      saveExamCurrent(currentLog);
      return;
    }
    runRecord = Progress.withCurrent(runRecord, mode, currentLog);
    saveRunRecord();
  }

  // ---------- 공부 순서 고르기: 세 갈래 (2026-12-09) ----------
  // 갈래 계산은 js/progress.js(trackInfo, activateStage). 여기서는 화면만 그린다.
  const trackText = {
    meaning: { icon: "📝", name: "뜻 쓰기", main: "뜻 쓰기", review: "뜻 복습" },
    spelling: { icon: "✏️", name: "영어 쓰기", main: "영어 쓰기", review: "영어 복습" },
    listening: { icon: "🎧", name: "듣기", main: "듣기 시험", review: "듣기 복습" }
  };

  function isReviewStage(stage) {
    return stage === "meaningReview" || stage === "spellingReview" || stage === "listeningReview";
  }

  function nextTrackLabel(item) {
    const text = trackText[item.track];
    if (item.started) return `${isReviewStage(item.next) ? text.review : text.main} 이어서 하기`;
    return isReviewStage(item.next) ? `${text.review} 하기` : `${text.main} 시작`;
  }

  function renderTrackCards(info) {
    trackCards.replaceChildren(...info.tracks.map(item => {
      const text = trackText[item.track];
      const card = document.createElement("li");
      card.className = item.done ? "track-card track-done" : "track-card";
      const title = document.createElement("p");
      title.className = "track-title";
      title.textContent = `${text.icon} ${text.name}`;
      if (info.fresh && item.track === "meaning") {
        const badge = document.createElement("span");
        badge.className = "track-badge";
        badge.textContent = "추천";
        title.append(" ", badge);
      }
      const pair = document.createElement("p");
      pair.className = "track-pair";
      pair.textContent = `${text.main} → ${text.review}`;
      card.append(title, pair);
      if (item.done) {
        const state = document.createElement("p");
        state.className = "track-state";
        state.textContent = "✓ 끝냈어요";
        card.append(state);
        return card;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action-button track-button";
      button.dataset.track = item.track;
      button.textContent = item.started ? "이어서 하기" : isReviewStage(item.next) ? "복습 하기" : "시작";
      button.setAttribute("aria-label", `${text.name}: ${nextTrackLabel(item)}`);
      card.append(button);
      if (item.started) {
        const where = document.createElement("p");
        where.className = "track-where";
        const label = stageLabels.get(item.next);
        where.textContent = `'${label}'${Restore.objectParticle(label)} 하던 곳부터`;
        card.append(where);
      }
      return card;
    }));
  }

  function renderProgress(cleanInvalid = true) {
    const { learnerId, wordbookId, fingerprint } = bookContext;
    restartButton.hidden = repeatButton.hidden = restartConfirmation.hidden = true;
    resumeNotice.hidden = true;
    resumeNotice.textContent = "";
    resumeRecord = null;
    document.querySelector("#guest-progress").hidden = learnerId !== null;
    if (learnerId === null) {
      // 손님은 저장하지 않고 이번 실행 동안만 메모리에 갈래 상태를 기억한다
      const memory = guestRecords.get(wordbookId);
      resumeRecord = memory && memory.fingerprint === fingerprint ? memory : null;
    } else {
      const loaded = Progress.loadProgress(storage);
      if (loaded.status === "unavailable" || loaded.backupFailed) warnProgress();
      if (loaded.status === "corrupt") {
        resumeNotice.textContent = "저장된 진행 기록을 읽을 수 없어 비어 있는 상태로 시작했어요";
      }
      const { status: match, record } = Progress.getRecord(loaded.data, learnerId, wordbookId, fingerprint);
      if (match !== "none") {
        const missingStates = Progress.trackInfo(record).tracks.some(item => item.missingStates);
        if (match === "stale" || missingStates) {
          resumeNotice.textContent = match === "stale"
            ? "단어장이 바뀌어 이전 진행 기록을 쓸 수 없어요"
            : "이전 기록이 완전하지 않아 처음부터 시작해요";
          if (cleanInvalid && !changeStoredProgress(data => Progress.removeRecord(data, learnerId, wordbookId), loaded)) {
            warnProgress();
          }
        } else {
          resumeRecord = Progress.cleanPaused(record);
        }
      }
    }
    const info = Progress.trackInfo(resumeRecord);
    renderTrackCards(info);
    repeatButton.hidden = !info.complete;
    restartButton.hidden = learnerId === null || info.fresh || info.complete || managementLocked();
    if (info.complete) resumeNotice.textContent = "전체 학습을 마쳤어요";
    renderStageTrack(resumeRecord ? resumeRecord.completedStages : []);
    resumeNotice.hidden = !resumeNotice.textContent;
    updateExamEntry();
  }

  function focusListAction() {
    const target = trackCards.querySelector("button") || (repeatButton.hidden ? null : repeatButton);
    (target || document.querySelector("#choose-wordbook")).focus();
  }

  function beginRun(stage, existingRecord = null) {
    const { learnerId, wordbookId, fingerprint } = bookContext;
    // 학습을 시작하면 보호자 잠금을 다시 건다
    guardianUnlocked = false;
    updateGuardianUI();
    runRecord = existingRecord ?? Progress.newRecord(learnerId, wordbookId, fingerprint);
    startStage(stage, Boolean(existingRecord));
  }

  // 단어 목록에서 갈래를 고른다. 하던 다른 갈래의 기록은 paused로 보관되고, 이 갈래에 보관된 기록은 이어진다
  function startTrack(track) {
    const { learnerId, wordbookId, fingerprint } = bookContext;
    const item = Progress.trackInfo(resumeRecord).tracks.find(entry => entry.track === track);
    if (!item || !item.next) return;
    const base = resumeRecord || Progress.newRecord(learnerId, wordbookId, fingerprint);
    beginRun(item.next, Progress.activateStage(base, item.next));
  }

  // 결과 화면에서 남은 갈래로 바로 넘어간다
  function continueWithTrack(track) {
    const item = Progress.trackInfo(runRecord).tracks.find(entry => entry.track === track);
    if (!item || !item.next) return;
    runRecord = Progress.activateStage(runRecord, item.next);
    startStage(item.next, true);
  }

  // 갈래를 끝냈을 때 남은 갈래 버튼을 보여 준다. 세 갈래를 다 끝냈으면 true
  function showNextTrackButtons(visible) {
    const info = Progress.trackInfo(runRecord);
    for (const button of nextTrackButtons) {
      const item = info.tracks.find(entry => entry.track === button.dataset.track);
      button.hidden = !visible || item.done;
      button.textContent = nextTrackLabel(item);
    }
    return info.complete;
  }

  trackCards.addEventListener("click", event => {
    const button = event.target.closest("button[data-track]");
    if (button) startTrack(button.dataset.track);
  });
  for (const button of nextTrackButtons) {
    button.addEventListener("click", () => continueWithTrack(button.dataset.track));
  }

  // 기록을 지우고 단어 목록에서 다시 고르게 한다(처음 단어장처럼 "추천" 표시)
  function restartStudy() {
    const { learnerId, wordbookId } = bookContext;
    if (learnerId === null) {
      guestRecords.delete(wordbookId);
    } else if (!changeStoredProgress(data => Progress.removeRecord(data, learnerId, wordbookId))) {
      warnProgress();
    }
    renderProgress();
    focusListAction();
  }

  restartButton.addEventListener("click", () => {
    if (managementLocked()) return;
    restartConfirmation.hidden = false;
    document.querySelector("#confirm-restart").focus();
  });
  document.querySelector("#cancel-restart").addEventListener("click", () => {
    restartConfirmation.hidden = true;
    restartButton.focus();
  });
  document.querySelector("#confirm-restart").addEventListener("click", () => {
    if (managementLocked()) return;
    restartStudy();
  });
  repeatButton.addEventListener("click", restartStudy);

  function completeLearningStage(mainStates, skippedReview) {
    runRecord = Progress.completeStage(runRecord, mode, mainStates);
    if (skippedReview) runRecord = Progress.completeStage(runRecord, skippedReview);
    currentLog = null;
    stageWarning = "";
    if (savesProgress()) saveRunRecord();
    else guestRecords.set(runRecord.wordbookId, runRecord);
  }

  function showQuestion(question) {
    const spelling = usesEnglishInput();
    if (spelling) {
      quizTitle.textContent = question.round ? `영어 복습 · ${question.round}라운드` : "영어 쓰기";
      const prompt = document.createElement("p");
      prompt.className = "spelling-prompt";
      prompt.textContent = question.prompt;
      questionWord.replaceChildren(prompt);
    } else {
      quizTitle.textContent = question.round ? `뜻 복습 · ${question.round}라운드` : "뜻 쓰기";
      questionWord.replaceChildren(createWordButton(question.english));
    }
    status.hidden = spelling;
    input.lang = spelling ? "en" : "ko";
    document.querySelector("#answer-label").textContent = spelling ? "영어 단어" : "한글 뜻";
    roundNotice.hidden = !(question.round > 1 && question.number === 1);
    roundNotice.textContent = roundNotice.hidden
      ? ""
      : `${question.round}라운드: 아직 못 맞힌 단어 ${question.total}개`;
    questionProgress.textContent = `${question.number} / ${question.total}`;
    shownQuestion = question;
    setBar(questionProgressFill, question.number - 1, question.total);
    composing = false;
    form.reset();
    input.readOnly = false;
    checkButton.disabled = false;
    setFeedback("");
    nextButton.hidden = true;
    nextButton.textContent = question.number === question.total ? "결과 보기" : "다음 문제";
    if (question.round && question.number === question.total) {
      nextButton.textContent = "계속";
    }
    input.focus();
  }

  reviewButton.addEventListener("click", () => startStage(`${mode}Review`));

  function startStage(stage, resuming = false) {
    mode = stage;
    currentLog = null;
    currentSaveStopped = false;
    stageWarning = "";
    const states = runRecord.stageStates;
    const factory = {
      meaning: () => createMeaningQuiz(selectedWords),
      meaningReview: () => createMeaningReview(selectedWords, states.meaning),
      spelling: () => createSpellingQuiz(selectedWords),
      spellingReview: () => createSpellingReview(selectedWords, states.spelling),
      listening: () => createListeningBatches(selectedWords),
      listeningReview: () => createListeningReview(selectedWords, states.listening)
    }[stage];
    if (stage === "listening" || stage === "listeningReview") {
      startListeningStage(stage, factory, resuming);
      return;
    }
    if (savesProgress()) {
      const methods = Progress.recordedMethods[stage];
      const storedLog = resuming ? Progress.currentLog(runRecord, stage) : null;
      if (storedLog) {
        const restored = Progress.replay(factory, storedLog, methods);
        if (restored.ok) {
          quiz = restored.engine;
          if (isReview()) review = quiz;
          currentLog = restored.log;
          showView(quizView);
          advanceQuestion(true);
          return;
        }
        runRecord = { ...runRecord, current: null };
        stageWarning = "중간 진행을 복원할 수 없어 이 단계를 처음부터 시작해요";
        saveRunRecord();
      }
      currentLog = [];
      quiz = Progress.record(factory(), methods, currentLog);
    } else {
      quiz = factory();
    }
    if (isReview()) review = quiz;
    showView(quizView);
    showQuestion(quiz.currentQuestion());
  }


  function useListeningEngine(engine) {
    listeningQuiz = engine;
    listeningReview = mode === "listeningReview" ? engine : null;
  }

  function startListeningStage(stage, factory, resuming) {
    if (savesProgress()) {
      const methods = Progress.recordedMethods[stage];
      const storedLog = resuming ? Progress.currentLog(runRecord, stage) : null;
      if (storedLog) {
        const restored = Progress.replay(factory, storedLog, methods);
        const rowStates = restored.ok ? listeningRowStates(restored.engine) : null;
        if (rowStates) {
          useListeningEngine(restored.engine);
          currentLog = restored.log;
          enterListening(rowStates);
          settleListening();
          return;
        }
        runRecord = { ...runRecord, current: null };
        stageWarning = "중간 진행을 복원할 수 없어 이 단계를 처음부터 시작해요";
        saveRunRecord();
      }
      currentLog = [];
      useListeningEngine(Progress.record(factory(), methods, currentLog));
    } else {
      useListeningEngine(factory());
    }
    enterListening();
  }

  // 현재 묶음의 줄 상태를 화면을 건드리지 않고 모두 계산한다. 하나라도 계산할 수 없으면 null.
  function listeningRowStates(engine) {
    try {
      const rows = [];
      for (const question of engine.questions()) {
        const english = engine.pronunciation(question.number);
        const word = selectedWords.find(item => item.english === english);
        const row = Restore.describeListeningRow(question, word);
        if (!row) return null;
        rows.push(Object.assign({ status: question.status }, row));
      }
      return rows;
    } catch {
      return null;
    }
  }

  function applyListeningRow(fields, row) {
    for (const key of ["english", "meaning"]) {
      fields[key].value = row[key].value;
      fields[key].readOnly = row[key].readOnly;
      fields[`${key}Mark`].textContent = row[key].mark;
    }
    fields.message.textContent = row.message;
    fields.check.disabled = row.checkDisabled;
    setRowTone(fields.row, row.status);
  }

  // 통과 줄은 연한 초록, 공개 줄은 연한 붉은색(화면 표시 전용)
  function setRowTone(row, outcome) {
    row.classList.toggle("row-passed", outcome === "passed");
    row.classList.toggle("row-revealed", outcome === "revealed");
  }

  function enterListening(rowStates) {
    status.hidden = false;
    showView(listeningView);
    showListeningBatch(rowStates);
  }

  function showListeningBatch(rowStates) {
    closeExitConfirmation();
    const title = document.querySelector("#listening-title");
    title.textContent = mode === "listeningReview"
      ? `듣기 복습 · ${listeningReview.round()}라운드`
      : "듣기 시험";
    gradeListeningButton.hidden = false;
    nextListeningRoundButton.hidden = true;
    nextListeningBatchButton.hidden = true;
    examCheckResultButton.hidden = true;
    listeningRoundEnd.hidden = true;
    listeningRoundEnd.textContent = "";
    const { number: batch, total, start, end } = listeningQuiz.batchInfo();
    listeningBatchInfo.hidden = listeningBatch.hidden = total <= 1;
    listeningBatchInfo.textContent = total > 1 ? `${batch}번째 묶음 / 전체 ${total}묶음 (${start}~${end}번째 단어)` : "";
    setBar(listeningBatchFill, batch, total);
    listeningRows.replaceChildren();
    listeningFields = listeningQuiz.questions().map(({ number }) => {
      const row = listeningTemplate.content.firstElementChild.cloneNode(true);
      const play = row.querySelector(".listening-play");
      const check = row.querySelector(".listening-check");
      const [english, meaning] = row.querySelectorAll("input");
      const [englishMark, meaningMark] = row.querySelectorAll(".listening-mark");
      row.querySelector(".listening-number").textContent = number;
      play.setAttribute("aria-label", `${number}번 단어 발음 듣기`);
      play.disabled = !supportsSpeech;
      play.addEventListener("click", () => speakWord(listeningQuiz.pronunciation(number)));
      check.setAttribute("aria-label", `${number}번 확인`);
      check.addEventListener("click", () => gradeListening(number - 1));
      english.setAttribute("aria-label", `${number}번 영어 단어`);
      meaning.setAttribute("aria-label", `${number}번 한글 뜻`);
      listeningRows.append(row);
      return { row, english, meaning, englishMark, meaningMark, check, message: row.querySelector(".listening-row-status") };
    });
    if (rowStates) {
      listeningFields.forEach((fields, index) => applyListeningRow(fields, rowStates[index]));
    }
    if (examRun) decorateExamBatch(title);

    updateListeningProgress();
    title.focus();
  }

  function updateListeningProgress() {
    const questions = listeningQuiz.questions();
    const passed = questions.filter(question => question.status === "passed").length;
    const open = questions.filter(question => question.status === "open").length;
    const prefix = listeningQuiz.batchInfo().total > 1 ? "이번 묶음 " : "";
    listeningProgress.textContent = `${prefix}${passed}개 통과, ${open}개 다시 풀기`;
    setBar(listeningProgressFill, questions.length - open, questions.length);
    if (examRun && examRun.check) {
      listeningProgress.textContent = open ? "다 쓰고 아래 '다 썼어요, 채점하기'를 눌러요" : `${prefix}${passed}개 통과, ${questions.length - passed}개 틀림`;
    }
  }

  listeningForm.addEventListener("submit", event => event.preventDefault());
  listeningForm.addEventListener("keydown", event => {
    if (event.target instanceof HTMLInputElement && event.key === "Enter" && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
    }
  });
  gradeListeningButton.addEventListener("click", () => gradeListening());
  nextListeningBatchButton.addEventListener("click", () => {
    if (listeningQuiz.advanceBatch()) {
      showListeningBatch();
      persistCurrent();
    } else {
      currentLog?.pop();
    }
  });
  nextListeningRoundButton.addEventListener("click", () => {
    if (listeningReview.advanceRound()) {
      showListeningBatch();
      persistCurrent();
    } else {
      currentLog?.pop();
    }
  });

  // 여러 뜻 단어를 맞혔을 때 나머지 뜻 안내(화면 표시 전용, 채점·기록에는 영향 없음)
  function otherMeaningsNote(english, answer) {
    const word = (selectedWords || []).find(item => item.english === english);
    const others = word ? otherMeanings(answer, word.korean) : [];
    return others.length ? ` (다른 뜻: ${others.join(", ")})` : "";
  }

  function gradeListening(rowIndex) {
    const inputs = listeningFields.map(({ english, meaning }, index) =>
      rowIndex === undefined || rowIndex === index
        ? { english: english.value, meaning: meaning.value }
        : { english: "", meaning: "" }
    );
    const results = listeningQuiz.grade(inputs);
    results.forEach((result, index) => {
      if (result.outcome === "skipped" && index === rowIndex) {
        listeningFields[index].message.textContent = "입력해 주세요";
      }
      if (result.outcome === "settled" || result.outcome === "skipped") {
        return;
      }
      const { row, english, meaning, englishMark, meaningMark, check, message } = listeningFields[index];
      setRowTone(row, result.outcome);
      englishMark.textContent = result.englishPassed ? "○" : "×";
      meaningMark.textContent = result.meaningPassed ? "○" : "×";
      english.readOnly = result.englishPassed || result.outcome === "revealed";
      meaning.readOnly = result.meaningPassed || result.outcome === "revealed";
      check.disabled = result.outcome === "passed" || result.outcome === "revealed";
      if (result.outcome === "revealed") {
        english.value = result.answers.english;
        meaning.value = result.answers.meaning;
        message.textContent = "정답 공개 · 복습 필요";
      } else {
        message.textContent = result.outcome === "passed"
          ? `✓ 통과${otherMeaningsNote(listeningQuiz.pronunciation(index + 1), meaning.value)}`
          : `남은 기회 ${result.remaining}번`;
      }
    });
    if (examRun && examRun.check) markCheckRows(results);
    if (!Restore.changedState(results)) {
      currentLog?.pop();
      return;
    }
    if (!settleListening()) persistCurrent();
  }

  // 진행 표시 갱신과 묶음·라운드·단계 종료 처리. 채점 직후와 복원 직후가 함께 쓴다.
  function settleListening() {
    updateListeningProgress();
    const { number, total } = listeningQuiz.batchInfo();
    if (listeningQuiz.batchFinished() && number < total) {
      showListeningTransition(`${number}번째 묶음이 끝났어요 (전체 ${total}묶음)`, nextListeningBatchButton);
    } else if (mode === "listeningReview" && listeningReview.roundFinished() && !listeningReview.isDone()) {
      const remaining = listeningReview.wordStates().filter(state => !state.passed).length;
      showListeningTransition(
        `${listeningReview.round()}라운드가 끝났어요. 못 맞힌 단어 ${remaining}개를 다음 라운드에서 다시 풀어요`,
        nextListeningRoundButton
      );
    } else if (listeningQuiz.isDone()) {
      // 학원식 점검은 마지막 화면의 채점 표시(정답)를 먼저 보여 주고 결과로 간다
      if (examRun && examRun.check) {
        showListeningTransition("채점이 끝났어요. 틀린 줄의 정답을 확인해요", examCheckResultButton);
        return true;
      }
      finishListening();
      return true;
    }
    return false;
  }

  function showListeningTransition(message, button) {
    listeningRoundEnd.textContent = message;
    listeningRoundEnd.hidden = false;
    gradeListeningButton.hidden = true;
    button.hidden = false;
    button.focus();
  }

  function finishListening() {
    listeningRows.replaceChildren();
    listeningFields = [];
    if (examRun) {
      finishExamListening();
      return;
    }
    if (mode === "listeningReview") {
      completeLearningStage();
      reviewLearningResultButton.hidden = !showNextTrackButtons(true);
      showReviewSummary("듣기 복습 완료", listeningReview.summary());
      return;
    }

    const mainStates = listeningQuiz.wordStates();
    const targetCount = mainStates.filter(state => state.wrongAttempts > 0).length;
    completeLearningStage(mainStates, targetCount === 0 ? "listeningReview" : null);
    showReviewTargets(targetCount, "듣기");
    learningResultButton.hidden = !(showNextTrackButtons(targetCount === 0) && targetCount === 0);
    showSummary("듣기 시험 결과", listeningQuiz.summary());
  }

  input.addEventListener("compositionstart", () => { composing = true; });
  input.addEventListener("compositionend", () => { composing = false; });
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter") {
      return;
    }
    if (event.isComposing || composing || event.keyCode === 229) {
      return;
    }
    event.preventDefault();
    checkAnswer();
  });

  form.addEventListener("submit", event => event.preventDefault());
  checkButton.addEventListener("click", checkAnswer);

  function checkAnswer() {
    if (checkButton.disabled) {
      return;
    }
    const result = quiz.submit(input.value);
    if (result.outcome === "empty") {
      currentLog?.pop();
      setFeedback(usesEnglishInput() ? "영어 단어를 입력해 주세요" : "뜻을 입력해 주세요", "info");
      input.focus();
      return;
    }
    persistCurrent();
    // 아깝다(2026-12-11): 틀린 횟수에 넣지 않고 쓴 답을 남겨 둔 채 한 번 더 쓰게 한다
    if (result.outcome === "close") {
      setFeedback("아깝다! 다시 써 볼래?", "info");
      input.focus();
      input.select();
      return;
    }
    if (result.outcome === "retry") {
      setFeedback(`✕ 다시 해 보세요 (남은 기회 ${result.remaining}번)`, "error");
      input.focus();
      return;
    }

    input.readOnly = true;
    checkButton.disabled = true;
    if (shownQuestion) setBar(questionProgressFill, shownQuestion.number, shownQuestion.total);
    if (result.outcome === "correct") {
      const others = usesEnglishInput() || !shownQuestion ? "" : otherMeaningsNote(shownQuestion.english, input.value);
      setFeedback(`✓ 정답이에요${others}`, "success");
    } else {
      setFeedback(`✕ 정답: ${result.answer} · ${isReview() ? "미통과" : "복습 필요"}`, "error");
    }
    nextButton.hidden = false;
    nextButton.focus();
  }

  nextButton.addEventListener("click", () => advanceQuestion());

  function advanceQuestion(restoring = false) {
    const previous = restoring ? JSON.stringify(quiz.currentQuestion()) : null;
    const question = quiz.advance();
    if (question) {
      if (restoring && previous === JSON.stringify(question)) {
        currentLog?.pop();
      } else {
        persistCurrent();
      }
      showQuestion(question);
      return;
    }

    questionWord.replaceChildren();
    setFeedback("");
    form.reset();

    const spelling = usesEnglishInput();
    if (isReview()) {
      completeLearningStage();
      reviewLearningResultButton.hidden = !showNextTrackButtons(true);
      showReviewSummary(spelling ? "영어 복습 완료" : "뜻 복습 완료", review.summary());
      return;
    }

    const mainStates = quiz.wordStates();
    const targetCount = mainStates.filter(state => state.wrongAttempts > 0).length;
    completeLearningStage(mainStates, targetCount === 0 ? `${mode}Review` : null);
    showReviewTargets(targetCount, spelling ? "영어" : "뜻");
    learningResultButton.hidden = !(showNextTrackButtons(targetCount === 0) && targetCount === 0);
    showSummary(spelling ? "영어 쓰기 결과" : "뜻 쓰기 결과", quiz.summary());
  }

  function showReviewTargets(targetCount, label) {
    reviewTargets.hidden = false;
    reviewTargets.textContent = targetCount
      ? `복습 대상 ${targetCount}개`
      : "틀린 단어가 없어요. 복습할 단어가 없습니다";
    reviewButton.hidden = targetCount === 0;
    reviewButton.textContent = `${label} 복습 시작 (${targetCount}개)`;
  }

  function showReviewSummary(title, { targetCount, rounds, firstRoundPassed, laterRoundsPassed }) {
    document.querySelector("#review-target-count").textContent = targetCount;
    document.querySelector("#review-round-count").textContent = rounds;
    document.querySelector("#review-first-round-count").textContent = firstRoundPassed;
    document.querySelector("#review-later-rounds-count").textContent = laterRoundsPassed;
    reviewSummaryTitle.textContent = title;
    showView(reviewSummaryView);
    reviewSummaryTitle.focus();
  }

  function showSummary(title, { firstTry, later, revealed }) {
    document.querySelector("#first-try-count").textContent = firstTry;
    document.querySelector("#later-count").textContent = later;
    document.querySelector("#revealed-count").textContent = revealed;
    summaryTitle.textContent = title;
    showView(summaryView);
    summaryTitle.focus();
  }

  function returnToList() {
    status.hidden = false;
    renderWordList();
    renderProgress();
    runRecord = null;
    currentLog = null;
    stageWarning = "";
    showView(listView);
    focusListAction();
  }

  function showCompletion() {
    const title = document.querySelector("#completion-title");
    const completedStages = new Set(runRecord.completedStages);
    const doneCount = stages.filter(([stage]) => completedStages.has(stage)).length;
    const allDone = doneCount === stages.length;
    title.textContent = allDone ? "전체 학습 완료" : "학습 결과";
    completionView.classList.toggle("all-done", allDone);
    document.querySelector("#completion-message").textContent = allDone
      ? "여섯 단계를 모두 마쳤어요. 정말 잘했어요!"
      : `${stages.length}단계 중 ${doneCount}단계를 마쳤어요`;
    renderStageTrack(runRecord.completedStages, document.querySelector("#completion-track"), " 진행 안 함");
    showView(completionView);
    title.focus();
  }

  function leaveLearning(target) {
    currentLog = null;
    stageWarning = "";
    quiz = review = listeningQuiz = listeningReview = null;
    mode = "meaning";
    listeningRows.replaceChildren();
    listeningFields = [];
    questionWord.replaceChildren();
    setFeedback("");
    questionProgress.textContent = "";
    shownQuestion = null;
    for (const fill of [questionProgressFill, listeningBatchFill, listeningProgressFill]) fill.style.width = "0%";
    listeningBatch.hidden = true;
    form.reset();
    input.readOnly = false;
    input.lang = "ko";
    composing = false;
    nextButton.hidden = true;
    for (const notice of [roundNotice, listeningBatchInfo, listeningRoundEnd]) {
      notice.hidden = true;
      notice.textContent = "";
    }
    listeningProgress.textContent = "";
    nextListeningBatchButton.hidden = true;
    nextListeningRoundButton.hidden = true;
    examCheckResultButton.hidden = true;
    gradeListeningButton.hidden = false;
    currentUtterance = null;
    if (supportsSpeech) {
      synthesis.cancel();
      status.textContent = "";
    }
    status.hidden = false;
    if (examRun) {
      const planId = examRun.planId;
      examRun = null;
      gradeListeningButton.textContent = "채점하기";
      if (target === "home") showHome();
      else showExamPlan(planId);
      return;
    }
    if (target === "home") {
      showHome();
    } else {
      returnToList();
    }
  }

  for (const opener of document.querySelectorAll('[aria-controls="exit-confirmation"]')) {
    opener.addEventListener("click", () => {
      closeExitConfirmation();
      exitOpener = opener;
      opener.after(exitConfirmation);
      opener.setAttribute("aria-expanded", "true");
      document.querySelector("#exit-message").textContent = examRun
        ? examExitMessage()
        : runRecord.learnerId === null
          ? "학습을 그만할까요? 지금까지의 진행은 저장되지 않아요"
          : "학습을 그만할까요? 하던 곳부터 이어서 할 수 있어요";
      document.querySelector("#exit-to-list").textContent = examRun ? "계획으로" : "단어 목록으로";
      exitConfirmation.hidden = false;
      continueButton.focus();
    });
  }
  continueButton.addEventListener("click", () => {
    const opener = exitOpener;
    closeExitConfirmation();
    opener?.focus();
  });
  document.querySelector("#exit-to-list").addEventListener("click", () => leaveLearning("list"));
  document.querySelector("#exit-to-home").addEventListener("click", () => leaveLearning("home"));

  learningResultButton.addEventListener("click", showCompletion);
  reviewLearningResultButton.addEventListener("click", showCompletion);
  document.querySelector("#back-to-list").addEventListener("click", returnToList);
  document.querySelector("#review-back-to-list").addEventListener("click", returnToList);
  document.querySelector("#completion-back-to-list").addEventListener("click", returnToList);

  // ---------- 카드로 익히기 (F9) ----------
  // 선택 활동. 여섯 단계 기록·완료 판정·이어하기에 손대지 않고, 카드 결과·방향·섞기도 저장하지 않는다(2026-12-07 결정).
  const flashcardStartButton = document.querySelector("#start-flashcard");
  const flashcardTitle = document.querySelector("#flashcard-title");
  const flashcardPlay = document.querySelector("#flashcard-play");
  const flashcardResult = document.querySelector("#flashcard-result");
  const flashcardCard = document.querySelector("#flashcard-card");
  const flashcardSmall = document.querySelector("#flashcard-small");
  const flashcardMain = document.querySelector("#flashcard-main");
  const flashcardHint = document.querySelector("#flashcard-hint");
  const flashcardLive = document.querySelector("#flashcard-live");
  const flashcardSpeak = document.querySelector("#flashcard-speak");
  const flashcardKnown = document.querySelector("#flashcard-known");
  const flashcardUnknown = document.querySelector("#flashcard-unknown");
  const flashcardProgress = document.querySelector("#flashcard-progress");
  const flashcardProgressFill = document.querySelector("#flashcard-progress-fill");
  const flashcardRound = document.querySelector("#flashcard-round");
  const flashcardShuffle = document.querySelector("#flashcard-shuffle");
  const flashcardDirections = flashcardView.querySelectorAll("[data-direction]");
  const flashcardRetry = document.querySelector("#flashcard-retry");
  const flashcardBack = document.querySelector("#flashcard-back");
  let deck = null;

  function setLang(element, english) {
    if (english) {
      element.lang = "en-US";
    } else {
      element.removeAttribute("lang");
    }
  }

  function renderFlashcardToggles() {
    for (const button of flashcardDirections) {
      button.setAttribute("aria-pressed", String(button.dataset.direction === deck.direction()));
    }
    flashcardShuffle.setAttribute("aria-pressed", String(deck.shuffle()));
    flashcardShuffle.querySelector(".toggle-state").textContent = deck.shuffle() ? "켜짐" : "꺼짐";
  }

  // 뒤집을 때 0.15초 흐려졌다 나타남(움직임 줄이기면 css 규칙으로 꺼짐)
  function fadeCard() {
    flashcardCard.classList.remove("is-turning");
    void flashcardCard.offsetWidth;
    flashcardCard.classList.add("is-turning");
  }

  function renderFlashcard() {
    if (deck.isFinished()) {
      showFlashcardResult();
      return;
    }
    const card = deck.current();
    const englishFront = card.direction === "en-ko";
    flashcardPlay.hidden = false;
    flashcardResult.hidden = true;
    flashcardProgress.textContent = `${card.number} / ${card.total}`;
    setBar(flashcardProgressFill, card.number - 1, card.total);
    flashcardRound.hidden = card.round < 2;
    flashcardRound.textContent = card.round < 2 ? "" : `몰라요 다시 · ${card.round}바퀴`;
    flashcardCard.classList.toggle("is-back", card.flipped);
    if (card.flipped) {
      // 뒷면: 무엇의 답인지 보이게 앞면 글자를 작게 남긴다
      flashcardSmall.textContent = card.front;
      setLang(flashcardSmall, englishFront);
      flashcardMain.textContent = card.back;
      setLang(flashcardMain, !englishFront);
      flashcardHint.textContent = "다시 누르면 앞면";
    } else {
      flashcardSmall.textContent = "";
      flashcardMain.textContent = card.front;
      setLang(flashcardMain, englishFront);
      flashcardHint.textContent = englishFront ? "눌러서 뜻 보기" : "눌러서 영어 보기";
    }
    flashcardCard.setAttribute("aria-label", card.flipped
      ? `${card.front}: ${card.back}. 다시 누르면 앞면`
      : `${card.front}. ${flashcardHint.textContent}`);
    flashcardSpeak.hidden = !supportsSpeech || !card.canSpeak;
    flashcardKnown.disabled = flashcardUnknown.disabled = !card.flipped;
    renderFlashcardToggles();
  }

  function showFlashcardResult() {
    const result = deck.result();
    const title = document.querySelector("#flashcard-result-title");
    flashcardPlay.hidden = true;
    flashcardResult.hidden = false;
    title.textContent = result.round < 2 ? "한 바퀴 끝!" : `${result.round}바퀴 끝!`;
    document.querySelector("#flashcard-known-count").textContent = result.knownCount;
    document.querySelector("#flashcard-unknown-count").textContent = result.unknownCount;
    document.querySelector("#flashcard-all-known").hidden = result.unknownCount > 0;
    document.querySelector("#flashcard-unknown-box").hidden = result.unknownCount === 0;
    document.querySelector("#flashcard-unknown-list").replaceChildren(...result.unknown.map(word => {
      const item = document.createElement("li");
      const english = document.createElement("span");
      english.lang = "en-US";
      english.className = "flashcard-unknown-english";
      english.textContent = word.english;
      item.append(english, ` ${word.korean}`);
      return item;
    }));
    flashcardRetry.hidden = result.unknownCount === 0;
    flashcardRetry.textContent = `몰라요 카드만 다시 (${result.unknownCount}장)`;
    // 몰라요가 없으면 "단어 목록으로"가 주 버튼
    flashcardBack.classList.toggle("btn-secondary", result.unknownCount > 0);
    flashcardLive.textContent = "";
    title.focus();
  }

  function startFlashcards() {
    if (!selectedWords) return;
    deck = Flashcard.createDeck(selectedWords);
    if (!deck) return;
    // 학습 시작처럼 보호자 잠금을 다시 건다
    guardianUnlocked = false;
    updateGuardianUI();
    flashcardLive.textContent = "";
    renderFlashcard();
    showView(flashcardView);
    flashcardCard.focus();
  }

  function stopFlashcardSpeech() {
    currentUtterance = null;
    if (supportsSpeech) {
      synthesis.cancel();
      status.textContent = "";
    }
  }

  // 저장할 것이 없어 확인 없이 단어 목록으로 돌아간다.
  // 돌아올 때는 진행 기록을 읽기만 하고, 못 쓰게 된 기록도 지우지 않는다(F9-3 동진 지적 11).
  // 카드는 목록 화면에서만 시작하므로 학습 중 임시 기록은 이미 비어 있다.
  function leaveFlashcards() {
    stopFlashcardSpeech();
    deck = null;
    flashcardLive.textContent = "";
    status.hidden = false;
    renderWordList();
    renderProgress(false);
    showView(listView);
    flashcardStartButton.focus();
  }

  function markFlashcard(known) {
    if (!deck || !deck.mark(known)) return;
    stopFlashcardSpeech();
    renderFlashcard();
    if (!deck.isFinished()) {
      fadeCard();
      flashcardLive.textContent = `${deck.current().number}번째 카드`;
      flashcardCard.focus();
    }
  }

  flashcardStartButton.addEventListener("click", startFlashcards);
  flashcardCard.addEventListener("click", () => {
    if (!deck || !deck.flip()) return;
    renderFlashcard();
    fadeCard();
    const card = deck.current();
    flashcardLive.textContent = card.flipped ? card.back : card.front;
  });
  flashcardSpeak.addEventListener("click", () => {
    const card = deck && deck.current();
    if (card && card.canSpeak && supportsSpeech) speakWord(card.word.english);
  });
  flashcardKnown.addEventListener("click", () => markFlashcard(true));
  flashcardUnknown.addEventListener("click", () => markFlashcard(false));
  for (const button of flashcardDirections) {
    button.addEventListener("click", () => {
      if (!deck || !deck.setDirection(button.dataset.direction)) return;
      stopFlashcardSpeech();
      renderFlashcard();
    });
  }
  flashcardShuffle.addEventListener("click", () => {
    if (!deck) return;
    deck.setShuffle(!deck.shuffle());
    renderFlashcardToggles();
  });
  flashcardView.addEventListener("keydown", event => {
    if (!deck || flashcardPlay.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (!deck.current().flipped) return;
    event.preventDefault();
    markFlashcard(event.key === "ArrowRight");
  });
  document.querySelector("#flashcard-exit").addEventListener("click", leaveFlashcards);
  flashcardBack.addEventListener("click", leaveFlashcards);
  flashcardRetry.addEventListener("click", () => {
    if (!deck || !deck.retryUnknown()) return;
    renderFlashcard();
    flashcardCard.focus();
  });
  document.querySelector("#flashcard-restart").addEventListener("click", () => {
    if (!deck) return;
    deck.restart();
    renderFlashcard();
    flashcardCard.focus();
  });
  // ---------- 카드로 익히기 끝 ----------

  // ---------- 시험 대비 (2026-12-12) ----------
  // 계획·약한 단어 계산은 js/exam.js. 연습·점검은 듣기 시험 화면·채점을 그대로 쓰고, 기록은 wordstep.exam.v1에만 남긴다
  // (진행 기록 wordstep.progress.v1은 건드리지 않는다). 손님 계획은 이번 실행 동안 메모리에만 둔다.
  // 보호자 잠금 중에도 쓸 수 있다(학습 활동, 자기 계획 지우기 포함).
  const examGuestPlans = new Map();
  const examBooksList = document.querySelector("#exam-books");
  const examSize = document.querySelector("#exam-size");
  const examSetupMessage = document.querySelector("#exam-setup-message");
  const examSoundNote = document.querySelector("#exam-sound-note");
  const examPlanNotice = document.querySelector("#exam-plan-notice");
  const examTasks = document.querySelector("#exam-tasks");
  const examWeakList = document.querySelector("#exam-weak-list");
  const examPlanMessage = document.querySelector("#exam-plan-message");
  const examDeleteConfirmation = document.querySelector("#exam-delete-confirmation");
  const examResultTitle = document.querySelector("#exam-result-title");
  let examRun = null;          // 지금 푸는 할 일 { planId, taskId, learnerId, check, review, words, label, plays }
  let examReturn = "list";     // 계획·시작 화면의 "돌아가기"가 갈 곳
  let examSetupConflict = "";  // 겹치는 계획을 지우기 전에 한 번 알려 준다
  let examShownPlanId = null;
  let examHomePlanId = null;
  let examLastResult = null;   // 방금 끝낸 연습(바로 복습용)

  const examToday = () => Exam.dayString(new Date());
  const examLearner = () => learnerData.currentId;
  const examWeakNames = { spelling: "철자", meaning: "뜻", both: "둘 다" };

  function examWithFingerprint(book) {
    return { id: book.id, title: book.title, words: book.words, fingerprint: Progress.fingerprint(book.words) };
  }

  function examFindBook(id) {
    const book = id === exampleBook.id ? exampleBook : books.find(item => item.id === id);
    return book ? examWithFingerprint(book) : null;
  }

  // 이 학습자가 고를 수 있는 단어장(예시 포함, 다른 학습자 전용은 빼되 지금 연 단어장은 넣는다)
  function examAvailableBooks(currentId) {
    const learnerIds = new Set(learnerData.learners.map(({ id }) => id));
    const { wordbooks } = Wordbook.visibleWordbooks(books, learnerData.currentId, learnerIds, false);
    const list = [exampleBook].concat(wordbooks);
    if (currentId && !list.some(book => book.id === currentId)) {
      const extra = books.find(book => book.id === currentId);
      if (extra) list.push(extra);
    }
    return list;
  }

  function guestExamData() {
    const plans = {};
    examGuestPlans.forEach((plan, id) => { plans[id] = plan; });
    return { version: 1, plans };
  }

  function loadExamData() {
    return examLearner() === null ? { status: "ok", data: guestExamData() } : Exam.loadExams(storage);
  }

  // 계획 하나를 저장한다(손님은 메모리). 실패하면 false
  function storeExamPlan(plan) {
    if (plan.learnerId === null) {
      examGuestPlans.set(plan.id, plan);
      return true;
    }
    const loaded = Exam.loadExams(storage);
    if (loaded.status === "unavailable") return false;
    return Exam.saveExams(storage, Exam.putPlan(loaded.data, plan));
  }

  // keep(plan)이 false인 이 학습자의 계획을 지운다
  function dropExamPlans(learnerId, keep) {
    if (learnerId === null) {
      examGuestPlans.forEach((plan, id) => { if (!keep(plan)) examGuestPlans.delete(id); });
      return true;
    }
    const loaded = Exam.loadExams(storage);
    if (loaded.status === "unavailable") return false;
    const kept = Exam.removePlans(loaded.data, plan => plan.learnerId !== learnerId || keep(plan));
    if (Object.keys(kept.plans).length === Object.keys(loaded.data.plans).length) return true;
    return Exam.saveExams(storage, kept);
  }

  // 겹친 계획 지우기와 새 계획 저장을 한 번에 한다(저장에 실패하면 예전 계획도 그대로)
  function replaceExamPlans(learnerId, dropIds, plan) {
    if (learnerId === null) {
      dropIds.forEach(id => examGuestPlans.delete(id));
      examGuestPlans.set(plan.id, plan);
      return true;
    }
    const loaded = Exam.loadExams(storage);
    if (loaded.status === "unavailable") return false;
    const kept = Exam.removePlans(loaded.data, item => dropIds.indexOf(item.id) === -1);
    return Exam.saveExams(storage, Exam.putPlan(kept, plan));
  }

  function removeLearnerExams(learnerId) {
    dropExamPlans(learnerId, () => false);
  }

  // 계획을 열 때마다 단어장 변화를 반영한다(계획은 유지, 단어장이 모두 지워졌으면 계획도 지움)
  function openExamPlan(planId) {
    const plan = loadExamData().data.plans[planId];
    if (!plan) return { plan: null, notices: [] };
    const synced = Exam.syncPlan(plan, examFindBook);
    if (synced.removed) {
      dropExamPlans(plan.learnerId, item => item.id !== planId);
      return { plan: null, notices: synced.notices };
    }
    const saveFailed = synced.plan !== plan && !storeExamPlan(synced.plan);
    return { plan: synced.plan, words: synced.words, notices: synced.notices, saveFailed };
  }

  function examDayName(plan) {
    const gap = Exam.daysBetween(examToday(), plan.examDate);
    if (gap < 0) return "지났어요";
    return gap === 0 ? "오늘" : gap === 1 ? "내일" : gap === 2 ? "모레" : `${gap}일 뒤`;
  }

  function examNextText(plan) {
    if (Exam.planStatus(plan, examToday()) === "over") return "시험 끝! 수고했어요";
    if (plan.ready) return "🎉 준비 완료 ✓ 시험 잘 봐요!";
    const task = Exam.nextTask(plan);
    if (!task) return "할 일을 모두 끝냈어요";
    return `다음 할 일: ${Exam.taskLabel(task)}(${Exam.taskKeys(plan, task).length}개) · 추천: ${Exam.dueText(plan, task, examToday())}`;
  }

  function examMinutesText(count) {
    const [low, high] = Exam.estimateMinutes(count);
    if (high <= 1) return "약 1분";
    return low === high ? `약 ${low}분` : `약 ${low}~${high}분`;
  }

  // 홈 맨 위 "다음 할 일"(가장 가까운 시험 하나). 시험 이틀 뒤 계획은 여기서 정리한다.
  function renderExamHome() {
    const box = document.querySelector("#exam-home");
    const today = examToday();
    const learnerId = examLearner();
    const data = loadExamData().data;
    const expired = Object.keys(data.plans).some(id =>
      data.plans[id].learnerId === learnerId && Exam.planStatus(data.plans[id], today) === "expired");
    if (expired) dropExamPlans(learnerId, plan => Exam.planStatus(plan, today) !== "expired");
    const plans = Exam.plansFor(data, learnerId, today);
    box.hidden = !plans.length;
    examHomePlanId = plans.length ? plans[0].id : null;
    if (!plans.length) return;
    const plan = plans[0];
    document.querySelector("#exam-home-title").textContent = `📝 시험 대비 · ${Exam.title(plan)} (시험: ${examDayName(plan)})`;
    document.querySelector("#exam-home-next").textContent = examNextText(plan);
    document.querySelector("#exam-home-go").hidden = plan.ready || !Exam.nextTask(plan) || Exam.planStatus(plan, today) === "over";
    const more = document.querySelector("#exam-home-more");
    more.hidden = plans.length < 2;
    more.textContent = plans.length > 1 ? `다른 시험 대비 ${plans.length - 1}개는 그 단어장에서 열 수 있어요` : "";
  }

  document.querySelector("#exam-home-go").addEventListener("click", () => {
    const plan = examHomePlanId && loadExamData().data.plans[examHomePlanId];
    const task = plan && Exam.nextTask(plan);
    examReturn = "home";
    if (task) startExamTask(plan.id, task.id);
  });
  document.querySelector("#exam-home-plan").addEventListener("click", () => {
    examReturn = "home";
    if (examHomePlanId) showExamPlan(examHomePlanId);
  });

  // 단어 목록 화면의 "📝 시험 대비" 버튼 글자
  function updateExamEntry() {
    if (!bookContext) return;
    const plan = Exam.planForBook(loadExamData().data, bookContext.learnerId, bookContext.wordbookId, examToday());
    document.querySelector("#start-exam").textContent = plan ? `📝 시험 대비 이어서 (시험: ${examDayName(plan)})` : "📝 시험 대비";
  }

  document.querySelector("#start-exam").addEventListener("click", () => {
    const plan = Exam.planForBook(loadExamData().data, examLearner(), bookContext.wordbookId, examToday());
    examReturn = "list";
    if (plan) showExamPlan(plan.id);
    else showExamSetup(bookContext.wordbookId);
  });

  function examBack() {
    const book = examReturn === "list" && bookContext ? examFindBook(bookContext.wordbookId) : null;
    if (book) {
      // 연습한 단어가 아니라 그 단어장 단어로 목록·기록을 다시 연다
      chooseBook(book);
      focusListAction();
      return;
    }
    showHome();
  }

  // ----- 시작: 단어장 고르기(최대 3개)·날짜·소리 확인 -----
  function showExamSetup(bookId) {
    examSetupConflict = "";
    examBooksList.replaceChildren(...examAvailableBooks(bookId).map(book => {
      const item = document.createElement("li");
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = book.id;
      box.checked = book.id === bookId;
      label.append(box, ` ${book.title} (${book.words.length}개)`);
      item.append(label);
      return item;
    }));
    document.querySelector("#exam-guest-note").hidden = examLearner() !== null;
    examSetupMessage.textContent = "";
    for (const id of ["#exam-sound-test", "#exam-sound-ok", "#exam-sound-bad"]) document.querySelector(id).hidden = !supportsSpeech;
    examSoundNote.textContent = supportsSpeech
      ? "소리가 잘 들리는지 먼저 확인해요"
      : "이 기기는 소리를 낼 수 없어요. 시험 대비는 소리를 듣고 쓰는 연습이라 소리가 나는 기기에서 해 주세요";
    updateExamSize();
    showView(examSetupView);
    document.querySelector("#exam-setup-title").focus();
  }

  function examChosenBooks() {
    return [...examBooksList.querySelectorAll("input:checked")].map(box => examFindBook(box.value)).filter(Boolean);
  }

  function updateExamSize() {
    const chosen = examChosenBooks();
    for (const box of examBooksList.querySelectorAll("input")) box.disabled = !box.checked && chosen.length >= Exam.MAX_BOOKS;
    examSetupConflict = "";
    if (!chosen.length) {
      examSize.textContent = "시험 볼 단어장을 골라 주세요";
      return;
    }
    const { words, merged } = Exam.mergeBooks(chosen);
    let text = `합친 단어 ${words.length}개 · 연습 한 바퀴 ${examMinutesText(words.length)}`;
    if (words.length > Exam.BIG) text += `(${Exam.PRACTICE_CHUNK}개씩 나눠서 해요)`;
    if (merged.length) text += ` · 겹친 단어 ${merged.length}개는 한 번만 나와요`;
    examSize.textContent = text;
  }
  examBooksList.addEventListener("change", updateExamSize);

  document.querySelector("#exam-sound-test").addEventListener("click", () => {
    speakWord("apple");
    examSoundNote.textContent = "'apple'이 들렸나요?";
  });
  document.querySelector("#exam-sound-ok").addEventListener("click", () => {
    examSoundNote.textContent = "좋아요! 이제 계획을 만들어요";
  });
  document.querySelector("#exam-sound-bad").addEventListener("click", () => {
    examSoundNote.textContent = "① 볼륨 버튼으로 소리를 키우고 ② 무음 모드를 꺼 주세요(iPad 제어 센터의 🔔 또는 옆 스위치) " +
      "③ 이어폰이 연결돼 있는지 확인해요. 그다음 'apple 들어 보기'를 다시 눌러 주세요";
  });

  document.querySelector("#exam-create").addEventListener("click", () => {
    const chosen = examChosenBooks();
    if (!chosen.length) {
      examSetupMessage.textContent = "시험 볼 단어장을 골라 주세요";
      return;
    }
    if (!Exam.mergeBooks(chosen).words.length) {
      examSetupMessage.textContent = "고른 단어장에 단어가 없어요";
      return;
    }
    const learnerId = examLearner();
    const ids = chosen.map(book => book.id);
    const clashing = Exam.plansFor(loadExamData().data, learnerId, examToday())
      .filter(plan => plan.books.some(book => ids.indexOf(book.id) !== -1));
    const clashKey = clashing.map(plan => plan.id).join(",");
    if (clashing.length && examSetupConflict !== clashKey) {
      examSetupConflict = clashKey;
      const names = clashing.map(plan => `'${Exam.title(plan)}'`).join(", ");
      examSetupMessage.textContent = `${names} 시험 대비 계획이 이미 있어요. ` +
        `'계획 만들기'를 한 번 더 누르면 ${clashing.length > 1 ? "그 계획들을" : "그 계획을"} 지우고 새로 만들어요`;
      return;
    }
    const day = document.querySelector('input[name="exam-day"]:checked');
    const plan = Exam.createPlan({ learnerId, books: chosen, choice: Number(day ? day.value : 1) });
    if (!replaceExamPlans(learnerId, clashing.map(item => item.id), plan)) {
      examSetupMessage.textContent = "이 브라우저에서는 계획을 저장할 수 없어요";
      return;
    }
    showExamPlan(plan.id);
  });
  document.querySelector("#exam-setup-back").addEventListener("click", examBack);

  // ----- 계획 화면 -----
  function examResultText(result) {
    if (!result) return "✓ 끝";
    if (result.skipped) return "✓ 건너뜀(단어 없음)";
    return `✓ 한 번에 ${result.passed}/${result.total}`;
  }

  function showExamPlan(planId) {
    const opened = openExamPlan(planId);
    examPlanMessage.textContent = opened.saveFailed ? "이 브라우저에서는 계획을 저장할 수 없어요" : "";
    examDeleteConfirmation.hidden = true;
    if (!opened.plan) {
      showHome();
      homeMessage.textContent = opened.notices.join(" ") || "시험 대비 계획이 없어요";
      return;
    }
    const plan = opened.plan;
    const today = examToday();
    examShownPlanId = plan.id;
    const [, month, date] = plan.examDate.split("-").map(Number);
    document.querySelector("#exam-plan-title").textContent = `📝 ${Exam.title(plan)}`;
    document.querySelector("#exam-plan-meta").textContent =
      `시험: ${examDayName(plan)}(${month}/${date}) · 단어 ${plan.keys.length}개 · 단어장 ${plan.books.length}개`;
    const ready = document.querySelector("#exam-ready");
    ready.hidden = !plan.ready;
    ready.textContent = "🎉 준비 완료 ✓ 시험 잘 봐요!";
    const notices = opened.notices.slice();
    if (Exam.planStatus(plan, today) === "over") notices.unshift("시험 끝! 수고했어요");
    const current = plan.books.map(book => examFindBook(book.id)).filter(Boolean);
    const { merged } = Exam.mergeBooks(current);
    if (merged.length) notices.push(`겹친 단어 ${merged.length}개를 하나로 합쳤어요: ${merged.join(", ")}`);
    examPlanNotice.textContent = notices.join(" · ");
    examPlanNotice.hidden = !notices.length;

    const next = Exam.nextTask(plan);
    examTasks.replaceChildren(...plan.tasks.map((task, index) => {
      const item = document.createElement("li");
      item.className = `exam-task${task.done ? " exam-task-done" : ""}${task === next ? " exam-task-next" : ""}`;
      const name = document.createElement("p");
      name.className = "exam-task-name";
      const count = Exam.taskKeys(plan, task).length;
      name.textContent = `${index + 1}. ${Exam.taskLabel(task)}${task.done ? "" : ` · ${count}개`}`;
      const when = document.createElement("p");
      when.className = "exam-task-when";
      when.textContent = task.done ? examResultText(task.result) : `추천: ${Exam.dueText(plan, task, today)}`;
      item.append(name, when);
      if (!task.done) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = task === next ? "action-button" : "action-button btn-secondary";
        button.dataset.task = task.id;
        button.textContent = task === next ? "지금 하기" : "하기";
        button.setAttribute("aria-label", `${Exam.taskLabel(task)} ${button.textContent}`);
        item.append(button);
      }
      return item;
    }));

    const byKey = new Map((opened.words || []).map(word => [word.id, word]));
    const weak = plan.keys.filter(id => Object.prototype.hasOwnProperty.call(plan.weak, id));
    examWeakList.textContent = weak.length
      ? `${weak.length}개: ${weak.map(id => `${byKey.has(id) ? byKey.get(id).english : id}(${examWeakNames[plan.weak[id]]})`).join(" · ")}`
      : "약한 단어가 없어요";
    document.querySelector("#exam-plan-guest").hidden = plan.learnerId !== null;
    showView(examPlanView);
    document.querySelector("#exam-plan-title").focus();
  }

  examTasks.addEventListener("click", event => {
    const button = event.target.closest("button[data-task]");
    if (button) startExamTask(examShownPlanId, button.dataset.task);
  });
  document.querySelector("#exam-plan-back").addEventListener("click", examBack);
  document.querySelector("#exam-delete").addEventListener("click", () => {
    examDeleteConfirmation.hidden = false;
    document.querySelector("#exam-delete-yes").focus();
  });
  document.querySelector("#exam-delete-no").addEventListener("click", () => {
    examDeleteConfirmation.hidden = true;
    document.querySelector("#exam-delete").focus();
  });
  document.querySelector("#exam-delete-yes").addEventListener("click", () => {
    const planId = examShownPlanId;
    if (!dropExamPlans(examLearner(), plan => plan.id !== planId)) {
      examPlanMessage.textContent = "이 브라우저에서는 계획을 지울 수 없어요";
      return;
    }
    examBack();
  });

  // ----- 연습·점검 시작(듣기 시험 화면 재사용) -----
  function startExamTask(planId, taskId) {
    const opened = openExamPlan(planId);
    const plan = opened.plan;
    if (!plan) {
      showExamPlan(planId);
      return;
    }
    const task = plan.tasks.find(item => item.id === taskId);
    if (!task || task.done) {
      showExamPlan(planId);
      return;
    }
    const words = Exam.taskWords(plan, task, opened.words);
    if (!words.length) {
      const saved = storeExamPlan(Exam.skipTask(plan, taskId));
      showExamPlan(planId);
      examPlanMessage.textContent = !saved ? "이 브라우저에서는 계획을 저장할 수 없어요"
        : task.kind === "weak" ? "약한 단어가 없어요! 이 할 일은 건너뛰었어요" : "이 할 일에 남은 단어가 없어 건너뛰었어요";
      return;
    }
    // 학습을 시작하면 보호자 잠금을 다시 건다
    guardianUnlocked = false;
    updateGuardianUI();
    selectedWords = words;
    runRecord = null;
    currentLog = null;
    currentSaveStopped = false;
    stageWarning = "";
    progressFailed = false;
    examRun = { planId, taskId, learnerId: plan.learnerId, check: Exam.isCheckTask(task), review: false, words,
      label: Exam.taskLabel(task), plays: new Map() };
    mode = "listening";
    if (examRun.check) {
      useListeningEngine(Exam.createCheck(words));
      gradeListeningButton.textContent = "다 썼어요, 채점하기";
      enterListening();
      return;
    }
    gradeListeningButton.textContent = "채점하기";
    const factory = () => Exam.createPractice(words);
    const methods = Progress.recordedMethods.listening;
    if (savesProgress()) {
      const current = plan.current;
      if (current && current.taskId === taskId && current.stage === "listening") {
        const restored = Progress.replay(factory, current.log, methods);
        const rowStates = restored.ok ? listeningRowStates(restored.engine) : null;
        if (rowStates) {
          useListeningEngine(restored.engine);
          currentLog = restored.log;
          enterListening(rowStates);
          settleListening();
          return;
        }
        stageWarning = "중간 진행을 복원할 수 없어 처음부터 시작해요";
        storeExamPlan(Object.assign({}, plan, { current: null }));
      }
      currentLog = [];
      useListeningEngine(Progress.record(factory(), methods, currentLog));
    } else {
      useListeningEngine(factory());
    }
    enterListening();
  }

  // 연습 중간 기록(듣기 이어하기와 같은 방식, 같은 상한)
  function saveExamCurrent(log) {
    const plan = loadExamData().data.plans[examRun.planId];
    if (!plan) return;
    const next = Object.assign({}, plan, {
      current: { taskId: examRun.taskId, stage: "listening", log }, updatedAt: new Date().toISOString()
    });
    if (!storeExamPlan(next)) warnProgress();
  }

  // 듣기 화면 위에 시험 대비 이름을 쓰고, 점검이면 줄별 확인을 숨기고 다시 듣기를 1번으로 제한한다
  function decorateExamBatch(title) {
    title.textContent = examRun.review
      ? `📝 ${examRun.label} · 복습 ${listeningReview.round()}라운드`
      : `📝 ${examRun.label}`;
    if (!examRun.check) return;
    const batch = listeningQuiz.batchInfo().number;
    listeningFields.forEach((fields, index) => {
      fields.check.hidden = true;
      const number = index + 1;
      const key = `${batch}-${number}`;
      const old = fields.row.querySelector(".listening-play");
      const play = old.cloneNode(true);
      old.replaceWith(play);
      const left = document.createElement("small");
      left.className = "exam-plays";
      play.after(left);
      const run = examRun;
      const remaining = () => 2 - (run.plays.get(key) || 0);
      const paint = () => {
        const count = remaining();
        left.textContent = count === 2 ? "" : count === 1 ? "다시 1번" : "듣기 끝";
        play.disabled = !supportsSpeech || count <= 0;
        play.setAttribute("aria-label", `${number}번 단어 발음 듣기, 남은 횟수 ${count}번`);
      };
      play.addEventListener("click", () => {
        if (remaining() <= 0) return;
        run.plays.set(key, (run.plays.get(key) || 0) + 1);
        paint();
        // 재생 오류면 횟수를 돌려준다
        speakWord(listeningQuiz.pronunciation(number), () => {
          run.plays.set(key, Math.max(0, (run.plays.get(key) || 1) - 1));
          paint();
        });
      });
      paint();
    });
  }

  // 점검 채점 뒤 줄 안내(아깝다는 틀림으로 셈)
  function markCheckRows(results) {
    results.forEach((result, index) => {
      const fields = listeningFields[index];
      if (!fields || !result || result.outcome === "settled") return;
      fields.message.textContent = result.outcome === "passed"
        ? "✓ 통과"
        : result.close ? "아깝다 · 시험에서는 틀릴 수 있어 틀림으로 셌어요" : "✕ 틀림 · 정답을 확인해요";
    });
  }

  function examExitMessage() {
    if (examRun.check) return "점검을 그만할까요? 점검은 다음에 처음부터 다시 해요";
    if (examRun.review) return "복습을 그만할까요? 연습 결과는 이미 저장됐어요";
    return examRun.learnerId === null
      ? "연습을 그만할까요? 손님은 진행이 저장되지 않아요"
      : "연습을 그만할까요? 하던 곳부터 이어서 할 수 있어요";
  }

  // ----- 끝났을 때 -----
  function finishExamListening() {
    const run = examRun;
    examRun = null;
    currentLog = null;
    stageWarning = "";
    gradeListeningButton.textContent = "채점하기";
    const stored = loadExamData().data.plans[run.planId] || null;
    if (run.review) {
      examLastResult = null;
      showExamResult(stored, null, { review: true, label: run.label });
      return;
    }
    const first = listeningQuiz.firstTry();
    const mainStates = run.check ? null : listeningQuiz.wordStates();
    const plan = stored ? Exam.finishTask(stored, run.taskId, first) : null;
    const saveFailed = Boolean(plan) && !storeExamPlan(plan);
    if (saveFailed) warnProgress();
    const task = plan && plan.tasks.find(item => item.id === run.taskId);
    const result = task && task.result ? task.result : Exam.applyFirstTry({ weak: {} }, first).result;
    const reviewCount = mainStates ? mainStates.filter(state => state.wrongAttempts > 0).length : 0;
    examLastResult = { planId: run.planId, learnerId: run.learnerId, words: run.words, mainStates, label: run.label };
    showExamResult(plan, result, { reviewCount, label: run.label, check: run.check, saveFailed });
  }

  function showExamResult(plan, result, { review = false, reviewCount = 0, label = "", check = false, saveFailed = false } = {}) {
    examResultTitle.textContent = review ? "복습 끝!" : check ? `${label} 결과` : `${label} 끝!`;
    const cards = examResultView.querySelector(".stat-cards");
    cards.hidden = review || !result;
    const text = [];
    if (review) text.push("틀린 단어를 모두 맞혔어요. 잘했어요!");
    if (result && !review) {
      document.querySelector("#exam-result-passed").textContent = `${result.passed} / ${result.total}`;
      document.querySelector("#exam-result-spelling").textContent = result.spelling;
      document.querySelector("#exam-result-meaning").textContent = result.meaning;
      if (result.close) text.push(`아깝다 ${result.close}개(${check ? "틀림으로 셌어요" : "뜻을 조금 다르게 썼어요"})`);
    }
    if (plan) {
      const weak = Object.keys(plan.weak).length;
      text.push(weak ? `약한 단어 ${weak}개` : "약한 단어가 없어요");
    }
    if (saveFailed) text.unshift("⚠ 이번 결과를 저장하지 못했어요. 계획에는 남지 않아요");
    document.querySelector("#exam-result-text").textContent = text.join(" · ");
    const celebrate = document.querySelector("#exam-result-celebrate");
    celebrate.hidden = !(plan && plan.ready && !saveFailed);
    celebrate.textContent = plan && plan.ready && !saveFailed
      ? `🎉 준비 완료 ✓ ${Exam.title(plan)} 단어 ${plan.keys.length}개를 듣고 철자·뜻을 맞혔어요. 시험 잘 봐요!`
      : "";
    const next = plan && !plan.ready ? Exam.nextTask(plan) : null;
    document.querySelector("#exam-result-next").textContent = next
      ? `다음: ${Exam.taskLabel(next)} (추천: ${Exam.dueText(plan, next, examToday())})`
      : "";
    const go = document.querySelector("#exam-result-go");
    go.hidden = !next || reviewCount > 0;
    go.dataset.task = next ? next.id : "";
    const reviewButton = document.querySelector("#exam-result-review");
    reviewButton.hidden = !reviewCount;
    reviewButton.textContent = `틀린 ${reviewCount}개 바로 복습하기`;
    document.querySelector("#exam-result-plan").hidden = !plan;
    examShownPlanId = plan ? plan.id : null;
    showView(examResultView);
    examResultTitle.focus();
  }

  document.querySelector("#exam-result-review").addEventListener("click", () => {
    const last = examLastResult;
    if (!last || !last.mainStates) return;
    selectedWords = last.words;
    currentLog = null;
    stageWarning = "";
    examRun = { planId: last.planId, taskId: null, learnerId: last.learnerId, check: false, review: true, words: last.words,
      label: last.label, plays: new Map() };
    mode = "listeningReview";
    gradeListeningButton.textContent = "채점하기";
    useListeningEngine(createListeningReview(last.words, last.mainStates));
    enterListening();
  });
  document.querySelector("#exam-result-go").addEventListener("click", event => {
    if (examShownPlanId && event.currentTarget.dataset.task) startExamTask(examShownPlanId, event.currentTarget.dataset.task);
  });
  document.querySelector("#exam-result-plan").addEventListener("click", () => {
    if (examShownPlanId) showExamPlan(examShownPlanId);
  });
  document.querySelector("#exam-result-home").addEventListener("click", showHome);
  examCheckResultButton.addEventListener("click", () => {
    examCheckResultButton.hidden = true;
    if (examRun && examRun.check && listeningQuiz.isDone()) finishListening();
  });
  // ---------- 시험 대비 끝 ----------

  // ---------- 단어장 링크·QR (2026-12-11) ----------
  // 보내기: 단어장 편집 화면에서 확인한 목록으로 링크(# 뒤에 단어를 줄여 담음)와 QR을 만든다. 서버로 보내지 않는다.
  // 받기: 링크를 열거나(QR 포함) 홈에서 링크를 붙여 넣으면 물어본 뒤 새 단어장을 만든다. 기존 단어장·기록은 건드리지 않는다.
  // 받기는 보호자 잠금 중에도 된다(보호자가 보낸 링크를 아이가 받는 용도).
  const makeLinkButton = document.querySelector("#make-link");
  const shareTitle = document.querySelector("#share-title");
  const shareUrl = document.querySelector("#share-url");
  const shareQr = document.querySelector("#share-qr");
  const shareMessage = document.querySelector("#share-message");
  const shareNative = document.querySelector("#share-native");
  const importTitle = document.querySelector("#import-title");
  const importConfirm = document.querySelector("#import-confirm");
  const importNotice = document.querySelector("#import-notice");
  const importMessage = document.querySelector("#import-message");
  const receiveForm = document.querySelector("#receive-link-form");
  const receiveText = document.querySelector("#receive-link-text");
  const receiveMessage = document.querySelector("#receive-link-message");
  let linkDraft = null;
  let sharePayload = null;
  let pendingImport = null;
  let importLink = "";
  const importAppBox = document.querySelector("#import-app-box");
  const importCopyMessage = document.querySelector("#import-copy-message");

  // 아이폰·아이패드의 Safari인지(아이패드 최신 iPadOS는 Mac처럼 보이므로 터치로 가린다, 크롬·파이어폭스·엣지 앱은 제외)
  function isAppleSafari() {
    const agent = window.navigator.userAgent || "";
    const apple = /iPad|iPhone|iPod/.test(agent) ||
      (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
    return apple && !/CriOS|FxiOS|EdgiOS/.test(agent);
  }

  // 홈 화면에 추가한 앱으로 열렸는지(iPad Safari: navigator.standalone, 그 밖: display-mode)
  function isHomeScreenApp() {
    if (window.navigator.standalone === true) return true;
    return Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }

  // 받침이 있으면(ㄹ 받침 제외) "으로", 아니면 "로"
  function toParticle(word) {
    const last = word.charCodeAt(word.length - 1);
    if (last < 0xAC00 || last > 0xD7A3) return "(으)로";
    const final = (last - 0xAC00) % 28;
    return final === 0 || final === 8 ? "로" : "으로";
  }

  // QR은 테마와 상관없이 흰 바탕(#fff)·검은 점(#000)·흰 여백 4칸으로 그린다(2026-12-11 보완).
  // 화면에 보일 크기에 맞춰 한 칸이 화면 점 정수 개가 되게 그려, 줄여 보이며 회색으로 뭉개지지 않게 한다.
  let shownQr = null;
  function drawQr(qr) {
    const quiet = 4;
    const cells = qr.size + quiet * 2;
    const ratio = window.devicePixelRatio || 1;
    const box = document.querySelector(".share-qr-box");
    const room = Math.min(box.clientWidth || 320, qr.version > 20 ? 960 : 420);
    const scale = Math.max(1, Math.floor(room * ratio / cells));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = (qr.size + quiet * 2) * scale;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#000000";
    qr.modules.forEach((row, y) => row.forEach((dark, x) => {
      if (dark) context.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
    }));
    shareQr.style.width = `${cells * scale / ratio}px`;
    return canvas.toDataURL("image/png");
  }

  // 화면 폭이 바뀌면(가로·세로 돌리기) 다시 그린다
  window.addEventListener("resize", () => {
    if (shownQr && !shareView.hidden) shareQr.src = drawQr(shownQr);
  });

  function showShare({ title, words }) {
    const { url, shareable } = ShareLink.buildUrl(window.location, { title, words });
    sharePayload = { title, words, url };
    document.querySelector("#share-summary").textContent = `'${title}' · 단어 ${words.length}개`;
    document.querySelector("#share-note").textContent = shareable ? "" :
      "지금은 이 컴퓨터의 파일로 열려 있어서 이 링크는 다른 기기에서 열리지 않아요. 인터넷 주소의 앱에서 만들어 주세요.";
    const qr = QRCode.create(url);
    const qrNote = document.querySelector("#share-qr-note");
    shownQr = qr;
    if (qr) {
      shareQr.hidden = false;
      qrNote.textContent = qr.version > 30
        ? "QR이 촘촘해요. 화면을 크게 해서 비추거나 링크로 보내 주세요."
        : "휴대폰·아이패드 카메라로 비추면 열려요. 그림을 길게 누르면 저장할 수 있어요.";
    } else {
      shareQr.removeAttribute("src");
      shareQr.hidden = true;
      qrNote.textContent = "단어가 많아 QR 하나에 담을 수 없어요. 링크로 보내 주세요.";
    }
    shareUrl.value = url;
    shareNative.hidden = typeof navigator.share !== "function";
    const body = `단어장 '${title}' (단어 ${words.length}개)\n아래 링크를 열면 WordStep에 추가할 수 있어요.\n\n${url}`;
    document.querySelector("#share-mail").href =
      `mailto:?subject=${encodeURIComponent(`단어장: ${title}`)}&body=${encodeURIComponent(body)}`;
    shareMessage.textContent = "";
    showView(shareView);
    // 상자 폭을 알 수 있게 화면을 연 뒤에 그린다
    if (qr) shareQr.src = drawQr(qr);
    shareTitle.focus();
  }

  makeLinkButton.addEventListener("click", () => {
    if (!linkDraft || linkDraft.errorCount) return;
    showShare(linkDraft);
  });
  shareNative.addEventListener("click", () => {
    if (!sharePayload || typeof navigator.share !== "function") return;
    navigator.share({
      title: `단어장: ${sharePayload.title}`,
      text: `단어장 '${sharePayload.title}' (단어 ${sharePayload.words.length}개)`,
      url: sharePayload.url
    }).catch(() => {});
  });
  // 글자를 복사한다. 클립보드를 못 쓰면 숨은 칸을 골라 복사를 시도하고, 그것도 안 되면 failText를 보여 준다
  function copyText(text, message, failText) {
    const copied = () => { message.textContent = "링크를 복사했어요"; };
    const fallback = () => {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.className = "visually-hidden";
      document.body.append(field);
      field.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {
        ok = false;
      }
      field.remove();
      message.textContent = ok ? "링크를 복사했어요" : failText;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(copied, fallback);
    else fallback();
  }

  document.querySelector("#share-copy").addEventListener("click", () => {
    copyText(shareUrl.value, shareMessage, "링크 칸을 길게 눌러 복사해 주세요");
  });
  document.querySelector("#share-back").addEventListener("click", () => {
    showView(editorView);
    makeLinkButton.focus();
  });

  function sameWords(left, right) {
    return left.length === right.length && left.every((word, index) =>
      word.english === right[index].english && word.korean === right[index].korean);
  }

  // 받은 단어장 이름이 겹치면 "이름 (2)"처럼 바꾼다
  function freeTitle(title, existing) {
    const taken = new Set(existing.map(book => book.title.toLowerCase()).concat(Wordbook.exampleTitle.toLowerCase()));
    if (!taken.has(title.toLowerCase())) return title;
    for (let number = 2; ; number += 1) {
      const suffix = ` (${number})`;
      const base = Array.from(title).slice(0, Wordbook.titleLimit - suffix.length).join("").trim();
      if (!taken.has(`${base}${suffix}`.toLowerCase())) return `${base}${suffix}`;
    }
  }

  // 링크 글자를 읽어 받기 화면을 연다. 읽을 수 없으면 알림 문구를 돌려준다
  // fromAddress: 링크·QR로 열린 주소(true)인지, 홈에서 붙여 넣은 링크(false)인지
  function openImport(text, fromAddress = false) {
    const payload = ShareLink.decode(text);
    if (!payload) return "링크를 읽을 수 없어요. 링크가 잘렸을 수 있으니 받은 링크 전체를 다시 열어 주세요.";
    const loaded = Wordbook.loadWordbooks(storage);
    if (loaded.status === "unavailable") return storageError;
    books = loaded.wordbooks;
    const checked = Wordbook.validateWordbook(payload.title, Wordbook.formatWordLines(payload.words), [], null);
    if (checked.errorCount || checked.words.length !== payload.words.length) {
      return "링크 안의 단어장에 문제가 있어 추가할 수 없어요. 보낸 사람에게 다시 만들어 달라고 해 주세요.";
    }
    const title = freeTitle(checked.title, books);
    const duplicate = books.find(book => sameWords(book.words, checked.words)) || null;
    pendingImport = { title, words: checked.words };
    document.querySelector("#import-question").textContent =
      `이 단어 ${checked.words.length}개를 단어장 '${title}'${toParticle(title)} 추가할까요?`;
    const notes = [];
    if (duplicate) notes.push(`이미 같은 단어로 된 단어장 '${duplicate.title}'이 있어요. 이 링크를 전에 받았을 수 있어요.`);
    if (title !== checked.title) notes.push(`같은 이름의 단어장이 있어서 '${title}'(이)라는 이름으로 추가해요.`);
    importNotice.textContent = notes.join(" ");
    importNotice.hidden = !notes.length;
    // 홈 화면 앱은 브라우저(Safari 등)와 저장소가 따로라, 브라우저로 열렸으면 홈 화면 앱에 옮겨 받는 방법을 알려 준다
    const inBrowser = fromAddress && !isHomeScreenApp();
    importLink = inBrowser ? `${window.location.href.split("#")[0]}#${text.slice(text.indexOf(ShareLink.prefix))}` : "";
    importAppBox.hidden = !inBrowser;
    importCopyMessage.textContent = "";
    const here = inBrowser ? `여기(${isAppleSafari() ? "Safari" : "이 브라우저"})에 추가하기` : "추가하기";
    importConfirm.textContent = duplicate ? `그래도 ${here}` : here;
    document.querySelector("#import-words").replaceChildren(...checked.words.map(({ english, korean }) => {
      const item = document.createElement("li");
      const word = document.createElement("span");
      word.lang = "en";
      word.className = "import-english";
      word.textContent = english;
      item.append(word, ` — ${korean}`);
      return item;
    }));
    importMessage.textContent = "";
    showView(importView);
    importTitle.focus();
    return "";
  }

  importConfirm.addEventListener("click", () => {
    if (!pendingImport) return;
    const loaded = Wordbook.loadWordbooks(storage);
    if (loaded.status === "unavailable") {
      importMessage.textContent = storageError;
      return;
    }
    const title = freeTitle(pendingImport.title, loaded.wordbooks);
    const draft = { title, words: pendingImport.words, learnerId: learnerData.currentId || null };
    if (!Wordbook.saveWordbooks(storage, Wordbook.updateWordbook(loaded.wordbooks, draft))) {
      importMessage.textContent = storageError;
      return;
    }
    pendingImport = null;
    showHome();
    homeMessage.textContent = `'${title}' 단어장을 추가했어요`;
  });
  document.querySelector("#import-cancel").addEventListener("click", () => {
    pendingImport = null;
    showHome();
  });

  document.querySelector("#receive-link-start").addEventListener("click", () => {
    receiveForm.hidden = false;
    receiveMessage.textContent = "";
    receiveText.focus();
  });
  document.querySelector("#import-copy-link").addEventListener("click", () => {
    if (importLink) copyText(importLink, importCopyMessage, "복사가 안 돼요. 받은 메일·문자의 링크를 길게 눌러 복사해 주세요");
  });
  document.querySelector("#receive-link-paste").addEventListener("click", () => {
    const failed = () => {
      receiveMessage.textContent = "붙여넣기가 안 돼요. 위 칸을 길게 눌러 '붙여넣기'를 골라 주세요";
      receiveText.focus();
    };
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      failed();
      return;
    }
    navigator.clipboard.readText().then(text => {
      if (!text) {
        failed();
        return;
      }
      receiveText.value = text;
      receiveMessage.textContent = "붙여 넣었어요. '열기'를 눌러 주세요";
    }, failed);
  });
  document.querySelector("#receive-link-cancel").addEventListener("click", () => {
    receiveForm.hidden = true;
    receiveText.value = "";
  });
  receiveForm.addEventListener("submit", event => {
    event.preventDefault();
    const problem = openImport(receiveText.value);
    if (problem) {
      receiveMessage.textContent = problem;
      return;
    }
    receiveText.value = "";
    receiveForm.hidden = true;
  });

  // 주소에 단어장 링크(#wb=…)가 있으면 받기 화면을 연다. 새로고침 때 다시 묻지 않게 주소에서 지운다
  function checkLinkInAddress() {
    const hash = window.location.hash;
    if (hash.indexOf(ShareLink.prefix) === -1) return;
    try {
      history.replaceState(null, "", window.location.href.split("#")[0]);
    } catch (error) {
      // 주소를 못 지워도 받기는 계속한다
    }
    const problem = openImport(hash, true);
    if (problem) {
      showHome();
      homeMessage.textContent = problem;
    }
  }
  window.addEventListener("hashchange", checkLinkInAddress);
  // ---------- 단어장 링크·QR 끝 ----------

  showHome();
  checkLinkInAddress();
})();
