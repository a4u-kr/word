// 보호자 비밀번호(번호 잠금)와 복구 코드. 화면(DOM)을 다루지 않는 순수 함수 모음.
// 주의: 이 잠금은 아이가 실수로 단어장을 바꾸지 않게 하는 "아이 방지용"이며 강한 보안이 아니다.
const Guardian = (() => {
  const key = "wordstep.guardian.v1";
  const corruptKey = `${key}.corrupt`;
  const MAX_FAILURES = 5;
  const LOCK_MS = 30000;
  const HASH_ROUNDS = 1000;
  // 헷갈리는 0·O·1·I를 뺀 32글자(256의 약수라 고르게 뽑힌다)
  const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const RECOVERY_LENGTH = 8;

  // ---------- SHA-256 (동기식 순수 JS. crypto.subtle은 file://·구형 iPad에서 막힐 수 있어 쓰지 않는다) ----------
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(text) {
    const bytes = [];
    for (let i = 0; i < text.length; i += 1) {
      let code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        const low = text.charCodeAt(i + 1);
        if (low >= 0xdc00 && low <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
          i += 1;
        }
      }
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
      } else if (code < 0x10000) {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
      } else {
        bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
      }
    }
    return bytes;
  }

  function sha256Hex(text) {
    const bytes = utf8Bytes(text);
    const bitLength = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    const high = Math.floor(bitLength / 0x100000000);
    for (const word of [high, bitLength >>> 0]) {
      bytes.push((word >>> 24) & 255, (word >>> 16) & 255, (word >>> 8) & 255, word & 255);
    }
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let t = 0; t < 16; t += 1) {
        const p = offset + t * 4;
        w[t] = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
      }
      for (let t = 16; t < 64; t += 1) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let t = 0; t < 64; t += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        hh = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0;
      h[1] = (h[1] + b) >>> 0;
      h[2] = (h[2] + c) >>> 0;
      h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0;
      h[5] = (h[5] + f) >>> 0;
      h[6] = (h[6] + g) >>> 0;
      h[7] = (h[7] + hh) >>> 0;
    }
    return h.map(value => value.toString(16).padStart(8, "0")).join("");
  }

  // 솔트를 섞고 여러 번 반복한 해시(아이 방지용, 강한 보안 아님)
  function hashSecret(salt, purpose, secret) {
    let value = sha256Hex(`${salt}:${purpose}:${secret}`);
    for (let round = 1; round < HASH_ROUNDS; round += 1) {
      value = sha256Hex(`${value}:${salt}`);
    }
    return value;
  }

  // ---------- 난수: crypto.getRandomValues를 쓰고, 없으면 Math.random으로 대체 ----------
  function defaultRandomBytes(count) {
    const cryptoObject = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
    if (cryptoObject && typeof cryptoObject.getRandomValues === "function") {
      return Array.from(cryptoObject.getRandomValues(new Uint8Array(count)));
    }
    const bytes = [];
    for (let i = 0; i < count; i += 1) bytes.push(Math.floor(Math.random() * 256));
    return bytes;
  }

  function makeSalt(randomBytes) {
    return randomBytes(16).map(byte => (byte & 255).toString(16).padStart(2, "0")).join("");
  }

  function makeRecoveryCode(randomBytes) {
    return randomBytes(RECOVERY_LENGTH).map(byte => RECOVERY_ALPHABET[(byte & 255) % RECOVERY_ALPHABET.length]).join("");
  }

  function formatRecoveryCode(code) {
    return `${code.slice(0, 4)}-${code.slice(4)}`;
  }

  // 대소문자·하이픈·공백을 무시한다
  function normalizeRecoveryCode(code) {
    return String(code == null ? "" : code).toUpperCase().replace(/[\s-]/g, "");
  }

  // ---------- 검증 ----------
  function validatePin(text) {
    const pin = String(text == null ? "" : text).trim();
    if (!pin) return { ok: false, error: "비밀번호를 입력해 주세요" };
    if (!/^[0-9]+$/.test(pin)) return { ok: false, error: "비밀번호는 숫자만 쓸 수 있어요" };
    if (pin.length < 4) return { ok: false, error: "비밀번호는 4자리 이상이어야 해요" };
    if (pin.length > 6) return { ok: false, error: "비밀번호는 6자리까지 쓸 수 있어요" };
    return { ok: true, pin };
  }

  const isHex = (value, length) => typeof value === "string" && value.length === length && /^[0-9a-f]+$/.test(value);

  function isData(data) {
    return Boolean(data) && typeof data === "object" && !Array.isArray(data) &&
      data.version === 1 && isHex(data.salt, 32) && isHex(data.pinHash, 64) && isHex(data.recoveryHash, 64) &&
      Number.isInteger(data.failures) && data.failures >= 0 &&
      (data.lockedUntil === null || (typeof data.lockedUntil === "number" && Number.isFinite(data.lockedUntil))) &&
      typeof data.createdAt === "string" && data.createdAt.length > 0;
  }

  function isConfigured(data) {
    return isData(data);
  }

  function lockState(data, now) {
    if (data.lockedUntil !== null && now < data.lockedUntil) {
      return { locked: true, remainingSeconds: Math.ceil((data.lockedUntil - now) / 1000) };
    }
    return { locked: false, remainingSeconds: 0 };
  }

  // 잠금 시간이 지났으면 잠금과 실패 횟수를 풀어 준다
  function releaseExpiredLock(data, now) {
    return data.lockedUntil !== null && now >= data.lockedUntil
      ? { ...data, failures: 0, lockedUntil: null }
      : data;
  }

  function recordFailure(data, now) {
    const failures = data.failures + 1;
    if (failures >= MAX_FAILURES) {
      return { ...data, failures, lockedUntil: now + LOCK_MS };
    }
    return { ...data, failures };
  }

  function failureResult(data, now) {
    const next = recordFailure(data, now);
    const lock = lockState(next, now);
    return {
      ok: false,
      data: next,
      locked: lock.locked,
      remainingSeconds: lock.remainingSeconds,
      remainingAttempts: lock.locked ? 0 : MAX_FAILURES - next.failures
    };
  }

  // ---------- 설정·확인·복구 ----------
  function setup(data, pin, now = Date.now(), randomBytes = defaultRandomBytes) {
    const checked = validatePin(pin);
    if (!checked.ok) return { error: checked.error, data };
    const salt = makeSalt(randomBytes);
    const recoveryCode = makeRecoveryCode(randomBytes);
    return {
      data: {
        version: 1,
        salt,
        pinHash: hashSecret(salt, "pin", checked.pin),
        recoveryHash: hashSecret(salt, "recovery", recoveryCode),
        failures: 0,
        lockedUntil: null,
        createdAt: new Date(now).toISOString()
      },
      recoveryCode: formatRecoveryCode(recoveryCode)
    };
  }

  function verify(data, pin, now = Date.now()) {
    if (!isConfigured(data)) {
      return { ok: false, data, locked: false, remainingSeconds: 0, error: "보호자 비밀번호가 설정되지 않았어요" };
    }
    const lock = lockState(data, now);
    if (lock.locked) return { ok: false, data, locked: true, remainingSeconds: lock.remainingSeconds, remainingAttempts: 0 };
    const current = releaseExpiredLock(data, now);
    const entered = String(pin == null ? "" : pin).trim();
    if (hashSecret(current.salt, "pin", entered) === current.pinHash) {
      return { ok: true, data: { ...current, failures: 0, lockedUntil: null }, locked: false, remainingSeconds: 0 };
    }
    return failureResult(current, now);
  }

  function recover(data, code, newPin, now = Date.now(), randomBytes = defaultRandomBytes) {
    if (!isConfigured(data)) {
      return { ok: false, data, locked: false, remainingSeconds: 0, error: "보호자 비밀번호가 설정되지 않았어요" };
    }
    const lock = lockState(data, now);
    if (lock.locked) return { ok: false, data, locked: true, remainingSeconds: lock.remainingSeconds, remainingAttempts: 0 };
    const checked = validatePin(newPin);
    if (!checked.ok) return { ok: false, data, locked: false, remainingSeconds: 0, error: checked.error };
    const current = releaseExpiredLock(data, now);
    if (hashSecret(current.salt, "recovery", normalizeRecoveryCode(code)) !== current.recoveryHash) {
      return failureResult(current, now);
    }
    const created = setup(null, checked.pin, now, randomBytes);
    return {
      ok: true,
      data: { ...created.data, createdAt: current.createdAt },
      recoveryCode: created.recoveryCode,
      locked: false,
      remainingSeconds: 0
    };
  }

  // ---------- 저장 (다른 저장소 모듈과 같은 방식) ----------
  function parseData(raw) {
    try {
      const data = JSON.parse(raw);
      return isData(data) ? data : null;
    } catch {
      return null;
    }
  }

  // data가 null이면 "미설정"
  function loadGuardian(storage) {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      return { status: "unavailable", data: null };
    }
    if (raw === null) return { status: "ok", data: null };
    const data = parseData(raw);
    if (data) return { status: "ok", data };
    try {
      storage.setItem(corruptKey, raw);
    } catch {
      return { status: "corrupt", data: null, backupFailed: true };
    }
    return { status: "corrupt", data: null };
  }

  function saveGuardian(storage, data) {
    try {
      if (!isData(data)) return false;
      const serialized = JSON.stringify({
        version: 1,
        salt: data.salt,
        pinHash: data.pinHash,
        recoveryHash: data.recoveryHash,
        failures: data.failures,
        lockedUntil: data.lockedUntil,
        createdAt: data.createdAt
      });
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

  return {
    KEY: key, MAX_FAILURES, LOCK_MS, RECOVERY_ALPHABET,
    isConfigured, validatePin, setup, verify, recover, loadGuardian, saveGuardian,
    formatRecoveryCode, normalizeRecoveryCode, sha256Hex
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Guardian;
}
