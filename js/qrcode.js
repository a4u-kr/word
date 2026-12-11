// QR 코드 그리기(2026-12-11, 단어장 링크·QR). 외부 라이브러리 없이 QR 표준(ISO/IEC 18004)대로 만든다.
// 바이트 모드, 오류 정정 L(화면에 띄워 읽는 용도라 가장 작은 크기), 버전 1~40 자동 선택.
// 쓰는 곳: QRCode.create(text) → { version, size, modules: 참/거짓 2차원 배열(true = 검은 칸) }
const QRCode = (() => {
  // 버전별(1~40) 오류 정정 L의 블록당 정정 코드어 수와 블록 수(표준 표 13~22)
  const ECC_PER_BLOCK_L = [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28,
    28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  const BLOCKS_L = [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8,
    8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  const FORMAT_L = 1;

  // 데이터·정정 코드어가 들어갈 칸 수(기능 패턴 제외)
  function rawDataModules(version) {
    let result = (16 * version + 128) * version + 64;
    if (version >= 2) {
      const numAlign = Math.floor(version / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (version >= 7) result -= 36;
    }
    return result;
  }

  function dataCodewords(version) {
    return Math.floor(rawDataModules(version) / 8) - ECC_PER_BLOCK_L[version] * BLOCKS_L[version];
  }

  // 바이트 모드로 담을 수 있는 최대 바이트 수
  function byteCapacity(version) {
    const countBits = version <= 9 ? 8 : 16;
    return Math.floor((dataCodewords(version) * 8 - 4 - countBits) / 8);
  }

  function alignmentPositions(version) {
    if (version === 1) return [];
    const size = version * 4 + 17;
    const numAlign = Math.floor(version / 7) + 2;
    const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  // GF(256) 곱셈(다항식 0x11D)
  function gfMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i -= 1) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    const result = [];
    for (let i = 0; i < degree - 1; i += 1) result.push(0);
    result.push(1);
    let root = 1;
    for (let i = 0; i < degree; i += 1) {
      for (let j = 0; j < result.length; j += 1) {
        result[j] = gfMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMultiply(root, 0x02);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    const result = divisor.map(() => 0);
    for (const value of data) {
      const factor = value ^ result.shift();
      result.push(0);
      for (let i = 0; i < result.length; i += 1) result[i] ^= gfMultiply(divisor[i], factor);
    }
    return result;
  }

  // 형식 정보 15비트(오류 정정 수준 + 마스크, BCH + XOR 0x5412)
  function formatBits(mask) {
    const data = (FORMAT_L << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }

  // 버전 정보 18비트(버전 7 이상)
  function versionBits(version) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    return (version << 12) | rem;
  }

  const bit = (value, index) => ((value >>> index) & 1) !== 0;

  function utf8Bytes(text) {
    const bytes = [];
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xC0 | (code >> 6), 0x80 | (code & 63));
      else if (code < 0x10000) bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
      else bytes.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    }
    return bytes;
  }

  function encodeData(bytes, version) {
    const bits = [];
    const append = (value, length) => {
      for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
    };
    append(0x4, 4);
    append(bytes.length, version <= 9 ? 8 : 16);
    for (const value of bytes) append(value, 8);
    const capacityBits = dataCodewords(version) * 8;
    append(0, Math.min(4, capacityBits - bits.length));
    append(0, (8 - bits.length % 8) % 8);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let j = 0; j < 8; j += 1) value = (value << 1) | bits[i + j];
      codewords.push(value);
    }
    for (let pad = 0xEC; codewords.length < dataCodewords(version); pad ^= 0xEC ^ 0x11) codewords.push(pad);
    return codewords;
  }

  function addEccAndInterleave(data, version) {
    const numBlocks = BLOCKS_L[version];
    const blockEccLen = ECC_PER_BLOCK_L[version];
    const rawCodewords = Math.floor(rawDataModules(version) / 8);
    const numShortBlocks = numBlocks - rawCodewords % numBlocks;
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const divisor = rsDivisor(blockEccLen);
    const blocks = [];
    for (let i = 0, k = 0; i < numBlocks; i += 1) {
      const length = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      const block = data.slice(k, k + length);
      k += length;
      const ecc = rsRemainder(block, divisor);
      if (i < numShortBlocks) block.push(0);
      blocks.push(block.concat(ecc));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i += 1) {
      for (let j = 0; j < blocks.length; j += 1) {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(blocks[j][i]);
      }
    }
    return result;
  }

  function maskApplies(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return x * y % 2 + x * y % 3 === 0;
      case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
      default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
  }

  function grid(size, value) {
    return Array.from({ length: size }, () => Array.from({ length: size }, () => value));
  }

  // 기능 패턴(찾기·타이밍·정렬·형식·버전)을 그린 판을 만든다
  function functionPatterns(version) {
    const size = version * 4 + 17;
    const modules = grid(size, false);
    const isFunction = grid(size, false);
    const set = (x, y, dark) => {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    };
    for (let i = 0; i < size; i += 1) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4);
        }
      }
    }
    const positions = alignmentPositions(version);
    const last = positions.length - 1;
    positions.forEach((px, i) => positions.forEach((py, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) set(px + dx, py + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }));
    drawFormat(set, size, 0);
    if (version >= 7) {
      const bits = versionBits(version);
      for (let i = 0; i < 18; i += 1) {
        const a = size - 11 + i % 3;
        const b = Math.floor(i / 3);
        set(a, b, bit(bits, i));
        set(b, a, bit(bits, i));
      }
    }
    return { size, modules, isFunction };
  }

  function drawFormat(set, size, mask) {
    const bits = formatBits(mask);
    for (let i = 0; i <= 5; i += 1) set(8, i, bit(bits, i));
    set(8, 7, bit(bits, 6));
    set(8, 8, bit(bits, 7));
    set(7, 8, bit(bits, 8));
    for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(bits, i));
    for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, bit(bits, i));
    for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, bit(bits, i));
    set(8, size - 8, true);
  }

  function drawCodewords(board, codewords) {
    const { size, modules, isFunction } = board;
    let index = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert += 1) {
        for (let j = 0; j < 2; j += 1) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && index < codewords.length * 8) {
            modules[y][x] = bit(codewords[index >>> 3], 7 - (index & 7));
            index += 1;
          }
        }
      }
    }
  }

  // 마스크 점수(표준 규칙 1~4). 낮을수록 읽기 쉽다
  function penalty(modules) {
    const size = modules.length;
    let score = 0;
    const lines = [];
    for (let y = 0; y < size; y += 1) lines.push(modules[y]);
    for (let x = 0; x < size; x += 1) lines.push(modules.map(row => row[x]));
    const finderLike = [true, false, true, true, true, false, true];
    for (const line of lines) {
      let run = 1;
      for (let i = 1; i <= size; i += 1) {
        if (i < size && line[i] === line[i - 1]) {
          run += 1;
        } else {
          if (run >= 5) score += 3 + run - 5;
          run = 1;
        }
      }
      for (let i = 0; i + 7 <= size; i += 1) {
        if (!finderLike.every((value, k) => line[i + k] === value)) continue;
        const lightBefore = i >= 4 && [1, 2, 3, 4].every(k => !line[i - k]);
        const lightAfter = i + 11 <= size && [7, 8, 9, 10].every(k => !line[i + k]);
        if (lightBefore || lightAfter) score += 40;
      }
    }
    let dark = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (modules[y][x]) dark += 1;
        if (x + 1 < size && y + 1 < size) {
          const value = modules[y][x];
          if (modules[y][x + 1] === value && modules[y + 1][x] === value && modules[y + 1][x + 1] === value) score += 3;
        }
      }
    }
    const total = size * size;
    score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
    return score;
  }

  function versionFor(byteLength) {
    for (let version = 1; version <= 40; version += 1) {
      if (byteLength <= byteCapacity(version)) return version;
    }
    return 0;
  }

  // 글자를 QR로 만든다. 너무 길면 null
  function create(text) {
    const bytes = utf8Bytes(text);
    const version = versionFor(bytes.length);
    if (!version) return null;
    const codewords = addEccAndInterleave(encodeData(bytes, version), version);
    let best = null;
    for (let mask = 0; mask < 8; mask += 1) {
      const board = functionPatterns(version);
      drawCodewords(board, codewords);
      const { size, modules, isFunction } = board;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (!isFunction[y][x] && maskApplies(mask, x, y)) modules[y][x] = !modules[y][x];
        }
      }
      drawFormat((x, y, dark) => { modules[y][x] = dark; }, size, mask);
      const score = penalty(modules);
      if (!best || score < best.score) best = { score, mask, modules, size };
    }
    return { version, size: best.size, mask: best.mask, modules: best.modules };
  }

  return {
    create, byteCapacity, versionFor,
    // 시험용(표준 값과 대조)
    internals: { rsDivisor, rsRemainder, formatBits, versionBits, alignmentPositions, dataCodewords, maskApplies, functionPatterns }
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = QRCode;
}
