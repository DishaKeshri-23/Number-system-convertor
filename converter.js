(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NumberConverter = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DIGITS = "0123456789ABCDEF";
  const VALID_BASES = new Set([2, 8, 10, 16]);
  const MAX_FRAC_DIGITS = 16;

  function assertValidBase(base) {
    if (!VALID_BASES.has(base)) {
      throw new Error(`Unsupported base: ${base}. Expected 2, 8, 10, or 16.`);
    }
  }

  function cleanInput(raw, base) {
    assertValidBase(base);
    if (typeof raw !== "string") {
      raw = String(raw ?? "");
    }
    let s = raw.trim().replace(/[\s_]+/g, "");
    if (!s) {
      return { empty: true };
    }

    let negative = false;
    if (s.startsWith("-")) {
      negative = true;
      s = s.slice(1);
    } else if (s.startsWith("+")) {
      s = s.slice(1);
    }

    // Strip matching optional base prefix (e.g., 0b, 0o, 0x)
    const lower = s.toLowerCase();
    if (base === 2 && lower.startsWith("0b")) s = s.slice(2);
    else if (base === 8 && lower.startsWith("0o")) s = s.slice(2);
    else if (base === 16 && lower.startsWith("0x")) s = s.slice(2);

    s = s.toUpperCase();
    if (!s || s === ".") {
      throw new Error("Enter at least one digit.");
    }

    const parts = s.split(".");
    if (parts.length > 2) {
      throw new Error("Only one radix point (.) is allowed.");
    }

    const intPart = parts[0] || "0";
    const fracPart = parts.length === 2 ? parts[1] : "";

    if (parts.length === 2 && fracPart.length === 0 && parts[0].length === 0) {
      throw new Error("Enter digits around the radix point.");
    }

    const allowed = DIGITS.slice(0, base);
    for (const ch of intPart + fracPart) {
      if (!allowed.includes(ch)) {
        throw new Error(`Invalid character '${ch}' for base ${base}. Allowed: ${allowed}`);
      }
    }

    // Trim trailing zeros in fraction only for canonical checks, keep original for steps
    return {
      empty: false,
      negative,
      intPart,
      fracPart,
      normalized: `${negative ? "-" : ""}${intPart}${fracPart ? "." + fracPart : ""}`,
    };
  }

  function parseToRational(raw, base) {
    const parsed = cleanInput(raw, base);
    if (parsed.empty) {
      return { empty: true };
    }

    const bigBase = BigInt(base);
    let intVal = 0n;
    for (const ch of parsed.intPart) {
      intVal = intVal * bigBase + BigInt(DIGITS.indexOf(ch));
    }

    let fracNum = 0n;
    let fracDen = 1n;
    if (parsed.fracPart) {
      for (const ch of parsed.fracPart) {
        fracNum = fracNum * bigBase + BigInt(DIGITS.indexOf(ch));
        fracDen *= bigBase;
      }
    }

    const isZero = intVal === 0n && fracNum === 0n;
    return {
      empty: false,
      negative: isZero ? false : parsed.negative,
      intVal,
      fracNum,
      fracDen,
      parsed,
    };
  }

  function formatFromRational(rational, targetBase, maxFracDigits = MAX_FRAC_DIGITS) {
    assertValidBase(targetBase);
    if (rational.empty) {
      return "";
    }

    const bigTarget = BigInt(targetBase);
    let intStr = rational.intVal.toString(targetBase).toUpperCase();

    let fracStr = "";
    let num = rational.fracNum;
    const den = rational.fracDen;
    let truncated = false;

    if (num > 0n) {
      const digits = [];
      for (let i = 0; i < maxFracDigits && num > 0n; i++) {
        num *= bigTarget;
        const digit = num / den;
        num = num % den;
        digits.push(DIGITS[Number(digit)]);
      }
      if (num > 0n) {
        truncated = true;
      }
      // Remove trailing zeros in fractional output
      while (digits.length > 0 && digits[digits.length - 1] === "0") {
        digits.pop();
      }
      fracStr = digits.join("");
    }

    const sign = rational.negative ? "-" : "";
    return {
      value: `${sign}${intStr}${fracStr ? "." + fracStr : ""}`,
      intStr,
      fracStr,
      truncated,
    };
  }

  function groupLeftFromRight(digits, size, sep = " ") {
    if (!digits) return "";
    const out = [];
    for (let i = digits.length; i > 0; i -= size) {
      const start = Math.max(0, i - size);
      out.unshift(digits.slice(start, i));
    }
    return out.join(sep);
  }

  function formatBinaryGrouped(binValue) {
    if (!binValue) return "";
    const neg = binValue.startsWith("-");
    const clean = neg ? binValue.slice(1) : binValue;
    const [intPart, fracPart] = clean.split(".");
    const padLen = Math.ceil(intPart.length / 4) * 4;
    const paddedInt = intPart.padStart(padLen, "0");
    const groupedInt = groupLeftFromRight(paddedInt, 4);
    const groupedFrac = fracPart ? "." + fracPart.replace(/(.{4})/g, "$1 ").trim() : "";
    return `${neg ? "-" : ""}${groupedInt}${groupedFrac}`;
  }

  function computeBitMetadata(rational) {
    if (rational.empty || rational.fracNum !== 0n) {
      return null;
    }
    const absVal = rational.intVal;
    const signedVal = rational.negative ? -absVal : absVal;
    const unsignedBits = absVal === 0n ? 1 : absVal.toString(2).length;

    const widths = [8, 16, 32, 64];
    const twosComplement = {};
    for (const bits of widths) {
      const minSigned = -(1n << BigInt(bits - 1));
      const maxSigned = (1n << BigInt(bits - 1)) - 1n;
      if (signedVal >= minSigned && signedVal <= maxSigned) {
        const mod = 1n << BigInt(bits);
        const raw = ((signedVal % mod) + mod) % mod;
        const bin = raw.toString(2).padStart(bits, "0");
        twosComplement[`${bits}-bit`] = groupLeftFromRight(bin, 4);
      } else {
        twosComplement[`${bits}-bit`] = "Overflow";
      }
    }

    return {
      bitLength: unsignedBits,
      byteLength: Math.ceil(unsignedBits / 8),
      twosComplement,
    };
  }

  function convertAll(raw, fromBase) {
    const rational = parseToRational(raw, fromBase);
    if (rational.empty) {
      return {
        empty: true,
        values: { 2: "", 8: "", 10: "", 16: "" },
        groupedBinary: "",
        bitMetadata: null,
      };
    }

    const bin = formatFromRational(rational, 2);
    const oct = formatFromRational(rational, 8);
    const dec = formatFromRational(rational, 10);
    const hex = formatFromRational(rational, 16);

    return {
      empty: false,
      negative: rational.negative,
      hasFraction: rational.fracNum !== 0n,
      values: {
        2: bin.value,
        8: oct.value,
        10: dec.value,
        16: hex.value,
      },
      truncated: {
        2: bin.truncated,
        8: oct.truncated,
        10: dec.truncated,
        16: hex.truncated,
      },
      groupedBinary: formatBinaryGrouped(bin.value),
      bitMetadata: computeBitMetadata(rational),
    };
  }

  function buildSteps(raw, fromBase, toBase) {
    const rational = parseToRational(raw, fromBase);
    if (rational.empty) {
      return [];
    }
    assertValidBase(toBase);

    const steps = [];
    const { parsed, intVal, fracNum, fracDen } = rational;
    const decResult = formatFromRational(rational, 10);

    // Step 1: Convert source -> Decimal (if source != 10)
    if (fromBase !== 10) {
      const intDigits = parsed.intPart.split("");
      if (intDigits.length <= 16) {
        const terms = intDigits.map((ch, idx) => {
          const power = intDigits.length - 1 - idx;
          const digitVal = DIGITS.indexOf(ch);
          return `${digitVal}×${fromBase}^${power}`;
        });
        steps.push({
          title: `Convert Base ${fromBase} Integer to Decimal`,
          lines: [
            `${parsed.intPart} (base ${fromBase}) = ${terms.join(" + ")}`,
            `= ${intVal.toString(10)} (base 10)`,
          ],
        });
      } else {
        steps.push({
          title: `Convert Base ${fromBase} Integer to Decimal`,
          lines: [`Positional expansion of ${intDigits.length} digits in base ${fromBase} = ${intVal.toString(10)}`],
        });
      }

      if (parsed.fracPart) {
        const fracTerms = parsed.fracPart.split("").map((ch, idx) => {
          const digitVal = DIGITS.indexOf(ch);
          return `${digitVal}×${fromBase}^-${idx + 1}`;
        });
        steps.push({
          title: `Convert Base ${fromBase} Fraction to Decimal`,
          lines: [
            `0.${parsed.fracPart} (base ${fromBase}) = ${fracTerms.join(" + ")}`,
            `= 0.${decResult.fracStr || "0"} (base 10)`,
          ],
        });
      }
    }

    // Step 2: Convert Decimal -> target (if target != 10)
    if (toBase !== 10) {
      const bigTo = BigInt(toBase);
      const divLines = [];
      let q = intVal;
      if (q === 0n) {
        divLines.push(`0 ÷ ${toBase} = 0 remainder 0`);
      } else {
        let count = 0;
        while (q > 0n && count < 18) {
          const rem = q % bigTo;
          const nextQ = q / bigTo;
          const remDigit = DIGITS[Number(rem)];
          divLines.push(
            `${q.toString(10)} ÷ ${toBase} = ${nextQ.toString(10)}  (remainder ${rem.toString(10)}${
              Number(rem) >= 10 ? " → " + remDigit : ""
            })`
          );
          q = nextQ;
          count++;
        }
        if (q > 0n) {
          divLines.push("... (remaining division steps omitted for brevity)");
        }
      }
      const targetInt = intVal.toString(toBase).toUpperCase();
      divLines.push(`Read remainders bottom-to-top → ${targetInt} (base ${toBase})`);
      steps.push({
        title: `Convert Decimal Integer to Base ${toBase} (Repeated Division)`,
        lines: divLines,
      });

      if (fracNum > 0n) {
        const mulLines = [];
        let num = fracNum;
        const digits = [];
        for (let i = 0; i < 8 && num > 0n; i++) {
          const beforeStr = (Number(num) / Number(fracDen)).toFixed(4);
          num *= bigTo;
          const d = num / fracDen;
          num = num % fracDen;
          const digitChar = DIGITS[Number(d)];
          digits.push(digitChar);
          mulLines.push(
            `${beforeStr} × ${toBase} → integer part ${d.toString(10)}${
              Number(d) >= 10 ? " (" + digitChar + ")" : ""
            }`
          );
        }
        mulLines.push(`Read integer parts top-to-bottom → 0.${digits.join("")} (base ${toBase})`);
        steps.push({
          title: `Convert Fraction to Base ${toBase} (Repeated Multiplication)`,
          lines: mulLines,
        });
      }
    }

    if (fromBase === toBase) {
      steps.push({
        title: `Identity (Base ${fromBase} → Base ${toBase})`,
        lines: [`Normalized value: ${decResult.value && toBase === 10 ? decResult.value : parsed.normalized}`],
      });
    }

    return steps;
  }

  return {
    DIGITS,
    MAX_FRAC_DIGITS,
    cleanInput,
    parseToRational,
    formatFromRational,
    formatBinaryGrouped,
    convertAll,
    buildSteps,
  };
});
