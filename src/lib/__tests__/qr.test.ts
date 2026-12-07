import { describe, expect, it } from "vitest";
import { alignmentPositions, dataCodewords, encodeQrText, formatBits, rsRemainder, versionBits, type Ecl } from "../qr";

describe("QR tables", () => {
  it("has the standard data capacities", () => {
    // Data codewords from the ISO table (byte capacity + 2 or 3 header bytes).
    expect([1, 2, 3, 4, 5, 6, 7].map((v) => dataCodewords(v, "L"))).toEqual([19, 34, 55, 80, 108, 136, 156]);
    expect([1, 2, 3, 4, 5].map((v) => dataCodewords(v, "M"))).toEqual([16, 28, 44, 64, 86]);
    expect(dataCodewords(10, "L")).toBe(274);
    expect(dataCodewords(20, "L")).toBe(861);
    expect(dataCodewords(40, "L")).toBe(2956);
    expect(dataCodewords(40, "M")).toBe(2334);
  });

  it("computes Reed-Solomon error correction (HELLO WORLD, 1-M)", () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it("matches the format and version information tables", () => {
    const bin = (n: number, len: number) => n.toString(2).padStart(len, "0");
    expect(bin(formatBits("L", 0), 15)).toBe("111011111000100");
    expect(bin(formatBits("L", 4), 15)).toBe("110011000101111");
    expect(bin(formatBits("M", 0), 15)).toBe("101010000010010");
    expect(bin(versionBits(7), 18)).toBe("000111110010010100");
    expect(alignmentPositions(2)).toEqual([6, 18]);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
  });
});

// Reads a code back the way a scanner would (format bits, unmask, zigzag,
// de-interleave, Reed-Solomon check), to catch placement mistakes.
function readBack(text: string) {
  const qr = encodeQrText(text)!;
  const { size, modules } = qr;
  const at = (x: number, y: number) => modules[y][x];

  let format = 0;
  for (let i = 0; i < 8; i++) format |= (at(size - 1 - i, 8) ? 1 : 0) << i;
  for (let i = 8; i < 15; i++) format |= (at(8, size - 15 + i) ? 1 : 0) << i;
  const ecl: Ecl = (format ^ 0x5412) >>> 13 === 1 ? "L" : "M";
  const mask = ((format ^ 0x5412) >>> 10) & 7;

  // Function modules, marked geometrically (not taken from the encoder).
  const fn = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const mark = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && (fn[y][x] = true);
  for (let i = 0; i < size; i++) (mark(6, i), mark(i, 6));
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) mark(x, y); // finder + format, top left
  for (let y = 0; y < 9; y++) for (let x = 0; x < 8; x++) (mark(size - 1 - x, y), mark(y, size - 1 - x)); // other two corners
  const align = alignmentPositions(qr.version);
  align.forEach((ax, i) =>
    align.forEach((ay, j) => {
      const n = align.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === n) || (i === n && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(ax + dx, ay + dy);
    })
  );
  if (qr.version >= 7) for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) (mark(size - 11 + a, b), mark(b, size - 11 + a));

  const masks = [
    (x: number, y: number) => (x + y) % 2 === 0,
    (_x: number, y: number) => y % 2 === 0,
    (x: number) => x % 3 === 0,
    (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const bits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fn[y][x]) bits.push(at(x, y) !== masks[mask](x, y) ? 1 : 0);
      }
    }
  }
  return { qr, ecl, mask, bits };
}

describe("encodeQrText", () => {
  it.each([
    ["kurz", "https://x/#3"],
    ["Version 7+", "https://playground.example/#daten=z." + "A".repeat(180)],
    ["mehrere Blöcke", "https://playground.example/#daten=z." + "Ab9_-".repeat(160)],
  ])("liest sich zurück (%s)", (_name, text) => {
    const { qr, ecl, mask, bits } = readBack(text);
    expect(ecl).toBe(qr.ecl);
    expect(mask).toBe(qr.mask);

    // Same block layout as the encoder, taken from the standard tables via dataCodewords.
    const total = Math.floor(bits.length / 8);
    const words = Array.from({ length: total }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
    const dataLen = dataCodewords(qr.version, qr.ecl);
    const ECC_BLOCKS = { L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8], M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16] };
    const numBlocks = ECC_BLOCKS[qr.ecl][qr.version];
    const eccLen = (total - dataLen) / numBlocks;
    const numShort = numBlocks - (total % numBlocks);
    const shortData = Math.floor(total / numBlocks) - eccLen;
    const blocks: number[][] = Array.from({ length: numBlocks }, () => []);
    let k = 0;
    for (let i = 0; i < shortData + 1; i++) {
      for (let b = 0; b < numBlocks; b++) if (i < shortData || b >= numShort) blocks[b].push(words[k++]);
    }
    const eccs: number[][] = Array.from({ length: numBlocks }, () => []);
    for (let i = 0; i < eccLen; i++) for (let b = 0; b < numBlocks; b++) eccs[b].push(words[k++]);
    blocks.forEach((block, b) => expect(rsRemainder(block, eccLen)).toEqual(eccs[b]));

    const data = blocks.flat();
    const bitStr = data.map((w) => w.toString(2).padStart(8, "0")).join("");
    expect(bitStr.slice(0, 4)).toBe("0100");
    const countBits = qr.version <= 9 ? 8 : 16;
    const len = parseInt(bitStr.slice(4, 4 + countBits), 2);
    const bytes = Array.from({ length: len }, (_, i) => parseInt(bitStr.slice(4 + countBits + i * 8, 12 + countBits + i * 8), 2));
    expect(new TextDecoder().decode(new Uint8Array(bytes))).toBe(text);
  });

  it("picks the smallest version and returns null when too long", () => {
    expect(encodeQrText("x")!.version).toBe(1);
    expect(encodeQrText("x")!.ecl).toBe("M");
    expect(encodeQrText("x".repeat(17))!.ecl).toBe("L"); // 17 bytes fill 1-L exactly
    expect(encodeQrText("x".repeat(18))!.version).toBe(2);
    expect(encodeQrText("x".repeat(2000), 30)).toBeNull();
    expect(encodeQrText("x".repeat(2000), 40)!.version).toBeGreaterThan(30);
  });
});
