const form = document.getElementById('cft-form');
const result = document.getElementById('result');
const entriesBody = document.getElementById('entries-body');
const grandTotalEl = document.getElementById('grand-total');
const clearAllBtn = document.getElementById('clear-all');
const quantityInput = document.getElementById('quantity');
const downloadPdfBtn = document.getElementById('download-pdf');

const entries = [];
let editingIndex = null;

function toNumber(value) {
  return Number.parseFloat(value);
}

function parseQuantity(raw) {
  const value = String(raw).trim();
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const quantity = Number.parseInt(value, 10);
  if (quantity < 1) {
    return null;
  }

  return quantity;
}

function calculateTotalCft(heightFt, widthIn, depthIn, quantity) {
  const widthFt = widthIn / 12;
  const depthFt = depthIn / 12;
  const cftPerPiece = heightFt * widthFt * depthFt;
  const totalCft = cftPerPiece * quantity;

  return {
    widthFt,
    depthFt,
    cftPerPiece,
    totalCft
  };
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const heightFt = toNumber(form.heightFt.value);
  const widthIn = toNumber(form.widthIn.value);
  const depthIn = toNumber(form.depthIn.value);
  const quantity = parseQuantity(quantityInput.value);

  if ([heightFt, widthIn, depthIn].some((v) => Number.isNaN(v) || v <= 0) || quantity === null) {
    result.innerHTML = '<span class="error">Please enter valid values. Quantity must be a whole number (1, 2, 3...).</span>';
    return;
  }

  const calc = calculateTotalCft(heightFt, widthIn, depthIn, quantity);

  entries.push({
    heightFt,
    widthIn,
    depthIn,
    quantity,
    totalCft: calc.totalCft
  });

  editingIndex = null;
  renderEntries();

  result.innerHTML = `
    <strong>Entry Added: ${calc.totalCft.toFixed(3)} ft³</strong>
    <span>Per piece: ${calc.cftPerPiece.toFixed(3)} ft³</span>
    <span>Quantity used: ${quantity}</span>
    <span>Converted width: ${calc.widthFt.toFixed(3)} ft, depth: ${calc.depthFt.toFixed(3)} ft</span>
  `;

  form.reset();
  form.heightFt.focus();
});

entriesBody.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const button = target.closest('button[data-action][data-index]');
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  const index = Number.parseInt(button.dataset.index || '', 10);
  if (!Number.isInteger(index) || index < 0 || index >= entries.length) {
    return;
  }

  if (action === 'start-edit') {
    editingIndex = index;
    renderEntries();
    return;
  }

  if (action === 'cancel-edit') {
    editingIndex = null;
    renderEntries();
    return;
  }

  if (action === 'save-edit') {
    saveInlineEdit(index);
    return;
  }

  if (action === 'delete') {
    deleteEntry(index);
  }
});

clearAllBtn.addEventListener('click', () => {
  entries.length = 0;
  editingIndex = null;
  renderEntries();
  result.innerHTML = '';
});

downloadPdfBtn.addEventListener('click', () => {
  if (entries.length === 0) {
    result.innerHTML = '<span class="error">No entries to download yet.</span>';
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    result.innerHTML = '<span class="error">PDF engine not loaded. Refresh and try again.</span>';
    return;
  }

  generatePdf();
});

function saveInlineEdit(index) {
  const row = entriesBody.querySelector(`tr[data-index="${index}"]`);
  if (!row) {
    return;
  }

  const heightInput = row.querySelector('[data-field="heightFt"]');
  const widthInput = row.querySelector('[data-field="widthIn"]');
  const depthInput = row.querySelector('[data-field="depthIn"]');
  const quantityRowInput = row.querySelector('[data-field="quantity"]');

  if (!heightInput || !widthInput || !depthInput || !quantityRowInput) {
    return;
  }

  const heightFt = toNumber(heightInput.value);
  const widthIn = toNumber(widthInput.value);
  const depthIn = toNumber(depthInput.value);
  const quantity = parseQuantity(quantityRowInput.value);

  if ([heightFt, widthIn, depthIn].some((v) => Number.isNaN(v) || v <= 0) || quantity === null) {
    result.innerHTML = '<span class="error">Please enter valid edit values. Quantity must be a whole number.</span>';
    return;
  }

  const calc = calculateTotalCft(heightFt, widthIn, depthIn, quantity);
  entries[index] = {
    heightFt,
    widthIn,
    depthIn,
    quantity,
    totalCft: calc.totalCft
  };

  editingIndex = null;
  renderEntries();
  result.innerHTML = `<strong>Entry #${index + 1} updated successfully.</strong>`;
}

function deleteEntry(index) {
  entries.splice(index, 1);

  if (editingIndex === index) {
    editingIndex = null;
  } else if (editingIndex !== null && editingIndex > index) {
    editingIndex -= 1;
  }

  renderEntries();
  result.innerHTML = `<strong>Entry #${index + 1} deleted.</strong>`;
}

function getGrandTotal() {
  return entries.reduce((sum, entry) => sum + entry.totalCft, 0);
}

