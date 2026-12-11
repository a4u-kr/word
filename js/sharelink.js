// 단어장 링크(2026-12-11): 단어장 이름과 단어를 주소의 # 뒤에 줄여서 담는다. 서버로 보내지 않는다.
// 모양: <앱 주소>#wb=<글자들>. 글자들은 주소에 그대로 쓸 수 있는 64가지(A-Z a-z 0-9 - _)뿐이다.
// 한 글자(기호 하나)가 6비트이고, 자주 쓰는 글자는 기호 1개, 한글 한 글자는 기호 3개로 담는다.
// 끝의 기호 2개는 확인 값이라, 링크가 잘리거나 바뀌면 받는 쪽에서 알아챈다.
const ShareLink = (() => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const prefix = "wb=";
  const FORMAT = 1;
  // 기호 0~25: a~z, 26: 띄어쓰기, 27: 영어/뜻 사이, 28: 단어 사이, 29~38: 0~9,
  // 39~45: - ' . , ( ) ~, 46: 다음 글자 대문자, 47: 그 밖의 글자(기호 3개 = 18비트 글자 번호), 48~63: 한글 음절
  const direct = "-'.,()~";
  const FIELD = 27;
  const RECORD = 28;
  const UPPER = 46;
  const OTHER = 47;
  const HANGUL = 48;

  function pushChar(out, char) {
    const code = char.charCodeAt(0);
    if (char >= "a" && char <= "z") out.push(code - 97);
    else if (char >= "A" && char <= "Z") out.push(UPPER, code - 65);
    else if (char === " ") out.push(26);
    else if (char >= "0" && char <= "9") out.push(29 + code - 48);
    else if (direct.indexOf(char) !== -1) out.push(39 + direct.indexOf(char));
    else if (code >= 0xAC00 && code <= 0xD7A3) {
      const index = code - 0xAC00;
      out.push(HANGUL + (index >> 12), (index >> 6) & 63, index & 63);
    } else {
      out.push(OTHER, (code >> 12) & 63, (code >> 6) & 63, code & 63);
    }
  }

  function pushText(out, text) {
    // UTF-16 단위로 담는다(드문 글자도 두 단위로 그대로 돌아온다)
    for (let i = 0; i < text.length; i += 1) pushChar(out, text[i]);
  }

  function checksum(symbols) {
    let value = 0x2D1;
    for (const symbol of symbols) value = ((value * 31) + symbol + 7) % 4093;
    return [value >> 6, value & 63];
  }

  // { title, words: [{ english, korean }] } → "#" 뒤에 붙일 글자(맨 앞 "wb=" 포함)
  function encode({ title, words }) {
    const symbols = [FORMAT];
    pushText(symbols, title.normalize("NFC"));
    for (const { english, korean } of words) {
      symbols.push(RECORD);
      pushText(symbols, english.normalize("NFC"));
      symbols.push(FIELD);
      pushText(symbols, korean.normalize("NFC"));
    }
    return prefix + symbols.concat(checksum(symbols)).map(symbol => alphabet[symbol]).join("");
  }

  // 링크·주소·"#wb=…"·"wb=…" 어느 것을 받아도 된다. 읽을 수 없으면 null
  function decode(input) {
    if (typeof input !== "string") return null;
    const start = input.indexOf(prefix);
    if (start === -1) return null;
    const body = input.slice(start + prefix.length).replace(/[\s>]+$/, "").split(/[&#\s]/)[0];
    const symbols = [];
    for (const char of body) {
      const value = alphabet.indexOf(char);
      if (value === -1) return null;
      symbols.push(value);
    }
    if (symbols.length < 3) return null;
    const content = symbols.slice(0, -2);
    const check = checksum(content);
    if (check[0] !== symbols[symbols.length - 2] || check[1] !== symbols[symbols.length - 1]) return null;
    if (content[0] !== FORMAT) return null;
    const fields = [""];
    let upper = false;
    for (let i = 1; i < content.length; i += 1) {
      const symbol = content[i];
      if (upper && symbol > 25) return null;
      if (symbol <= 25) {
        fields[fields.length - 1] += String.fromCharCode((upper ? 65 : 97) + symbol);
        upper = false;
      } else if (symbol === 26) fields[fields.length - 1] += " ";
      else if (symbol === FIELD || symbol === RECORD) fields.push(symbol === FIELD ? "\u0000F" : "\u0000R");
      else if (symbol <= 38) fields[fields.length - 1] += String(symbol - 29);
      else if (symbol <= 45) fields[fields.length - 1] += direct[symbol - 39];
      else if (symbol === UPPER) upper = true;
      else if (symbol === OTHER) {
        if (i + 3 > content.length - 1) return null;
        const code = (content[i + 1] << 12) | (content[i + 2] << 6) | content[i + 3];
        // 조절 문자(줄바꿈 등)와 범위 밖 번호는 받지 않는다
        if (code < 0x20 || code > 0xFFFF) return null;
        fields[fields.length - 1] += String.fromCharCode(code);
        i += 3;
      } else {
        if (i + 2 > content.length - 1) return null;
        const index = ((symbol - HANGUL) << 12) | (content[i + 1] << 6) | content[i + 2];
        if (index > 0xD7A3 - 0xAC00) return null;
        fields[fields.length - 1] += String.fromCharCode(0xAC00 + index);
        i += 2;
      }
    }
    if (upper) return null;
    // fields: [제목, "\0R", 영어, "\0F", 뜻, "\0R", ...] 모양을 단어 목록으로 바꾼다
    const title = fields[0];
    const words = [];
    let current = null;
    for (let i = 1; i < fields.length; i += 1) {
      const marker = fields[i].slice(0, 2);
      const text = fields[i].slice(2);
      if (marker === "\u0000R") {
        current = { english: text, korean: null };
        words.push(current);
      } else if (marker === "\u0000F" && current && current.korean === null) {
        current.korean = text;
      } else {
        return null;
      }
    }
    if (words.some(word => word.korean === null)) return null;
    return { title, words };
  }

  // 받는 쪽에 보여 줄 링크. 인터넷 주소(http·https)에서만 남에게 보낼 수 있다
  function buildUrl(location, payload) {
    const base = location.href.split("#")[0];
    return { url: `${base}#${encode(payload)}`, shareable: location.protocol === "https:" || location.protocol === "http:" };
  }

  return { encode, decode, buildUrl, prefix };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = ShareLink;
}
