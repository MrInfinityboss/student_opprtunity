const DATA = window.DASHBOARD_DATA;

const PALETTE = ['#e8672b', '#1c2333', '#4f6d7a', '#c7cbdb', '#f0a154', '#7d84a0', '#2f9e6e', '#b23a48', '#8d6a9f', '#5b8fb9'];
const money = (n) => '$' + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
const num = (n) => Number(n).toLocaleString();

/* ---------------- Navigation ---------------- */
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById('view-' + btn.dataset.view).classList.remove('hidden');
  });
});

/* ================================================================
   All plain DOM content (KPIs, highlights, tables) is filled in
   FIRST, before any chart is touched. If Chart.js fails to load for
   any reason, every number and table on the page still renders —
   only the chart canvases are affected.
   ================================================================ */

/* ---------------- KPI cards ---------------- */
document.getElementById('generatedAt').textContent = DATA.generated_at;
document.getElementById('kpiTotalOpps').textContent = num(DATA.kpis.total_opportunities);
document.getElementById('kpiTotalOppsNote').textContent =
  `of ${num(DATA.data_quality.total_rows_raw)} raw rows (${DATA.data_quality.automation_test_rows_pct}% test data removed)`;
document.getElementById('kpiSignups').textContent = num(DATA.kpis.total_signups_tracked);
document.getElementById('kpiCategories').textContent = num(DATA.kpis.unique_categories);
document.getElementById('kpiEditors').textContent = num(DATA.kpis.editors_tracked);
document.getElementById('kpiScholarship').textContent = money(DATA.kpis.median_microscholarship);

/* ---------------- Highlights ---------------- */
document.getElementById('hPeakMonth').textContent = DATA.peak_month || '—';
document.getElementById('hTopCategory').textContent = DATA.category_distribution[0]?.category || '—';
document.getElementById('hTopLocation').textContent = DATA.location_distribution[0]?.location || '—';
document.getElementById('hDataQuality').textContent = `${DATA.data_quality.automation_test_rows_pct}% flagged & excluded`;

/* ---------------- Tables ---------------- */
function fillTable(id, rows, cols) {
  const tbody = document.querySelector('#' + id + ' tbody');
  tbody.innerHTML = rows.map(r => `<tr>${cols.map(c => `<td>${c(r)}</td>`).join('')}</tr>`).join('');
}
fillTable('tableTop', DATA.top_signups, [
  r => r.name, r => r.category, r => `<span class="badge-num">${r.signups}</span>`
]);
fillTable('tableBottom', DATA.bottom_signups, [
  r => r.name, r => r.category, r => `<span class="badge-num">${r.signups}</span>`
]);
document.getElementById('lowestSub').textContent =
  `Bottom 10 by sign-ups (excludes ${num(DATA.zero_signup_count)} opportunities with zero tracked sign-ups)`;

document.getElementById('outreachSub').textContent =
  `Opportunities per outreach lead — coverage is only ${DATA.data_quality.outreach_editor_coverage_pct}% of clean rows, treat as directional`;

fillTable('tableOutliers', DATA.scholarship_outliers, [
  r => r.name, r => r.category, r => `<span class="badge-num">${money(r.microscholarship)}</span>`
]);

/* ---------------- Data quality grid ---------------- */
const dq = DATA.data_quality;
const dqItems = [
  { v: num(dq.total_rows_raw), l: 'Raw rows in source file' },
  { v: num(dq.automation_test_rows_excluded), l: `Automation/QA rows excluded (${dq.automation_test_rows_pct}%)` },
  { v: num(dq.record_type_contamination_removed), l: 'Mistagged testimonial rows removed' },
  { v: num(dq.clean_rows_analyzed), l: 'Genuine opportunities analyzed' },
  { v: dq.location_missing_or_placeholder_pct + '%', l: 'Rows with blank/placeholder location' },
  { v: dq.outreach_editor_coverage_pct + '%', l: 'Rows with an outreach lead on file' },
  { v: num(dq.scholarship_extreme_outliers_excluded), l: 'Extreme scholarship outliers excluded' },
];
document.getElementById('dqGrid').innerHTML = dqItems.map(i => `
  <div class="dq-item">
    <div class="dq-value">${i.v}</div>
    <div class="dq-label">${i.l}</div>
  </div>`).join('');

