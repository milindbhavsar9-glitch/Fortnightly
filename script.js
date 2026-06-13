const storageKey = "fortnightlyKmShiftReport";

const staffNameInput = document.getElementById("staffName");
const startDateInput = document.getElementById("startDate");
const endDateInput = document.getElementById("endDate");
const generateBtn = document.getElementById("generateBtn");
const addRowBtn = document.getElementById("addRowBtn");
const sampleBtn = document.getElementById("sampleBtn");
const clearBtn = document.getElementById("clearBtn");
const copyBtn = document.getElementById("copyBtn");
const printBtn = document.getElementById("printBtn");
const csvBtn = document.getElementById("csvBtn");
const message = document.getElementById("message");
const shiftRows = document.getElementById("shiftRows");
const totalHours = document.getElementById("totalHours");
const totalShifts = document.getElementById("totalShifts");
const reportPeriod = document.getElementById("reportPeriod");
const previewBox = document.getElementById("previewBox");

let rows = [];
let reportSelected = false;
const maxClientLength = 15;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

function parseLocalDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toInputDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value, withDay = false) {
  if (!value) return "";
  const date = parseLocalDate(value);
  const options = withDay
    ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
    : { day: "numeric", month: "long", year: "numeric" };
  return date.toLocaleDateString("en-AU", options);
}

function getDayName(value) {
  return parseLocalDate(value).toLocaleDateString("en-AU", { weekday: "long" });
}

function createRow(dateValue, data = {}) {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    date: dateValue,
    client: limitClientName(data.client || ""),
    km: data.km || "",
    kmNotes: data.kmNotes || "",
    hours: data.hours || "",
  };
}

function saveData() {
  const data = {
    staffName: staffNameInput.value,
    startDate: startDateInput.value,
    endDate: endDateInput.value,
    rows,
    preview: previewBox.textContent
  };
  localStorage.setItem(storageKey, JSON.stringify(data));
}

function loadData() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return;

  try {
    const data = JSON.parse(saved);
    staffNameInput.value = data.staffName || "Milind";
    startDateInput.value = data.startDate || "";
    endDateInput.value = data.endDate || "";
    rows = Array.isArray(data.rows) ? data.rows.map((row) => createRow(row.date, row)) : [];
    previewBox.textContent = data.preview || "Your prepared report will appear here.";
  } catch (error) {
    console.warn("Could not load saved report data.", error);
  }
}

function updateRow(id, field, value) {
  const row = rows.find((item) => item.id === id);
  if (!row) return;
  row[field] = field === "client" ? limitClientName(value) : value;
  updateSummary();
  updatePreviewReport();
  saveData();
}

