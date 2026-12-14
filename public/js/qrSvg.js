// Lightweight ISO/IEC 18004 Byte-mode QR Code SVG & Matrix generator (Versions 1-6, EC Level M/L)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Single-block EC Level L versions 1..6 (handles up to 134 UTF-8 bytes cleanly)
const QR_VERSIONS = [
  { ver: 1, total: 26, data: 19, ec: 7, blocks: 1, align: [] },
  { ver: 2, total: 44, data: 34, ec: 10, blocks: 1, align: [6, 18] },
  { ver: 3, total: 70, data: 55, ec: 15, blocks: 1, align: [6, 22] },
  { ver: 4, total: 100, data: 80, ec: 20, blocks: 1, align: [6, 26] },
  { ver: 5, total: 134, data: 108, ec: 26, blocks: 1, align: [6, 30] },
  { ver: 6, total: 172, data: 136, ec: 18, blocks: 2, align: [6, 34] }
];

function placeFinder(grid, res, r0, c0) {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      res[r][c] = 1;
      const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const val =
        inBox &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      grid[r][c] = val ? 1 : 0;
    }
  }
}

function placeAlign(grid, res, cr, cc) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      res[cr + dr][cc + dc] = 1;
      grid[cr + dr][cc + dc] =
        Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0) ? 1 : 0;
    }
  }
}

function bchFormat(fmt5) {
  let d = fmt5 << 10;
  const g = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((d >> i) & 1) d ^= g << (i - 10);
  }
  return ((fmt5 << 10) | d) ^ 0x5412;
}

function applyMaskAndFormat(grid, res, maskId) {
  const n = grid.length;
  const out = grid.map((row) => row.slice());
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (res[r][c]) continue;
      let inv = false;
      if (maskId === 0) inv = (r + c) % 2 === 0;
      else if (maskId === 1) inv = r % 2 === 0;
      else if (maskId === 2) inv = c % 3 === 0;
      else if (maskId === 3) inv = (r + c) % 3 === 0;
      else if (maskId === 4) inv = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      else if (maskId === 5) inv = ((r * c) % 2) + ((r * c) % 3) === 0;
      else if (maskId === 6) inv = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      else inv = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      if (inv) out[r][c] ^= 1;
    }
  }
  // EC Level L = 01, Mask = maskId (3 bits)
  const fmt = bchFormat((0b01 << 3) | maskId);
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1;
    if (i < 6) out[8][i] = bit;
    else if (i < 8) out[8][i + 1] = bit;
    else out[8][n - 15 + i] = bit;

    if (i < 8) out[n - 1 - i][8] = bit;
    else if (i === 8) out[7][8] = bit;
    else out[14 - i][8] = bit;
  }
  out[n - 8][8] = 1;
  return out;
}

function penaltyScore(mat) {
  const n = mat.length;
  let score = 0;
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (mat[r][c] === mat[r][c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (mat[r][c] === mat[r - 1][c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
  }
  return score;
}

export function buildQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || "https://ceriahomes.com"));
  const spec = QR_VERSIONS.find((v) => bytes.length + 2 <= v.data) || QR_VERSIONS[QR_VERSIONS.length - 1];
  const clipped = bytes.slice(0, spec.data - 2);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(clipped.length, 8);
  for (const b of clipped) pushBits(b, 8);
  const capBits = spec.data * 8;
  pushBits(0, Math.min(4, capBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const pads = [0xec, 0x11];
  let pi = 0;
  while (bits.length < capBits) {
    pushBits(pads[pi++ % 2], 8);
  }
  const dataBytes = new Uint8Array(spec.data);
  for (let i = 0; i < spec.data; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    dataBytes[i] = v;
  }

  let codewords = [];
  if (spec.blocks === 1) {
    const ec = rsEncode(dataBytes, spec.ec);
    codewords = [...dataBytes, ...ec];
  } else {
    const half = spec.data / 2;
    const d1 = dataBytes.slice(0, half);
    const d2 = dataBytes.slice(half);
    const e1 = rsEncode(d1, spec.ec);
    const e2 = rsEncode(d2, spec.ec);
    for (let i = 0; i < half; i++) {
      codewords.push(d1[i], d2[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      codewords.push(e1[i], e2[i]);
    }
  }

  const size = 17 + spec.ver * 4;
  const grid = Array.from({ length: size }, () => new Array(size).fill(0));
  const res = Array.from({ length: size }, () => new Array(size).fill(0));

  placeFinder(grid, res, 0, 0);
  placeFinder(grid, res, 0, size - 7);
  placeFinder(grid, res, size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    res[6][i] = 1;
    res[i][6] = 1;
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  if (spec.align.length >= 2) {
    for (const r of spec.align) {
      for (const c of spec.align) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        placeAlign(grid, res, r, c);
      }
    }
  }

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i < size) {
      res[8][i] = 1;
      res[i][8] = 1;
      if (i < 8) {
        res[8][size - 1 - i] = 1;
        res[size - 1 - i][8] = 1;
      }
    }
  }
  res[size - 8][8] = 1;
  grid[size - 8][8] = 1;

  const stream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) stream.push((cw >> b) & 1);
  }
  let bitIdx = 0;
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = right + dc;
        if (!res[r][c]) {
          grid[r][c] = bitIdx < stream.length ? stream[bitIdx++] : 0;
        }
      }
    }
    up = !up;
  }

  let best = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const cand = applyMaskAndFormat(grid, res, m);
    const s = penaltyScore(cand);
    if (s < bestScore) {
      bestScore = s;
      best = cand;
    }
  }
  return best;
}

export function qrSvgMarkup(text, { size = 120, fg = "#0d261b", bg = "#ffffff", quiet = 2 } = {}) {
  const mat = buildQrMatrix(text);
  const n = mat.length;
  const total = n + quiet * 2;
  let paths = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c]) {
        paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
}