/* ================================================================
   Charts. Wrapped in try/catch per-chart so if Chart.js failed to
   load (or one chart's data shape is off) the rest of the page —
   and every other chart — is unaffected.
   ================================================================ */
function safeChart(fn) {
  try {
    if (typeof Chart === 'undefined') {
      console.warn('Chart.js is not loaded — skipping chart.');
      return;
    }
    fn();
  } catch (err) {
    console.error('Chart failed to render:', err);
  }
}

safeChart(() => {
  Chart.defaults.font.family = "'Inter', 'Segoe UI', system-ui, sans-serif";
  Chart.defaults.color = '#5b6472';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
});

safeChart(() => new Chart(document.getElementById('chartTrend'), {
  type: 'line',
  data: {
    labels: DATA.trend.map(d => d.month),
    datasets: [{
      label: 'Opportunities created',
      data: DATA.trend.map(d => d.count),
      borderColor: '#e8672b',
      backgroundColor: 'rgba(232,103,43,0.12)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
      pointBackgroundColor: '#e8672b',
    }]
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: '#eef0f2' } }
    }
  }
}));

safeChart(() => new Chart(document.getElementById('chartCategory'), {
  type: 'doughnut',
  data: {
    labels: DATA.category_distribution.map(d => d.category),
    datasets: [{
      data: DATA.category_distribution.map(d => d.count),
      backgroundColor: PALETTE,
      borderWidth: 2,
      borderColor: '#fff'
    }]
  },
  options: { responsive: true, cutout: '62%', plugins: { legend: { position: 'bottom' } } }
}));

safeChart(() => new Chart(document.getElementById('chartApproval'), {
  type: 'bar',
  data: {
    labels: DATA.approval_distribution.map(d => d.status),
    datasets: [{
      data: DATA.approval_distribution.map(d => d.count),
      backgroundColor: ['#1c2333', '#e8672b', '#c7cbdb'],
      borderRadius: 6,
      maxBarThickness: 60
    }]
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, grid: { color: '#eef0f2' } }, x: { grid: { display: false } } }
  }
}));

safeChart(() => new Chart(document.getElementById('chartDuration'), {
  type: 'bar',
  data: {
    labels: DATA.duration_type_distribution.map(d => d.type),
    datasets: [{ data: DATA.duration_type_distribution.map(d => d.count), backgroundColor: '#4f6d7a', borderRadius: 6 }]
  },
  options: {
    indexAxis: 'y',
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true, grid: { color: '#eef0f2' } }, y: { grid: { display: false } } }
  }
}));

safeChart(() => new Chart(document.getElementById('chartLocation'), {
  type: 'doughnut',
  data: {
    labels: DATA.location_distribution.map(d => d.location),
    datasets: [{ data: DATA.location_distribution.map(d => d.count), backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff' }]
  },
  options: { responsive: true, cutout: '58%', plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } }
}));

safeChart(() => new Chart(document.getElementById('chartOutreach'), {
  type: 'bar',
  data: {
    labels: DATA.outreach_performance.map(d => d.editor),
    datasets: [{ data: DATA.outreach_performance.map(d => d.count), backgroundColor: '#e8672b', borderRadius: 6 }]
  },
  options: {
    indexAxis: 'y',
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#eef0f2' } }, y: { grid: { display: false } } }
  }
}));

safeChart(() => new Chart(document.getElementById('chartScholarshipHist'), {
  type: 'bar',
  data: {
    labels: DATA.scholarship_histogram.map(d => d.bucket),
    datasets: [{ data: DATA.scholarship_histogram.map(d => d.count), backgroundColor: '#e8672b', borderRadius: 6 }]
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, grid: { color: '#eef0f2' } }, x: { grid: { display: false } } }
  }
}));

safeChart(() => new Chart(document.getElementById('chartScholarshipCat'), {
  type: 'bar',
  data: {
    labels: DATA.scholarship_by_category.map(d => d.category),
    datasets: [{ label: 'Median award', data: DATA.scholarship_by_category.map(d => d.median), backgroundColor: '#1c2333', borderRadius: 6 }]
  },
  options: {
    indexAxis: 'y',
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true, grid: { color: '#eef0f2' } }, y: { grid: { display: false } } }
  }
}));