function renderEntries() {
  if (entries.length === 0) {
    entriesBody.innerHTML = '<tr><td colspan="7" class="empty">No entries added yet.</td></tr>';
    grandTotalEl.textContent = 'Grand Total: 0.000 ft³';
    return;
  }

  const rows = entries.map((entry, index) => {
    if (editingIndex === index) {
      return `
        <tr data-index="${index}">
          <td data-label="#">${index + 1}</td>
          <td data-label="H (ft)"><input class="row-edit-input" data-field="heightFt" type="number" min="0" step="0.01" value="${entry.heightFt}"></td>
          <td data-label="W (in)"><input class="row-edit-input" data-field="widthIn" type="number" min="0" step="0.01" value="${entry.widthIn}"></td>
          <td data-label="D (in)"><input class="row-edit-input" data-field="depthIn" type="number" min="0" step="0.01" value="${entry.depthIn}"></td>
          <td data-label="Qty"><input class="row-edit-input" data-field="quantity" type="number" min="1" step="1" value="${entry.quantity}"></td>
          <td data-label="CFT">${entry.totalCft.toFixed(3)}</td>
          <td data-label="Actions">
            <div class="row-actions">
              <button class="row-action-text save-btn" type="button" data-action="save-edit" data-index="${index}">Save</button>
              <button class="row-action-text cancel-btn" type="button" data-action="cancel-edit" data-index="${index}">Cancel</button>
            </div>
          </td>
        </tr>
      `;
    }

    return `
      <tr data-index="${index}">
        <td data-label="#">${index + 1}</td>
        <td data-label="H (ft)">${entry.heightFt.toFixed(2)}</td>
        <td data-label="W (in)">${entry.widthIn.toFixed(2)}</td>
        <td data-label="D (in)">${entry.depthIn.toFixed(2)}</td>
        <td data-label="Qty">${entry.quantity}</td>
        <td data-label="CFT">${entry.totalCft.toFixed(3)}</td>
        <td data-label="Actions">
          <div class="row-actions">
            <button class="icon-btn edit-icon-btn" type="button" data-action="start-edit" data-index="${index}" title="Edit entry" aria-label="Edit entry">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M3 17.25V21h3.75l11-11.03-3.75-3.75L3 17.25zm17.71-10.04a1.003 1.003 0 0 0 0-1.42l-2.5-2.5a1.003 1.003 0 0 0-1.42 0L14.83 5.25l3.75 3.75 2.13-1.79z"/>
              </svg>
            </button>
            <button class="icon-btn delete-icon-btn" type="button" data-action="delete" data-index="${index}" title="Delete entry" aria-label="Delete entry">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M6 19c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V7H6v12zm3.46-7.12 1.41-1.41L12 11.59l1.12-1.12 1.41 1.41L13.41 13l1.12 1.12-1.41 1.41L12 14.41l-1.12 1.12-1.41-1.41L10.59 13l-1.13-1.12zM15.5 4l-1-1h-5l-1 1H5v2h14V4z"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  entriesBody.innerHTML = rows.join('');
  grandTotalEl.textContent = `Grand Total: ${getGrandTotal().toFixed(3)} ft³`;
}

function generatePdf() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });

  const marginLeft = 40;
  const pageHeight = 841.89;
  let y = 45;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('BulkWood CFT Report', marginLeft, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Hello Rajith', marginLeft, y);

  y += 16;
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, marginLeft, y);

  y += 24;
  const columns = [
    { label: 'S.No', x: 40 },
    { label: 'H (ft)', x: 88 },
    { label: 'W (in)', x: 160 },
    { label: 'D (in)', x: 232 },
    { label: 'Qty', x: 304 },
    { label: 'CFT', x: 364 }
  ];

  drawHeader(doc, columns, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  for (let i = 0; i < entries.length; i += 1) {
    if (y > pageHeight - 70) {
      doc.addPage();
      y = 45;
      drawHeader(doc, columns, y);
      y += 18;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
    }

    const entry = entries[i];
    doc.text(String(i + 1), columns[0].x, y);
    doc.text(entry.heightFt.toFixed(2), columns[1].x, y);
    doc.text(entry.widthIn.toFixed(2), columns[2].x, y);
    doc.text(entry.depthIn.toFixed(2), columns[3].x, y);
    doc.text(String(entry.quantity), columns[4].x, y);
    doc.text(entry.totalCft.toFixed(3), columns[5].x, y);
    y += 16;
  }

  const grandTotal = getGrandTotal();
  y += 10;

  if (y > pageHeight - 50) {
    doc.addPage();
    y = 45;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Grand Total: ${grandTotal.toFixed(3)} ft³`, marginLeft, y);

  const fileName = `cft-report-${formatDateForFileName(new Date())}.pdf`;
  doc.save(fileName);
}

function drawHeader(doc, columns, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);

  for (let i = 0; i < columns.length; i += 1) {
    doc.text(columns[i].label, columns[i].x, y);
  }

  doc.setLineWidth(0.7);
  doc.line(40, y + 4, 555, y + 4);
}

function formatDateForFileName(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');

  return `${year}${month}${day}-${hour}${minute}`;
}
