const test = require("node:test");
const assert = require("node:assert/strict");
const {
  convertAll,
  buildSteps,
  formatBinaryGrouped,
} = require("../converter.js");

test("converts standard integers across all four bases", () => {
  const res = convertAll("42", 10);
  assert.equal(res.empty, false);
  assert.equal(res.values[2], "101010");
  assert.equal(res.values[8], "52");
  assert.equal(res.values[10], "42");
  assert.equal(res.values[16], "2A");
  assert.equal(res.bitMetadata.bitLength, 6);
  assert.equal(res.bitMetadata.byteLength, 1);
});

test("converts from binary, octal, and hex with optional prefixes", () => {
  assert.equal(convertAll("0b11111111", 2).values[10], "255");
  assert.equal(convertAll("0o377", 8).values[16], "FF");
  assert.equal(convertAll("0xdead_beef", 16).values[10], "3735928559");
});

test("handles negative numbers and two's complement widths", () => {
  const res = convertAll("-42", 10);
  assert.equal(res.values[2], "-101010");
  assert.equal(res.values[8], "-52");
  assert.equal(res.values[16], "-2A");
  assert.equal(res.bitMetadata.twosComplement["8-bit"], "1101 0110");
});

test("handles arbitrary-precision BigInt beyond Number.MAX_SAFE_INTEGER", () => {
  const hugeHex = "1FFFFFFFFFFFFF01";
  const res = convertAll(hugeHex, 16);
  assert.equal(res.values[10], "2305843009213693697");
  assert.equal(convertAll(res.values[10], 10).values[16], hugeHex);
});

test("converts fractional numbers accurately", () => {
  const decToOther = convertAll("10.625", 10);
  assert.equal(decToOther.values[2], "1010.101");
  assert.equal(decToOther.values[8], "12.5");
  assert.equal(decToOther.values[16], "A.A");

  const binToDec = convertAll("1010.101", 2);
  assert.equal(binToDec.values[10], "10.625");
  assert.equal(binToDec.bitMetadata, null);
});

test("formats binary into 4-bit nibbles", () => {
  assert.equal(formatBinaryGrouped("101010"), "0010 1010");
  assert.equal(formatBinaryGrouped("-101010"), "-0010 1010");
});

test("rejects invalid digits for the selected base", () => {
  assert.throws(() => convertAll("102", 2), /Invalid character '2' for base 2/);
  assert.throws(() => convertAll("89", 8), /Invalid character '8' for base 8/);
  assert.throws(() => convertAll("12G", 16), /Invalid character 'G' for base 16/);
});

test("builds step-by-step explanations", () => {
  const steps = buildSteps("2A", 16, 2);
  assert.equal(steps.length, 2);
  assert.match(steps[0].title, /Base 16 Integer to Decimal/);
  assert.match(steps[1].title, /Decimal Integer to Base 2/);
});
