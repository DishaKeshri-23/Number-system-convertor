(function () {
  "use strict";

  const { convertAll, buildSteps } = window.NumberConverter;
  const BASES = [2, 8, 10, 16];

  const inputs = Object.fromEntries(BASES.map((b) => [b, document.getElementById(`input-${b}`)]));
  const errors = Object.fromEntries(BASES.map((b) => [b, document.getElementById(`error-${b}`)]));
  const cards = Object.fromEntries(BASES.map((b) => [b, document.querySelector(`.base-card[data-base="${b}"]`)]));

  const groupedBinaryEl = document.getElementById("grouped-2");
  const stepsContainer = document.getElementById("stepsContainer");
  const stepTargetBase = document.getElementById("stepTargetBase");
  const bitInspector = document.getElementById("bitInspector");
  const historyList = document.getElementById("historyList");
  const themeToggle = document.getElementById("themeToggle");

  let activeBase = 10;
  let lastValidSource = { base: 10, value: "42" };
  let history = [];

  function clearErrors() {
    for (const b of BASES) {
      errors[b].textContent = "";
      cards[b].classList.remove("has-error");
    }
  }

  function setActiveCard(base) {
    activeBase = base;
    for (const b of BASES) {
      cards[b].classList.toggle("active", b === base);
    }
  }

  function renderReferenceTable() {
    const tbody = document.getElementById("refTableBody");
    const rows = [];
    for (let i = 0; i < 16; i++) {
      rows.push(
        `<tr>
          <td>${i}</td>
          <td>${i.toString(2).padStart(4, "0")}</td>
          <td>${i.toString(8)}</td>
          <td>${i.toString(16).toUpperCase()}</td>
        </tr>`
      );
    }
    tbody.innerHTML = rows.join("");
  }

  function renderBitInspector(bitMeta, hasFraction) {
    if (!bitMeta) {
      bitInspector.innerHTML = hasFraction
        ? `<p class="muted">Two's complement bit inspection applies to integer values (remove the fractional part to view bit widths).</p>`
        : `<p class="muted">Integer bit-width and two's complement encodings appear here.</p>`;
      return;
    }

    const twosHtml = Object.entries(bitMeta.twosComplement)
      .map(
        ([width, val]) =>
          `<div class="twos-row"><span class="twos-width">${width}</span><span class="twos-val">${val}</span></div>`
      )
      .join("");

    bitInspector.innerHTML = `
      <div class="bit-stats">
        <div class="stat-pill">
          <div class="stat-label">Unsigned Bit Width</div>
          <div class="stat-value">${bitMeta.bitLength} bit${bitMeta.bitLength === 1 ? "" : "s"}</div>
        </div>
        <div class="stat-pill">
          <div class="stat-label">Minimum Bytes</div>
          <div class="stat-value">${bitMeta.byteLength} byte${bitMeta.byteLength === 1 ? "" : "s"}</div>
        </div>
      </div>
      ${twosHtml}
    `;
  }

  function renderSteps(raw, fromBase, toBase) {
    if (!raw || !raw.trim()) {
      stepsContainer.innerHTML = `<p class="muted">Enter a number in any base above to see the step-by-step math.</p>`;
      return;
    }
    try {
      const steps = buildSteps(raw, fromBase, toBase);
      if (steps.length === 0) {
        stepsContainer.innerHTML = `<p class="muted">Enter a number in any base above to see the step-by-step math.</p>`;
        return;
      }
      stepsContainer.innerHTML = steps
        .map(
          (st) => `
          <div class="step-box">
            <h3>${st.title}</h3>
            <pre>${st.lines.join("\n")}</pre>
          </div>`
        )
        .join("");
    } catch {
      stepsContainer.innerHTML = `<p class="muted">Fix the input error to view conversion steps.</p>`;
    }
  }

  function recordHistory(values, sourceBase) {
    const key = `${values[10]}`;
    if (!key || (history.length > 0 && history[0].values[10] === key)) {
      return;
    }
    history.unshift({ sourceBase, values });
    history = history.slice(0, 10);
    renderHistory();
  }

  function renderHistory() {
    if (history.length === 0) {
      historyList.innerHTML = `<p class="muted">No conversions yet.</p>`;
      return;
    }
    historyList.innerHTML = history
      .map(
        (item, idx) => `
        <button type="button" class="history-item" data-history-idx="${idx}">
          <span>DEC ${item.values[10]}</span>
          <span>BIN ${item.values[2]} | HEX ${item.values[16]}</span>
        </button>`
      )
      .join("");
  }

  function handleConversion(sourceBase, rawValue, saveToHistory = false) {
    setActiveCard(sourceBase);
    clearErrors();

    try {
      const result = convertAll(rawValue, sourceBase);
      if (result.empty) {
        for (const b of BASES) {
          if (b !== sourceBase) inputs[b].value = "";
        }
        groupedBinaryEl.textContent = "Nibble view: —";
        renderBitInspector(null, false);
        renderSteps("", sourceBase, Number(stepTargetBase.value));
        return;
      }

      for (const b of BASES) {
        if (b !== sourceBase) {
          inputs[b].value = result.values[b];
        }
      }
      groupedBinaryEl.textContent = `Nibble view: ${result.groupedBinary}`;
      lastValidSource = { base: sourceBase, value: rawValue };

      renderBitInspector(result.bitMetadata, result.hasFraction);
      renderSteps(rawValue, sourceBase, Number(stepTargetBase.value));
      if (saveToHistory) {
        recordHistory(result.values, sourceBase);
      }
    } catch (err) {
      errors[sourceBase].textContent = err.message;
      cards[sourceBase].classList.add("has-error");
    }
  }

  for (const base of BASES) {
    inputs[base].addEventListener("input", (e) => {
      handleConversion(base, e.target.value, false);
    });
    inputs[base].addEventListener("blur", (e) => {
      if (e.target.value.trim()) {
        handleConversion(base, e.target.value, true);
      }
    });
    inputs[base].addEventListener("focus", () => setActiveCard(base));
  }

  stepTargetBase.addEventListener("change", () => {
    renderSteps(lastValidSource.value, lastValidSource.base, Number(stepTargetBase.value));
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const base = Number(chip.dataset.base);
      const val = chip.dataset.value;
      inputs[base].value = val;
      handleConversion(base, val, true);
    });
  });

  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const base = Number(btn.dataset.copy);
      const val = inputs[base].value;
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        const old = btn.textContent;
        btn.textContent = "Copied!";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = old;
          btn.classList.remove("copied");
        }, 1200);
      } catch {
        inputs[base].select();
      }
    });
  });

  historyList.addEventListener("click", (e) => {
    const btn = e.target.closest(".history-item");
    if (!btn) return;
    const item = history[Number(btn.dataset.historyIdx)];
    if (!item) return;
    inputs[10].value = item.values[10];
    handleConversion(10, item.values[10], false);
  });

  document.getElementById("clearHistoryBtn").addEventListener("click", () => {
    history = [];
    renderHistory();
  });

  document.getElementById("clearBtn").addEventListener("click", () => {
    clearErrors();
    for (const b of BASES) inputs[b].value = "";
    lastValidSource = { base: 10, value: "" };
    groupedBinaryEl.textContent = "Nibble view: —";
    renderBitInspector(null, false);
    renderSteps("", 10, Number(stepTargetBase.value));
  });

  themeToggle.addEventListener("click", () => {
    const html = document.documentElement;
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    themeToggle.textContent = next === "dark" ? "Light Mode" : "Dark Mode";
  });

  renderReferenceTable();
  inputs[10].value = "42";
  handleConversion(10, "42", true);
})();
