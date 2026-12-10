(() => {
  const table = document.getElementById('results-table');
  const tbody = document.getElementById('table-body');
  const searchInput = document.getElementById('county-search');
  const visibleCountEl = document.getElementById('visible-count');
  const emptyStateEl = document.getElementById('empty-state');
  const srStatusEl = document.getElementById('sr-status');

  const kpiCountEl = document.getElementById('kpi-count');
  const kpiRickettsEl = document.getElementById('kpi-ricketts');
  const kpiSenateGapEl = document.getElementById('kpi-senate-gap');
  const kpiPresGapEl = document.getElementById('kpi-pres-gap');

  const spotlightEl = document.getElementById('spotlight');
  const spotlightNameEl = document.getElementById('spotlight-name');
  const spotlightCloseBtn = document.getElementById('spotlight-close');
  const spotRickettsEl = document.getElementById('spot-ricketts');
  const spotSenateEl = document.getElementById('spot-senate');
  const spotSenateGapEl = document.getElementById('spot-senate-gap');
  const spotPresEl = document.getElementById('spot-pres');
  const spotPresGapEl = document.getElementById('spot-pres-gap');
  const barRickettsEl = document.getElementById('bar-ricketts');
  const barSenateEl = document.getElementById('bar-senate');
  const barPresEl = document.getElementById('bar-pres');
  const barRickettsPctEl = document.getElementById('bar-ricketts-pct');
  const barSenatePctEl = document.getElementById('bar-senate-pct');
  const barPresPctEl = document.getElementById('bar-pres-pct');

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const supportsViewTransition = typeof table.startViewTransition === 'function';
  const supportsMoveBefore = typeof tbody.moveBefore === 'function';

  let records = [];
  let selectedCounty = null;

  function formatPct(value) {
    return `${value.toFixed(1)}%`;
  }

  function formatGap(value) {
    const sign = value > 0 ? '+' : '';
    return `${sign}${value.toFixed(1)} pts`;
  }

  function gapClass(value) {
    if (value > 0.05) return 'gap-pos';
    if (value < -0.05) return 'gap-neg';
    return 'gap-zero';
  }

  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/);
    const headers = lines[0].split(',').map((h) => h.trim());
    const idx = Object.fromEntries(headers.map((h, i) => [h, i]));

    return lines.slice(1).filter(Boolean).map((line) => {
      const cols = line.split(',');
      const county = cols[idx.jurisdiction].trim();
      const presAvg = Number(cols[idx.avg_pct_gop_presidential]);
      const senateAvg = Number(cols[idx.avg_pct_gop_senate]);
      const rickettsPct = Number(cols[idx.percent_ricketts]);
      const senateGap = Number(cols[idx.gop_shift_senate]);
      const presGap = rickettsPct - presAvg;

      return { county, presAvg, senateAvg, rickettsPct, senateGap, presGap };
    });
  }

  function createGapCell(value) {
    const td = document.createElement('td');
    td.className = 'num';
    td.dataset.value = String(value);

    const badge = document.createElement('span');
    badge.className = `gap-badge ${gapClass(value)}`;
    badge.textContent = formatGap(value);
    td.appendChild(badge);
    return td;
  }

  function createNumberCell(value) {
    const td = document.createElement('td');
    td.className = 'num';
    td.dataset.value = String(value);
    td.textContent = formatPct(value);
    return td;
  }

  function buildRows(data) {
    const fragment = document.createDocumentFragment();

    for (const item of data) {
      const tr = document.createElement('tr');
      tr.dataset.county = item.county.toLowerCase();
      tr.tabIndex = 0;

      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = item.county;

      tr.append(
        th,
        createNumberCell(item.rickettsPct),
        createNumberCell(item.senateAvg),
        createGapCell(item.senateGap),
        createNumberCell(item.presAvg),
        createGapCell(item.presGap)
      );

      tr.addEventListener('click', () => selectCounty(item));
      tr.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectCounty(item);
        }
      });

      item.rowEl = tr;
      fragment.appendChild(tr);
    }

    tbody.appendChild(fragment);
  }

  function selectCounty(item) {
    selectedCounty = item.county;
    for (const record of records) {
      record.rowEl.classList.toggle('is-selected', record.county === item.county);
    }

    spotlightNameEl.textContent = `${item.county} County`;
    spotRickettsEl.textContent = formatPct(item.rickettsPct);
    spotSenateEl.textContent = formatPct(item.senateAvg);
    spotSenateGapEl.textContent = formatGap(item.senateGap);
    spotSenateGapEl.className = `metric-value ${gapClass(item.senateGap)}`;
    spotPresEl.textContent = formatPct(item.presAvg);
    spotPresGapEl.textContent = formatGap(item.presGap);
    spotPresGapEl.className = `metric-value ${gapClass(item.presGap)}`;

    barRickettsEl.style.width = `${Math.min(100, Math.max(0, item.rickettsPct))}%`;
    barSenateEl.style.width = `${Math.min(100, Math.max(0, item.senateAvg))}%`;
    barPresEl.style.width = `${Math.min(100, Math.max(0, item.presAvg))}%`;

    barRickettsPctEl.textContent = formatPct(item.rickettsPct);
    barSenatePctEl.textContent = formatPct(item.senateAvg);
    barPresPctEl.textContent = formatPct(item.presAvg);

    spotlightEl.classList.remove('hidden');
  }

  function clearSpotlight() {
    selectedCounty = null;
    for (const record of records) {
      record.rowEl.classList.remove('is-selected');
    }
    spotlightEl.classList.add('hidden');
  }

  function updateKPIs(visibleRecords) {
    const count = visibleRecords.length;
    kpiCountEl.textContent = String(count);

    if (count === 0) {
      kpiRickettsEl.textContent = '—';
      kpiSenateGapEl.textContent = '—';
      kpiPresGapEl.textContent = '—';
      return;
    }

    const avgRicketts = visibleRecords.reduce((sum, r) => sum + r.rickettsPct, 0) / count;
    const avgSenateGap = visibleRecords.reduce((sum, r) => sum + r.senateGap, 0) / count;
    const avgPresGap = visibleRecords.reduce((sum, r) => sum + r.presGap, 0) / count;

    kpiRickettsEl.textContent = formatPct(avgRicketts);
    kpiSenateGapEl.textContent = formatGap(avgSenateGap);
    kpiPresGapEl.textContent = formatGap(avgPresGap);
  }

  function applyFilter() {
    const query = searchInput.value.trim().toLowerCase();
    const visible = [];

    for (const item of records) {
      const matches = !query || item.county.toLowerCase().includes(query);
      item.rowEl.classList.toggle('hidden', !matches);
      if (matches) visible.push(item);
    }

    emptyStateEl.classList.toggle('hidden', visible.length > 0);
    visibleCountEl.textContent =
      visible.length === records.length
        ? `Showing all ${records.length} counties`
        : `Showing ${visible.length} of ${records.length} counties`;

    updateKPIs(visible);

    if (query && visible.length === 1) {
      selectCounty(visible[0]);
    } else if (visible.length === 0 && selectedCounty) {
      clearSpotlight();
    }
  }

  function sortRows(rows, index, type, direction) {
    const factor = direction === 'ascending' ? 1 : -1;
    const value = (row) => row.cells[index].dataset.value ?? row.cells[index].textContent.trim();

    return rows.sort((a, b) =>
      factor * (type === 'number' ? Number(value(a)) - Number(value(b)) : collator.compare(value(a), value(b)))
    );
  }

  function reorder(container, orderedRows) {
    for (const row of orderedRows) {
      if (supportsMoveBefore) {
        container.moveBefore(row, null);
      } else {
        container.appendChild(row);
      }
    }
  }

  function reorderWithTransition(orderedRows) {
    if (supportsViewTransition) {
      table.startViewTransition(() => reorder(tbody, orderedRows));
    } else {
      reorder(tbody, orderedRows);
    }
  }

  function sortBy(button, forcedDirection) {
    const th = button.closest('th');
    const direction =
      forcedDirection ??
      (th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending');

    for (const header of table.tHead.rows[0].cells) {
      header.removeAttribute('aria-sort');
    }
    th.setAttribute('aria-sort', direction);

    const rows = sortRows([...tbody.rows], th.cellIndex, th.dataset.type, direction);
    reorderWithTransition(rows);

    srStatusEl.textContent = `Sorted by ${button.textContent.trim()}, ${direction}, ${rows.length} rows`;
  }

  table.addEventListener('command', (event) => {
    if (event.command === '--sort') {
      sortBy(event.source);
    }
  });

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    for (const button of table.tHead.querySelectorAll('button[command="--sort"]')) {
      button.addEventListener('click', () => sortBy(button));
    }
  }

  searchInput.addEventListener('input', applyFilter);
  spotlightCloseBtn.addEventListener('click', clearSpotlight);

  async function init() {
    try {
      const response = await fetch('results.csv');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      records = parseCSV(text).sort((a, b) => collator.compare(a.county, b.county));
      buildRows(records);
      applyFilter();
    } catch (error) {
      console.error('Failed to load results.csv:', error);
      visibleCountEl.textContent = 'Failed to load county data.';
      emptyStateEl.textContent = 'Unable to load results.csv. Please serve this folder over HTTP.';
      emptyStateEl.classList.remove('hidden');
    }
  }

  init();
})();