function renderRows() {
  shiftRows.innerHTML = "";

  if (rows.length === 0) {
    shiftRows.innerHTML = '<tr class="empty-row"><td colspan="8">Select a start and end date, then generate the table.</td></tr>';
    updateSummary();
    return;
  }

  rows.forEach((row, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="date-cell">${formatDate(row.date)}</td>
      <td class="day-cell">${getDayName(row.date)}</td>
      <td class="client-cell"><input type="text" maxlength="15" value="${escapeHtml(row.client)}" data-field="client" aria-label="Client"></td>
      <td class="km-cell"><input type="number" min="0" step="0.1" value="${escapeHtml(row.km)}" data-field="km" aria-label="Kilometres"></td>
      <td class="km-notes-cell"><textarea data-field="kmNotes" aria-label="KM Notes" placeholder="Example: Home to appointment, Coles, lunch, returned home">${escapeHtml(row.kmNotes)}</textarea></td>
      <td class="small-input"><input type="number" min="0" step="0.25" value="${escapeHtml(row.hours)}" data-field="hours" aria-label="Hours"></td>
      <td><button class="add-below-btn" type="button" aria-label="Add row below">+ Row Below</button></td>
      <td><button class="delete-btn" type="button" aria-label="Delete row">&times;</button></td>
    `;

    tr.querySelectorAll("input, textarea").forEach((input) => {
      input.addEventListener("input", () => updateRow(row.id, input.dataset.field, input.value));
    });

    tr.querySelector(".add-below-btn").addEventListener("click", () => {
      insertRowBelow(index);
    });

    tr.querySelector(".delete-btn").addEventListener("click", () => {
      rows = rows.filter((item) => item.id !== row.id);
      renderRows();
      updatePreviewReport();
      saveData();
    });

    shiftRows.appendChild(tr);
  });

  updateSummary();
}

function insertRowBelow(index) {
  const sourceRow = rows[index];
  if (!sourceRow) return;

  rows.splice(index + 1, 0, createRow(sourceRow.date));
  renderRows();
  updatePreviewReport();
  saveData();
  showMessage("Row added below.");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function limitClientName(value) {
  return String(value ?? "").slice(0, maxClientLength);
}

function validateDates() {
  const start = parseLocalDate(startDateInput.value);
  const end = parseLocalDate(endDateInput.value);

  if (!start || !end) {
    showMessage("Please select both start date and end date.", true);
    return null;
  }

  if (end < start) {
    showMessage("End date cannot be before start date.", true);
    return null;
  }

  return { start, end };
}

function hasValidDates() {
  const start = parseLocalDate(startDateInput.value);
  const end = parseLocalDate(endDateInput.value);
  return Boolean(start && end && end >= start);
}

function generateTable() {
  const dates = validateDates();
  if (!dates) return;

  rows = [];
  const current = new Date(dates.start);

  // Build one editable row for every date in the selected period.
  while (current <= dates.end) {
    rows.push(createRow(toInputDate(current)));
    current.setDate(current.getDate() + 1);
  }

  renderRows();
  updatePreviewReport();
  saveData();
  showMessage("Table generated successfully.");
}

function addExtraRow() {
  const dates = validateDates();
  if (!dates) return;

  const lastDate = rows.length ? rows[rows.length - 1].date : startDateInput.value;
  rows.push(createRow(lastDate));
  renderRows();
  updatePreviewReport();
  saveData();
  showMessage("Row added at end.");
}

function updateSummary() {
  const hoursTotal = rows.reduce((sum, row) => sum + Number(row.hours || 0), 0);

  totalHours.textContent = formatNumber(hoursTotal);
  totalShifts.textContent = rows.length;

  reportPeriod.textContent = startDateInput.value && endDateInput.value
    ? `${formatDate(startDateInput.value)} to ${formatDate(endDateInput.value)}`
    : "Not selected";
}

function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

function buildPreviewReport() {
  const staffName = staffNameInput.value.trim() || "Milind";
  const totals = calculateTotals();

  const lines = [
    "LibraCare",
    "Fortnightly KM & Shift Report",
    `Period: ${formatDate(startDateInput.value)} to ${formatDate(endDateInput.value)}`,
    `Staff: ${staffName}`,
    ""
  ];

  rows.forEach((row) => {
    lines.push(`Date: ${formatDate(row.date, true)}`);
    lines.push(`Client: ${row.client || "-"}`);
    lines.push(`KM: ${row.km || "0"}`);
    lines.push(`KM Notes: ${row.kmNotes || "-"}`);
    lines.push(`Hours: ${row.hours || "0"}`);
    lines.push("");
  });

  lines.push("Summary:");
  lines.push(`Total Kilometres: ${formatNumber(totals.km)} km`);
  lines.push(`Total Hours: ${formatNumber(totals.hours)}`);
  lines.push(`Total Weekday Hours: ${formatNumber(totals.weekdayHours)}`);
  lines.push(`Total Saturday Hours: ${formatNumber(totals.saturdayHours)}`);
  lines.push(`Total Sunday Hours: ${formatNumber(totals.sundayHours)}`);
  lines.push(`Total Shifts: ${rows.length}`);
  lines.push("");
  lines.push("Please let me know if you need any further details.");

  return lines.join("\n");
}

function calculateTotals() {
  return rows.reduce((totals, row) => {
    const km = Number(row.km || 0);
    const hours = Number(row.hours || 0);
    const day = parseLocalDate(row.date).getDay();

    totals.km += km;
    totals.hours += hours;

    if (day === 0) {
      totals.sundayHours += hours;
    } else if (day === 6) {
      totals.saturdayHours += hours;
    } else {
      totals.weekdayHours += hours;
    }

    return totals;
  }, {
    km: 0,
    hours: 0,
    weekdayHours: 0,
    saturdayHours: 0,
    sundayHours: 0
  });
}

function updatePreviewReport() {
  if (!hasValidDates() || rows.length === 0) {
    previewBox.textContent = "Your prepared report will appear here.";
  } else {
    previewBox.textContent = buildPreviewReport();
  }

  resetCopyButton();
}

function resetCopyButton() {
  reportSelected = false;
  copyBtn.textContent = "Select All";
}

function selectPreviewReport() {
  const range = document.createRange();
  range.selectNodeContents(previewBox);

  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);

  reportSelected = true;
  copyBtn.textContent = "Copy Report";
}

async function handleSelectCopy() {
  if (!reportSelected) {
    selectPreviewReport();
    return;
  }

  try {
    await navigator.clipboard.writeText(previewBox.textContent);
    showMessage("Report copied successfully.");
    window.getSelection().removeAllRanges();
    resetCopyButton();
  } catch (error) {
    showMessage("Copy failed. Please select the preview text and copy manually.", true);
  }
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadCsv() {
  const headers = ["Date", "Day", "Client", "KM", "KM Notes", "Hours"];
  const csvRows = rows.map((row) => [
    formatDate(row.date),
    getDayName(row.date),
    row.client,
    row.km,
    row.kmNotes,
    row.hours
  ]);

  const csv = [headers, ...csvRows]
    .map((line) => line.map(csvEscape).join(","))
    .join("\n");

  downloadFile("fortnightly-km-shift-report.csv", csv, "text/csv");
}

function csvEscape(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function loadSample() {
  startDateInput.value = "2026-06-01";
  endDateInput.value = "2026-06-03";
  staffNameInput.value = staffNameInput.value || "Milind";
  rows = [
    createRow("2026-06-01", {
      client: "Dan",
      km: "42",
      kmNotes: "Home to appointment, Coles, lunch, returned home",
      hours: "6"
    }),
    createRow("2026-06-06", {
      client: "Steve",
      km: "30",
      kmNotes: "Home to beach and returned home",
      hours: "5"
    }),
    createRow("2026-06-07", {
      client: "Dom",
      km: "18",
      kmNotes: "Home pickup, local appointment, and return home",
      hours: "4.5"
    })
  ];

  renderRows();
  updatePreviewReport();
  saveData();
  showMessage("Sample data loaded.");
}

function clearAll() {
  const confirmed = confirm("Are you sure you want to clear all report data?");
  if (!confirmed) return;

  rows = [];
  staffNameInput.value = "Milind";
  startDateInput.value = "";
  endDateInput.value = "";
  previewBox.textContent = "Your prepared report will appear here.";
  localStorage.removeItem(storageKey);
  renderRows();
  resetCopyButton();
  showMessage("All data cleared.");
}

generateBtn.addEventListener("click", generateTable);
addRowBtn.addEventListener("click", addExtraRow);
sampleBtn.addEventListener("click", loadSample);
clearBtn.addEventListener("click", clearAll);
copyBtn.addEventListener("click", handleSelectCopy);
printBtn.addEventListener("click", () => window.print());
csvBtn.addEventListener("click", downloadCsv);

[staffNameInput, startDateInput, endDateInput].forEach((input) => {
  input.addEventListener("input", () => {
    updatePreviewReport();
    saveData();
    updateSummary();
  });
});

loadData();
renderRows();
updatePreviewReport();
