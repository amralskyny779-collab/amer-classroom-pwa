/* ==========================================================================
   تطبيق الأستاذ عامر عبدالله — الإصدار v8
   واجهة الأقسام الـ 12 + طباعة ومشاركة الفصل الأول لوحده + قفل الدرجات +
   التحاضير + الجدول المدرسي + الكادر التدريسي + السلوك + الأرشيف + الصلاحيات
   ========================================================================== */

let v8StudentsClassFilter = 'all';
let v8StudentsSectionFilter = 'all';
let v8StudentsQuery = '';
let v8LessonsClassFilter = 'all';
let v8LessonsStatusFilter = 'all';
let v8BehaviorFilter = 'all';
let v8StaffQuery = '';
let v8PinUnlockedSession = false;
let v8PinBuffer = '';
let v8PinCallback = null;

const V8_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
const V8_PERIODS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة'];

/* ==========================================================================
   أيقونات SVG نظيفة وبسيطة للأقسام الـ 12
   ========================================================================== */
const V8_ICONS = {
  home: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9 21v-6h6v6"/></svg>`,
  students: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  classes: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/><path d="M9 11h.01M15 11h.01"/></svg>`,
  daily: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 2v4M15 2v4"/><path d="M9 13l2 2 4-4"/></svg>`,
  grades: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="12" y2="16"/></svg>`,
  exams: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6M9 17h4"/></svg>`,
  lessons: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a3 3 0 0 1 2 1 3 3 0 0 1 2-1h5.5A2.5 2.5 0 0 1 22 5.5V19a1.5 1.5 0 0 1-1.5 1.5H14a2 2 0 0 0-2 1.5 2 2 0 0 0-2-1.5H3.5A1.5 1.5 0 0 1 2 19V5.5z"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  timetable: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="9" y1="14" x2="15" y2="14"/></svg>`,
  staff: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-1.5A4.5 4.5 0 0 1 6.5 14h5A4.5 4.5 0 0 1 16 18.5V20"/><circle cx="18.5" cy="14.5" r="2.2"/><path d="M18.5 11.2v1M18.5 16.8v1M15.2 14.5h1M20.8 14.5h1"/></svg>`,
  behavior: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 5.5 6 .9-4.3 4.2 1 6-5.7-3-5.7 3 1-6L3 8.4l6-.9L12 2z"/></svg>`,
  reports: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/><line x1="3" y1="21" x2="21" y2="21"/></svg>`,
  archive: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><line x1="10" y1="13" x2="14" y2="13"/></svg>`,
  settings: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
};

function renderModuleHeaderHtml(title, subtitle = '', extraBtnHtml = '') {
  return `
    <div class="v8-module-head">
      <div class="v8-module-head-right">
        <button type="button" class="v8-back-btn" onclick="switchView('home')">← الرئيسية</button>
        <div style="min-width:0;">
          <h2 class="v8-module-title">${escapeHTML(title)}</h2>
          ${subtitle ? `<div class="item-meta">${escapeHTML(subtitle)}</div>` : ''}
        </div>
      </div>
      ${extraBtnHtml ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">${extraBtnHtml}</div>` : ''}
    </div>
  `;
}

/* ==========================================================================
   المظهر الليلي / النهاري + قفل التطبيق (PIN) + قفل الدرجات بعد الاعتماد
   ========================================================================== */
function applyThemeFromState() {
  const isDark = Boolean(state.settings?.darkMode);
  document.body.classList.toggle('dark-mode', isDark);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0f172a' : '#1e3a5f');
}

function toggleDarkMode() {
  state.settings.darkMode = !state.settings.darkMode;
  saveState();
  applyThemeFromState();
  showToast(state.settings.darkMode ? 'تم تفعيل الوضع الليلي 🌙' : 'تم تفعيل الوضع النهاري ☀️', 'success');
  renderCurrentView();
}

function getLockKey(classId, stage) {
  return `${classId}::${stage}`;
}

function isStageLocked(classId, stage) {
  if (!state.resultLocks || !classId) return false;
  if (stage === 'all') {
    return ['term1', 'midyear', 'term2', 'final'].some((st) => Boolean(state.resultLocks[getLockKey(classId, st)]?.locked));
  }
  return Boolean(state.resultLocks[getLockKey(classId, stage)]?.locked);
}

function countAllLockedStages() {
  if (!state.resultLocks) return 0;
  return Object.values(state.resultLocks).filter((x) => x && x.locked).length;
}

function toggleStageResultLock(classId, stage) {
  if (!state.resultLocks) state.resultLocks = {};
  const cls = state.classes.find((c) => c.id === classId);
  const clsName = cls?.name || '';
  const stLabel = STAGE_LABELS[stage] || stage;
  const currentlyLocked = isStageLocked(classId, stage);

  const applyToggle = () => {
    const stages = stage === 'all' ? ['term1', 'midyear', 'term2', 'final'] : [stage];
    if (currentlyLocked) {
      stages.forEach((st) => delete state.resultLocks[getLockKey(classId, st)]);
      saveState();
      showToast(`🔓 تم فتح قفل درجات ${stLabel} (${clsName})`, 'success');
    } else {
      stages.forEach((st) => {
        state.resultLocks[getLockKey(classId, st)] = {
          locked: true,
          lockedAt: todayISO(),
          by: state.settings.teacherName || 'الأستاذ'
        };
      });
      saveState();
      showToast(`🔒 تم اعتماد وقفل درجات ${stLabel} (${clsName}) — منع التعديل مفعّل ✓`, 'success');
    }
    renderCurrentView();
  };

  if (currentlyLocked && state.settings.pinCode) {
    requestPinVerification('أدخل الرمز السري لفتح قفل الدرجات المعتمدة', applyToggle);
  } else {
    applyToggle();
  }
}

function maybeShowPinLockScreen() {
  if (!state.settings?.pinCode || v8PinUnlockedSession) return;
  requestPinVerification('أدخل الرمز السري للدخول إلى التطبيق', () => {
    v8PinUnlockedSession = true;
  }, false);
}

function requestPinVerification(promptText, onSuccess, allowCancel = true) {
  v8PinBuffer = '';
  v8PinCallback = onSuccess;
  const ov = document.getElementById('pin-lock-overlay');
  if (!ov) {
    if (typeof onSuccess === 'function') onSuccess();
    return;
  }
  ov.hidden = false;
  ov.innerHTML = `
    <div class="pin-lock-card">
      <div style="font-size:2rem; margin-bottom:4px;">🔐</div>
      <h3 style="margin:0 0 4px; font-size:1.05rem; color:#1e3a5f;">${escapeHTML(state.settings.appName || 'الأستاذ عامر عبدالله')}</h3>
      <div id="pin-prompt-msg" style="font-size:0.8rem; color:#64748b; font-weight:700;">${escapeHTML(promptText)}</div>
      <div class="pin-dots" id="pin-dots">
        <span class="pin-dot"></span>
        <span class="pin-dot"></span>
        <span class="pin-dot"></span>
        <span class="pin-dot"></span>
      </div>
      <div class="pin-keypad">
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓']
          .map((k) => `<button type="button" class="pin-key" onclick="handlePinKey('${k}')">${k}</button>`)
          .join('')}
      </div>
      ${
        allowCancel
          ? `<button type="button" class="btn btn-secondary btn-block" style="margin-top:12px;" onclick="closePinLockOverlay()">إلغاء</button>`
          : ''
      }
    </div>
  `;
}

function closePinLockOverlay() {
  const ov = document.getElementById('pin-lock-overlay');
  if (ov) ov.hidden = true;
  v8PinBuffer = '';
  v8PinCallback = null;
}

function handlePinKey(key) {
  if (key === '⌫') {
    v8PinBuffer = v8PinBuffer.slice(0, -1);
  } else if (key === '✓') {
    verifyPinAttempt();
    return;
  } else if (v8PinBuffer.length < 4) {
    v8PinBuffer += key;
  }
  const dots = document.querySelectorAll('#pin-dots .pin-dot');
  dots.forEach((d, idx) => d.classList.toggle('filled', idx < v8PinBuffer.length));
  if (v8PinBuffer.length === 4) {
    setTimeout(verifyPinAttempt, 110);
  }
}

function verifyPinAttempt() {
  if (v8PinBuffer === String(state.settings.pinCode || '')) {
    const cb = v8PinCallback;
    closePinLockOverlay();
    if (typeof cb === 'function') cb();
  } else {
    v8PinBuffer = '';
    document.querySelectorAll('#pin-dots .pin-dot').forEach((d) => d.classList.remove('filled'));
    const msg = document.getElementById('pin-prompt-msg');
    if (msg) {
      msg.textContent = 'الرمز السري غير صحيح — حاول مجدداً';
      msg.style.color = '#b91c1c';
    }
  }
}

/* ==========================================================================
   طباعة ومشاركة درجات الفصل الأول لوحده (A4 + PNG HD + WhatsApp + Excel)
   ========================================================================== */
function getTerm1Context(classId = null, sectionFilter = null) {
  const cls = (classId ? state.classes.find((c) => c.id === classId) : null) || getSelectedClass() || state.classes[0];
  if (!cls) return null;
  const secFilter = sectionFilter || (cls.id === selectedClassId ? gradesSectionFilter : 'all') || 'all';
  const term1Cols = getColsForStage(cls, 'term1');
  const cols = term1Cols.length > 0 ? term1Cols : (cls.columns || []);
  const monthlyMeta = getStageMonthlyAvgMeta(cls, 'term1');
  const stats = calcGroupPassStats(cls, secFilter, 'term1');
  const secLabel = secFilter === 'all' ? 'جميع الشعب' : (cls.sections.find((s) => s.id === secFilter)?.name || 'الشعبة');
  const locked = isStageLocked(cls.id, 'term1');
  return { cls, secFilter, secLabel, cols, monthlyMeta, stats, locked };
}

function printTerm1OnlySheet(classId = null, sectionFilter = null, totalsOnly = false) {
  const ctx = getTerm1Context(classId, sectionFilter);
  if (!ctx) {
    showToast('لا يوجد صف دراسي للطباعة', 'error');
    return;
  }
  const { cls, secFilter, secLabel, cols, monthlyMeta, stats, locked } = ctx;

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; font-weight:700; color:#475569;">${escapeHTML(state.settings.schoolName)} • السنة الدراسية ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.18rem; font-weight:800; color:#1e3a5f;">
            ${totalsOnly ? 'خلاصة درجات الفصل الأول فقط' : 'كشف درجات الفصل الأول لوحده'} — ${escapeHTML(cls.name)} (${escapeHTML(secLabel)})
          </div>
          <div style="font-size:0.8rem; color:#334155;">
            المادة: <strong>${escapeHTML(cls.subject || state.settings.subject)}</strong> • المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong>
            ${locked ? ' • <strong style="color:#14532d;">[نتائج معتمدة ✓]</strong>' : ''}
          </div>
        </div>
        <div style="text-align:left; font-size:0.76rem; color:#475569;">
          <div>التاريخ: ${todayISO()}</div>
          <div>درجة النجاح: ${cls.passPercent ?? 50}%</div>
        </div>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:34px;">ت</th>
            <th>اسم الطالب</th>
            ${secFilter === 'all' ? '<th>الشعبة</th>' : ''}
            ${!totalsOnly ? cols.map((c) => `<th>${escapeHTML(c.name)}<br/><small>(${c.maxScore})</small></th>`).join('') : ''}
            ${!totalsOnly && monthlyMeta.active ? `<th>معدل الشهرين<br/><small>(÷2 من ${monthlyMeta.monthsMax})</small></th>` : ''}
            <th>درجة الفصل الأول</th>
            <th>التقدير / النتيجة</th>
          </tr>
        </thead>
        <tbody>
          ${
            stats.rows.length === 0
              ? '<tr><td colspan="10">لا يوجد طلاب في هذا الصف حالياً</td></tr>'
              : stats.rows
                  .map((row, idx) => {
                    const s = row.student;
                    const c = row.calc;
                    const resTxt = c.isExempt ? 'امتياز / إعفاء' : c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '-';
                    const resClr = c.isExempt ? '#b45309' : c.status === 'pass' ? '#14532d' : c.status === 'fail' ? '#b91c1c' : '#64748b';
                    return `
                      <tr>
                        <td>${idx + 1}</td>
                        <td class="name-col">${escapeHTML(s.name)}</td>
                        ${secFilter === 'all' ? `<td>${escapeHTML(row.sectionName)}</td>` : ''}
                        ${!totalsOnly ? cols.map((col) => `<td>${formatScore(s.scores?.[col.id])}</td>`).join('') : ''}
                        ${!totalsOnly && monthlyMeta.active ? `<td><strong>${c.monthsAvg !== null ? formatScore(c.monthsAvg) : '-'}</strong></td>` : ''}
                        <td><strong>${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</strong></td>
                        <td style="font-weight:800; color:${resClr};">${resTxt}</td>
                      </tr>
                    `;
                  })
                  .join('')
          }
        </tbody>
      </table>

      <div class="sheet-summary-grid" style="grid-template-columns:repeat(5, 1fr);">
        <div class="sheet-summary-box"><div>عدد الطلاب</div><strong>${stats.total}</strong></div>
        <div class="sheet-summary-box"><div>الناجحون</div><strong style="color:#14532d;">${stats.pass} (${stats.passRate}%)</strong></div>
        <div class="sheet-summary-box"><div>امتياز (≥${cls.exemptionPercent ?? 90})</div><strong style="color:#b45309;">${stats.exempt}</strong></div>
        <div class="sheet-summary-box"><div>الراسبون</div><strong style="color:#b91c1c;">${stats.fail} (${stats.failRate}%)</strong></div>
        <div class="sheet-summary-box"><div>متوسط ف1</div><strong>${formatScore(stats.avgScore)}</strong></div>
      </div>

      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(state.settings.teacherName)}</div></div>
        <div>إدارة المدرسة<div class="sig-line">الختم والتوقيع</div></div>
      </div>
    </div>
  `;
  closeModal();
  triggerOfficialPrint(html);
}

function buildTerm1ShareText(classId = null, sectionFilter = null, includeCols = true) {
  const ctx = getTerm1Context(classId, sectionFilter);
  if (!ctx) return '';
  const { cls, secLabel, cols, monthlyMeta, stats } = ctx;
  const lines = [
    `📘 كشف درجات الفصل الأول لوحده`,
    `🏫 ${state.settings.schoolName} | ${cls.name} — ${secLabel}`,
    `📚 المادة: ${cls.subject || state.settings.subject} | المدرس: ${state.settings.teacherName}`,
    `📅 السنة الدراسية: ${state.settings.academicYear}`,
    '━━━━━━━━━━━━━━━━━━━━'
  ];
  stats.rows.forEach((r, i) => {
    const c = r.calc;
    const statusIcon = c.isExempt ? '🏆' : c.status === 'pass' ? '✅' : c.status === 'fail' ? '❌' : '▫️';
    const scTxt = c.finalScore !== null ? `${formatScore(c.finalScore)}/${c.finalMax}` : '-';
    let detail = '';
    if (includeCols && cols.length > 0) {
      const parts = cols
        .filter((col) => r.student.scores?.[col.id] !== undefined && r.student.scores?.[col.id] !== '')
        .map((col) => `${col.name.replace(/\s*\(ف1\)/g, '')}: ${formatScore(r.student.scores[col.id])}`);
      if (monthlyMeta.active && c.monthsAvg !== null) parts.push(`المعدل÷2: ${formatScore(c.monthsAvg)}`);
      if (parts.length > 0) detail = ` (${parts.join(' | ')})`;
    }
    lines.push(`${i + 1}. ${r.student.name} — *${scTxt}* ${statusIcon}${detail}`);
  });
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push(`📊 الملخص: العدد ${stats.total} | ناجح ${stats.pass} (${stats.passRate}%) | امتياز ${stats.exempt} | راسب ${stats.fail} | المتوسط ${formatScore(stats.avgScore)}`);
  return lines.join('\n');
}

function renderTerm1TableCanvasDataUrl(classId = null, sectionFilter = null, totalsOnly = false) {
  const ctxData = getTerm1Context(classId, sectionFilter);
  if (!ctxData) return null;
  const { cls, secLabel, cols, monthlyMeta, stats } = ctxData;

  const displayCols = totalsOnly ? [] : cols;
  const colCount = 3 + displayCols.length + (!totalsOnly && monthlyMeta.active ? 1 : 0);
  const W = Math.max(920, 440 + colCount * 105);
  const rowH = 44;
  const headH = 148;
  const tblHeadH = 54;
  const footH = 112;
  const rowsCount = Math.max(1, stats.rows.length);
  const H = headH + tblHeadH + rowsCount * rowH + footH;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  // Background
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);

  // Top Header Banner
  const grad = g.createLinearGradient(0, 0, W, 128);
  grad.addColorStop(0, '#1e3a5f');
  grad.addColorStop(1, '#2c5b8c');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 128);

  g.direction = 'rtl';
  g.textAlign = 'right';
  g.fillStyle = '#fde68a';
  g.font = 'bold 20px Cairo, sans-serif';
  g.fillText(`${state.settings.schoolName || 'المدرسة'}  •  ${state.settings.academicYear || ''}`, W - 32, 38);

  g.fillStyle = '#ffffff';
  g.font = 'bold 30px Cairo, sans-serif';
  g.fillText(`كشف درجات الفصل الأول — ${cls.name} (${secLabel})`, W - 32, 80);

  g.fillStyle = '#dbeafe';
  g.font = '600 18px Cairo, sans-serif';
  g.fillText(`المادة: ${cls.subject || state.settings.subject}   •   المدرس: ${state.settings.teacherName}   •   التاريخ: ${todayISO()}`, W - 32, 112);

  // Table Layout (RTL: right to left)
  const marginX = 24;
  const tblW = W - marginX * 2;
  const numW = 54;
  const nameW = Math.round(tblW * 0.30);
  const resW = 120;
  const totW = 122;
  const remCols = displayCols.length + (!totalsOnly && monthlyMeta.active ? 1 : 0);
  const scoreColW = remCols > 0 ? Math.floor((tblW - numW - nameW - resW - totW) / remCols) : 0;

  const colDefs = [
    { label: 'ت', w: numW },
    { label: 'اسم الطالب', w: nameW, align: 'right' }
  ];
  displayCols.forEach((c) => {
    colDefs.push({ label: c.name.replace(/\s*\(ف1\)/g, ''), sub: `(${c.maxScore})`, w: scoreColW });
  });
  if (!totalsOnly && monthlyMeta.active) {
    colDefs.push({ label: 'معدل ÷2', sub: `(${monthlyMeta.monthsMax})`, w: scoreColW });
  }
  colDefs.push({ label: 'الفصل الأول', sub: '(100)', w: totW });
  colDefs.push({ label: 'النتيجة', w: resW });

  // Compute RTL x-ranges
  let curRight = W - marginX;
  colDefs.forEach((cd) => {
    cd.x1 = curRight;
    cd.x0 = curRight - cd.w;
    cd.cx = (cd.x0 + cd.x1) / 2;
    curRight = cd.x0;
  });

  // Table Header Row
  const y0 = headH;
  g.fillStyle = '#eef3f9';
  g.fillRect(marginX, y0, tblW, tblHeadH);
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 1.2;
  g.strokeRect(marginX, y0, tblW, tblHeadH);

  g.textBaseline = 'middle';
  colDefs.forEach((cd) => {
    g.strokeRect(cd.x0, y0, cd.w, tblHeadH);
    g.fillStyle = '#1e3a5f';
    g.textAlign = 'center';
    g.font = 'bold 17px Cairo, sans-serif';
    if (cd.sub) {
      g.fillText(cd.label, cd.cx, y0 + 20, cd.w - 10);
      g.fillStyle = '#64748b';
      g.font = '600 13px Cairo, sans-serif';
      g.fillText(cd.sub, cd.cx, y0 + 40, cd.w - 10);
    } else {
      g.fillText(cd.label, cd.cx, y0 + tblHeadH / 2, cd.w - 10);
    }
  });

  // Data Rows
  stats.rows.forEach((row, rIdx) => {
    const ry = y0 + tblHeadH + rIdx * rowH;
    g.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
    g.fillRect(marginX, ry, tblW, rowH);

    const s = row.student;
    const c = row.calc;
    const resTxt = c.isExempt ? 'امتياز' : c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '-';
    const resClr = c.isExempt ? '#b45309' : c.status === 'pass' ? '#15803d' : c.status === 'fail' ? '#b91c1c' : '#64748b';

    const vals = [String(rIdx + 1), s.name];
    displayCols.forEach((col) => vals.push(formatScore(s.scores?.[col.id])));
    if (!totalsOnly && monthlyMeta.active) vals.push(c.monthsAvg !== null ? formatScore(c.monthsAvg) : '-');
    vals.push(c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-');
    vals.push(resTxt);

    colDefs.forEach((cd, ci) => {
      g.strokeStyle = '#dbe3ee';
      g.strokeRect(cd.x0, ry, cd.w, rowH);
      const txt = vals[ci] || '-';
      if (ci === 1) {
        g.textAlign = 'right';
        g.fillStyle = '#0f172a';
        g.font = 'bold 17px Cairo, sans-serif';
        g.fillText(txt, cd.x1 - 12, ry + rowH / 2, cd.w - 20);
      } else if (ci === colDefs.length - 1) {
        g.textAlign = 'center';
        g.fillStyle = resClr;
        g.font = 'bold 17px Cairo, sans-serif';
        g.fillText(txt, cd.cx, ry + rowH / 2, cd.w - 10);
      } else if (ci === colDefs.length - 2) {
        g.textAlign = 'center';
        g.fillStyle = '#1e3a5f';
        g.font = 'bold 18px Cairo, sans-serif';
        g.fillText(txt, cd.cx, ry + rowH / 2, cd.w - 10);
      } else {
        g.textAlign = 'center';
        g.fillStyle = '#334155';
        g.font = '600 17px Cairo, sans-serif';
        g.fillText(txt, cd.cx, ry + rowH / 2, cd.w - 10);
      }
    });
  });

  // Footer Summary Bar
  const fy = y0 + tblHeadH + rowsCount * rowH + 18;
  g.fillStyle = '#f1f5f9';
  g.fillRect(marginX, fy, tblW, 56);
  g.strokeStyle = '#cbd5e1';
  g.strokeRect(marginX, fy, tblW, 56);

  g.textAlign = 'center';
  g.fillStyle = '#0f172a';
  g.font = 'bold 18px Cairo, sans-serif';
  const sumTxt = `عدد الطلاب: ${stats.total}   •   الناجحون: ${stats.pass} (${stats.passRate}%)   •   امتياز: ${stats.exempt}   •   الراسبون: ${stats.fail}   •   متوسط الفصل الأول: ${formatScore(stats.avgScore)}`;
  g.fillText(sumTxt, W / 2, fy + 28, tblW - 24);

  g.fillStyle = '#64748b';
  g.font = '600 15px Cairo, sans-serif';
  g.fillText(`تم الإنشاء عبر تطبيق ${state.settings.teacherName} لإدارة الصفوف والدرجات`, W / 2, fy + 78);

  return canvas.toDataURL('image/png');
}

function openTerm1ShareModal(presetClassId = null, presetSectionFilter = null) {
  const cls = (presetClassId ? state.classes.find((c) => c.id === presetClassId) : null) || getSelectedClass() || state.classes[0];
  if (!cls) {
    showToast('أضف صفاً دراسياً أولاً', 'error');
    return;
  }
  const secFilter = presetSectionFilter || (cls.id === selectedClassId ? gradesSectionFilter : 'all') || 'all';
  const ctx = getTerm1Context(cls.id, secFilter);
  const pngUrl = renderTerm1TableCanvasDataUrl(cls.id, secFilter, false);

  openModal(
    `📤 طباعة ومشاركة الفصل الأول لوحده`,
    `
    <div class="form-row" style="margin-bottom:10px;">
      <div class="form-group" style="margin-bottom:0;">
        <label class="form-label">الصف الدراسي</label>
        <select id="t1-share-cls" class="select" onchange="openTerm1ShareModal(this.value, 'all')">
          ${state.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group" style="margin-bottom:0;">
        <label class="form-label">الشعبة</label>
        <select id="t1-share-sec" class="select" onchange="openTerm1ShareModal('${cls.id}', this.value)">
          <option value="all" ${secFilter === 'all' ? 'selected' : ''}>جميع الشعب</option>
          ${cls.sections.map((s) => `<option value="${s.id}" ${secFilter === s.id ? 'selected' : ''}>${escapeHTML(s.name)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="v8-kpi-strip" style="margin-bottom:10px;">
      <div class="v8-kpi-box"><div class="v8-kpi-val">${ctx.stats.total}</div><div class="v8-kpi-lbl">الطلاب</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--emerald-text);">${ctx.stats.passRate}%</div><div class="v8-kpi-lbl">نجاح ف1</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--gold);">${ctx.stats.exempt}</div><div class="v8-kpi-lbl">امتياز</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val">${formatScore(ctx.stats.avgScore)}</div><div class="v8-kpi-lbl">المتوسط</div></div>
    </div>

    <div class="ocr-quick-col-box" style="margin-bottom:10px;">
      <strong style="display:block; font-size:0.82rem; color:var(--primary); margin-bottom:7px;">🖨 الطباعة الرسمية (الفصل الأول فقط — A4)</strong>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
        <button type="button" class="btn btn-primary btn-sm" onclick="printTerm1OnlySheet('${cls.id}', '${secFilter}', false)">🖨 طباعة تفصيلية</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="printTerm1OnlySheet('${cls.id}', '${secFilter}', true)">📄 طباعة المجموع فقط</button>
      </div>
    </div>

    <div class="ocr-quick-col-box" style="margin-bottom:10px;">
      <strong style="display:block; font-size:0.82rem; color:var(--emerald-text); margin-bottom:7px;">📤 مشاركة الفصل الأول (واتساب / تليكرام / صورة / Excel)</strong>
      <div style="display:flex; flex-direction:column; gap:7px;">
        <button type="button" class="btn btn-emerald btn-block" onclick="shareTerm1ImageNative('${cls.id}', '${secFilter}')">📲 مشاركة كشف الفصل الأول كصورة مباشرة</button>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="shareTerm1WhatsAppText('${cls.id}', '${secFilter}')">💬 إرسال نص واتساب</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="downloadTerm1Png('${cls.id}', '${secFilter}')">🖼 حفظ صورة PNG</button>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="copyTerm1ShareText('${cls.id}', '${secFilter}')">📋 نسخ النص</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="exportTerm1OnlyCsv('${cls.id}', '${secFilter}')">📥 ملف Excel (ف1)</button>
        </div>
      </div>
    </div>

    ${
      pngUrl
        ? `<div>
            <div class="item-meta" style="margin-bottom:4px;">معاينة صورة كشف الفصل الأول الجاهزة للمشاركة:</div>
            <img src="${pngUrl}" alt="معاينة كشف الفصل الأول" class="v8-png-preview" />
          </div>`
        : ''
    }
    `
  );
}

async function shareTerm1ImageNative(classId, sectionFilter) {
  const ctx = getTerm1Context(classId, sectionFilter);
  if (!ctx) return;
  const dataUrl = renderTerm1TableCanvasDataUrl(classId, sectionFilter, false);
  const text = buildTerm1ShareText(classId, sectionFilter, false);
  try {
    if (dataUrl && navigator.share) {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `term1-${ctx.cls.name}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `كشف درجات الفصل الأول — ${ctx.cls.name}`,
          text: `كشف درجات الفصل الأول — ${ctx.cls.name} (${ctx.secLabel})`,
          files: [file]
        });
        showToast('تم فتح قائمة المشاركة ✓', 'success');
        return;
      }
      await navigator.share({ title: `كشف الفصل الأول — ${ctx.cls.name}`, text });
      showToast('تمت المشاركة بنجاح ✓', 'success');
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  // Clean desktop/unsupported fallback: download PNG + copy text
  downloadTerm1Png(classId, sectionFilter);
}

function downloadTerm1Png(classId, sectionFilter) {
  const ctx = getTerm1Context(classId, sectionFilter);
  if (!ctx) return;
  const dataUrl = renderTerm1TableCanvasDataUrl(classId, sectionFilter, false);
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `الفصل_الأول_${ctx.cls.name}_${ctx.secLabel}_${todayISO()}.png`;
  a.click();
  showToast('تم حفظ صورة كشف الفصل الأول عالية الدقة ✓', 'success');
}

function shareTerm1WhatsAppText(classId, sectionFilter) {
  const text = buildTerm1ShareText(classId, sectionFilter, true);
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  showToast('جاري فتح واتساب لمشاركة درجات الفصل الأول ✓', 'success');
}

function copyTerm1ShareText(classId, sectionFilter) {
  const text = buildTerm1ShareText(classId, sectionFilter, true);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast('تم نسخ كشف الفصل الأول — جاهز للصق في واتساب وتليكرام ✓', 'success'),
      () => prompt('انسخ النص التالي:', text)
    );
  } else {
    prompt('انسخ النص التالي:', text);
  }
}

function exportTerm1OnlyCsv(classId, sectionFilter) {
  const prevCls = selectedClassId;
  const prevSec = gradesSectionFilter;
  selectedClassId = classId;
  gradesSectionFilter = sectionFilter;
  exportGradebookCSV('term1');
  selectedClassId = prevCls;
  gradesSectionFilter = prevSec;
}

function printStudentTerm1Card(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const cols = getColsForStage(cls, 'term1');
  const calc = calcStudentTotals(s, cls, 'term1');
  const dSt = getStudentDailyStats(s.id);

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">بطاقة درجات الفصل الأول فقط</div>
          <div style="font-size:0.82rem;">المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong> • المادة: <strong>${escapeHTML(cls?.subject || state.settings.subject)}</strong></div>
        </div>
        <div style="font-size:0.78rem; text-align:left;">التاريخ: ${todayISO()}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px; font-size:0.86rem;">
        <div>اسم الطالب: <strong>${escapeHTML(s.name)}</strong></div>
        <div>الصف والشعبة: <strong>${escapeHTML(cls?.name || '')} — ${escapeHTML(sec?.name || '')}</strong></div>
      </div>
      <table class="sheet-table">
        <thead><tr><th>خانة الفصل الأول</th><th>الدرجة</th><th>العظمى</th></tr></thead>
        <tbody>
          ${cols.map((c) => `<tr><td class="name-col">${escapeHTML(c.name)}</td><td><strong>${formatScore(s.scores?.[c.id])}</strong></td><td>${c.maxScore}</td></tr>`).join('')}
          ${calc.monthsAvg !== null ? `<tr><td class="name-col">معدل الشهرين (÷2)</td><td><strong>${formatScore(calc.monthsAvg)}</strong></td><td>${calc.monthsMax || 60}</td></tr>` : ''}
          <tr style="background:#eef3f9; font-weight:800;">
            <td class="name-col">مجموع الفصل الأول النهائي</td>
            <td>${formatScore(calc.finalScore)} / ${calc.finalMax}</td>
            <td>${escapeHTML(calc.gradeLabel)}</td>
          </tr>
        </tbody>
      </table>
      <div class="sheet-summary-grid" style="grid-template-columns:repeat(3, 1fr);">
        <div class="sheet-summary-box"><div>أيام الحضور / الغياب</div><strong>${dSt.presentDays} / ${dSt.absentDays}</strong></div>
        <div class="sheet-summary-box"><div>نسبة التحضير</div><strong>${dSt.prepAvgPct !== null ? `${dSt.prepAvgPct}%` : '-'}</strong></div>
        <div class="sheet-summary-box"><div>السلوك العام</div><strong>${escapeHTML(s.behaviorRating || 'ممتاز')}</strong></div>
      </div>
      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(state.settings.teacherName)}</div></div>
        <div>توقيع ولي الأمر<div class="sig-line">الاسم والتوقيع</div></div>
      </div>
    </div>
  `;
  triggerOfficialPrint(html);
}

function shareStudentTerm1WhatsApp(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const cols = getColsForStage(cls, 'term1');
  const calc = calcStudentTotals(s, cls, 'term1');
  const lines = [
    `السلام عليكم ورحمة الله وبركاته`,
    `📘 *بطاقة درجات الفصل الأول*`,
    `👤 الطالب: *${s.name}*`,
    `🏫 ${cls?.name || ''} — ${sec?.name || ''} | ${cls?.subject || state.settings.subject}`,
    '━━━━━━━━━━━━'
  ];
  cols.forEach((c) => {
    lines.push(`• ${c.name.replace(/\s*\(ف1\)/g, '')}: ${formatScore(s.scores?.[c.id])} / ${c.maxScore}`);
  });
  if (calc.monthsAvg !== null) lines.push(`• معدل الشهرين (÷2): ${formatScore(calc.monthsAvg)}`);
  lines.push(`⭐ *درجة الفصل الأول: ${formatScore(calc.finalScore)} / ${calc.finalMax}* (${calc.gradeLabel})`);
  lines.push(`— ${state.settings.teacherName}`);
  const msg = lines.join('\n');
  if (s.guardianPhone && formatWhatsAppPhone(s.guardianPhone)) {
    openWhatsApp(s.guardianPhone, msg);
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }
}

/* ==========================================================================
   القائمة الرئيسية الـ 12 (الواجهة الجديدة + نافذة الأقسام السريعة)
   ========================================================================== */
function getV8MenuItems() {
  const totalStudents = state.students.length;
  const totalSections = state.classes.reduce((acc, c) => acc + (c.sections?.length || 0), 0);
  const todayAtt = getTodayAbsenceSummary();
  const lockedCnt = countAllLockedStages();
  const behaviorLogsCnt = state.students.reduce((a, s) => a + (s.behaviorLogs?.length || 0), 0);
  const ttSlotsCnt = Object.keys(state.timetable || {}).length;

  let allGraded = 0;
  let allPass = 0;
  let allExempt = 0;
  state.classes.forEach((cls) => {
    const st = calcGroupPassStats(cls, 'all');
    allGraded += st.graded;
    allPass += st.pass;
    allExempt += st.exempt;
  });
  const passRate = allGraded > 0 ? Math.round((allPass / allGraded) * 100) : 0;

  return [
    { id: 'home', title: 'الرئيسية', sub: 'الملخص العام', icon: V8_ICONS.home, badge: '' },
    { id: 'students', title: 'الطلاب', sub: 'سجل وبطاقات الطلاب', icon: V8_ICONS.students, badge: `${totalStudents}` },
    { id: 'classes', title: 'الصفوف والشعب', sub: `${state.classes.length} صفوف • ${totalSections} شعب`, icon: V8_ICONS.classes, badge: `${totalSections}` },
    { id: 'daily', title: 'الحضور والغياب', sub: `غياب سريع + واتساب`, icon: V8_ICONS.daily, badge: todayAtt.absent > 0 ? `${todayAtt.absent}` : '' },
    { id: 'grades', title: 'الدرجات والنتائج', sub: 'ف1، تقريب، قفل النتائج', icon: V8_ICONS.grades, badge: `${passRate}%` },
    { id: 'exams', title: 'الأسئلة الامتحانية', sub: 'كتابة، خطوط، صور، طباعة', icon: V8_ICONS.exams, badge: `${(state.exams || []).length}` },
    { id: 'lessons', title: 'التحاضير', sub: 'دفتر الخطط اليومية', icon: V8_ICONS.lessons, badge: `${(state.lessonPlans || []).length}` },
    { id: 'timetable', title: 'الجدول المدرسي', sub: 'حصص الأسبوع', icon: V8_ICONS.timetable, badge: `${ttSlotsCnt}` },
    { id: 'staff', title: 'الكادر التدريسي', sub: 'دليل الزملاء والإدارة', icon: V8_ICONS.staff, badge: `${(state.staff || []).length}` },
    { id: 'behavior', title: 'السلوك والانضباط', sub: 'الملاحظات والتكريم', icon: V8_ICONS.behavior, badge: behaviorLogsCnt > 0 ? `${behaviorLogsCnt}` : '' },
    { id: 'reports', title: 'تقارير النهاية والإحصاء', sub: 'نهاية العام والفصل', icon: V8_ICONS.reports, badge: allExempt > 0 ? `🏆 ${allExempt}` : '' },
    { id: 'archive', title: 'الأرشيف والسجلات', sub: 'حفظ الفصول والسنوات', icon: V8_ICONS.archive, badge: `${(state.archives || []).length}` },
    { id: 'settings', title: 'الإعدادات والصلاحيات', sub: lockedCnt > 0 ? `${lockedCnt} مراحل مقفولة` : 'القفل والتقريب والنسخ', icon: V8_ICONS.settings, badge: state.settings?.pinCode ? '🔐' : '' }
  ];
}

function renderV8MenuGridHtml(activeView = currentView, closeOnPick = false) {
  const items = getV8MenuItems();
  return `
    <div class="v8-menu-grid">
      ${items
        .map(
          (item) => `
        <button
          type="button"
          class="v8-menu-tile ${activeView === item.id ? 'active-tile' : ''}"
          data-v8-tile="${item.id}"
          onclick="${closeOnPick ? 'closeModal(); ' : ''}switchView('${item.id}')"
        >
          <span class="v8-tile-icon">${item.icon}</span>
          <span class="v8-tile-text">
            <span class="v8-tile-title-row">
              <span class="v8-tile-title">${item.title}</span>
              ${item.badge ? `<span class="v8-tile-badge">${escapeHTML(item.badge)}</span>` : ''}
            </span>
            <span class="v8-tile-sub" style="display:block;">${escapeHTML(item.sub)}</span>
          </span>
        </button>
      `
        )
        .join('')}
    </div>
  `;
}

function openAllSectionsDrawer() {
  openModal('أقسام البرنامج المتكامل', renderV8MenuGridHtml(currentView, true));
}

function renderHomeViewV8() {
  const el = document.getElementById('view-home');
  if (!el) return;
  const totalStudents = state.students.length;
  const totalSections = state.classes.reduce((acc, c) => acc + (c.sections?.length || 0), 0);
  const todayAtt = getTodayAbsenceSummary();
  const lockedCnt = countAllLockedStages();

  let allGraded = 0;
  let allPass = 0;
  const classSummaries = state.classes.map((cls) => {
    const st = calcGroupPassStats(cls, 'all');
    allGraded += st.graded;
    allPass += st.pass;
    return { cls, st };
  });
  const overallPassRate = allGraded > 0 ? Math.round((allPass / allGraded) * 100) : 0;
  const avatar = String(state.settings?.avatarDataUrl || '').trim();
  const firstClass = state.classes[0];

  el.innerHTML = `
    <div class="v8-hero-shell">
      <div class="v8-hero-top">
        <div class="v8-hero-identity">
          ${
            avatar
              ? `<img src="${avatar}" alt="صورة الأستاذ" class="v8-hero-avatar" onclick="openAppIconModal()" />`
              : `<div class="v8-hero-avatar-fallback" onclick="openAppIconModal()" title="اضغط لتغيير الصورة">أ.ع</div>`
          }
          <div style="min-width:0;">
            <div class="v8-hero-school">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.subject)}</div>
            <h2 class="v8-hero-name">${escapeHTML(state.settings.teacherName)}</h2>
          </div>
        </div>
        <span class="v8-year-pill">${escapeHTML(state.settings.academicYear)}</span>
      </div>
      <div class="v8-kpi-strip">
        <div class="v8-kpi-box">
          <div class="v8-kpi-val">${totalStudents}</div>
          <div class="v8-kpi-lbl">الطلاب</div>
        </div>
        <div class="v8-kpi-box">
          <div class="v8-kpi-val" style="color:var(--emerald-text);">${overallPassRate}%</div>
          <div class="v8-kpi-lbl">نسبة النجاح</div>
        </div>
        <div class="v8-kpi-box">
          <div class="v8-kpi-val" style="color:${todayAtt.absent > 0 ? 'var(--danger)' : 'var(--text)'};">${todayAtt.absent}</div>
          <div class="v8-kpi-lbl">غياب اليوم</div>
        </div>
        <div class="v8-kpi-box">
          <div class="v8-kpi-val" style="color:var(--primary);">${totalSections}</div>
          <div class="v8-kpi-lbl">الشعب</div>
        </div>
      </div>
    </div>

    <div id="home-install-banner-slot">${renderInstallPwaBannerHtml()}</div>

    <div class="home-search-wrap">
      <div class="search-box">
        <span class="search-box-ico" aria-hidden="true">🔍</span>
        <input
          id="home-search-input"
          type="search"
          class="input search-box-input"
          placeholder="ابحث بكتابة اسم الطالب في جميع الصفوف والشعب..."
          value="${escapeHTML(homeSearchQuery)}"
          oninput="handleHomeSearchInput(this.value)"
          autocomplete="off"
        />
        <button type="button" id="home-search-clear" class="search-clear-btn" ${homeSearchQuery.trim() ? '' : 'hidden'} onclick="clearHomeSearch()" aria-label="مسح البحث">×</button>
      </div>
      <div id="home-search-results" class="home-search-results">
        ${homeSearchQuery.trim() ? renderGlobalSearchCardsHtml(homeSearchQuery) : ''}
      </div>
    </div>

    <!-- Spotlight: Quick Actions (Attendance, Term 1, End Reports, Exams) -->
    <div class="v8-term1-spotlight">
      <div class="v8-term1-spotlight-head">
        <div class="v8-term1-spotlight-title">⚡ اختصارات سريعة للأستاذ</div>
        ${lockedCnt > 0 ? `<span class="badge badge-exempt">🔒 ${lockedCnt} نتائج معتمدة</span>` : ''}
      </div>
      <div class="v8-term1-actions">
        <button type="button" class="btn btn-xs btn-emerald" onclick="switchView('daily')">⚡ غياب سريع + واتساب</button>
        <button type="button" class="btn btn-xs btn-primary" onclick="openTerm1ShareModal('${firstClass?.id || ''}', 'all')">📤 طباعة ومشاركة ف1</button>
        <button type="button" class="btn btn-xs btn-gold" onclick="switchView('exams')">📝 الأسئلة الامتحانية</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="switchView('reports')">📊 تقارير النهاية</button>
      </div>
    </div>

    <!-- Modern Modular Dashboard Grid -->
    <div class="v8-section-heading">
      <h2>القائمة الرئيسية</h2>
      <span>13 قسماً متكاملاً</span>
    </div>
    ${renderV8MenuGridHtml('home', false)}

    <div class="v8-section-heading">
      <h2>ملخص الصفوف الدراسية</h2>
      <button type="button" class="btn btn-xs btn-primary" onclick="openClassModal()">+ صف جديد</button>
    </div>

    ${
      classSummaries.length === 0
        ? '<div class="empty-state">لا توجد صفوف دراسية بعد — اضغط <strong>+ صف جديد</strong> للبدء.</div>'
        : classSummaries
            .map(({ cls, st }) => `
              <div class="item-card">
                <div class="item-top">
                  <div>
                    <h3 class="item-title">${escapeHTML(cls.name)}</h3>
                    <div class="item-meta">${escapeHTML(cls.subject || state.settings.subject)} • ${cls.sections.length} شعبة • ${st.total} طالب</div>
                  </div>
                  <div style="display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end;">
                    <span class="badge badge-pass">نجاح ${st.passRate}%</span>
                    ${st.exempt > 0 ? `<span class="badge badge-exempt">🏆 إعفاء ${st.exempt}</span>` : ''}
                    <span class="badge badge-fail">رسوب ${st.failRate}%</span>
                  </div>
                </div>
                <div class="ratio-bar">
                  <div class="ratio-bar-pass" style="width:${st.graded > 0 ? st.passRate : 0}%;"></div>
                  <div class="ratio-bar-fail" style="width:${st.graded > 0 ? st.failRate : 0}%;"></div>
                </div>
                <div class="section-pills">
                  ${cls.sections
                    .map((sec) => {
                      const secCnt = getSectionStudents(cls.id, sec.id).length;
                      return `<button type="button" class="sec-pill" onclick="jumpToSectionGrades('${cls.id}', '${sec.id}')">${escapeHTML(sec.name)} (${secCnt})</button>`;
                    })
                    .join('')}
                  <button type="button" class="btn btn-xs btn-primary" onclick="printTerm1OnlySheet('${cls.id}', 'all')">🖨 ف1</button>
                  <button type="button" class="btn btn-xs btn-emerald" onclick="openTerm1ShareModal('${cls.id}', 'all')">📤 مشاركة ف1</button>
                </div>
              </div>
            `)
            .join('')
    }
  `;
}

/* ==========================================================================
   قسم 2: الطلاب (دليل موحد لكل الطلاب مع بطاقات الفصل الأول والمشاركة)
   ========================================================================== */
function renderStudentsViewV8() {
  const el = document.getElementById('view-students');
  if (!el) return;
  const activeCls = v8StudentsClassFilter !== 'all' ? state.classes.find((c) => c.id === v8StudentsClassFilter) : null;
  if (v8StudentsClassFilter !== 'all' && !activeCls) {
    v8StudentsClassFilter = 'all';
    v8StudentsSectionFilter = 'all';
  }

  let list = state.students.slice();
  if (v8StudentsClassFilter !== 'all') {
    list = list.filter((s) => s.classId === v8StudentsClassFilter);
    if (v8StudentsSectionFilter !== 'all') {
      list = list.filter((s) => s.sectionId === v8StudentsSectionFilter);
    }
  }
  if (v8StudentsQuery.trim()) {
    list = list.filter((s) => {
      const c = state.classes.find((x) => x.id === s.classId);
      const sc = c?.sections?.find((x) => x.id === s.sectionId);
      return matchesStudentSearch(s, v8StudentsQuery, c?.name || '', sc?.name || '');
    });
  }

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'الطلاب',
      `الإجمالي: ${state.students.length} طالب • المعروض: ${list.length}`,
      `<button type="button" class="btn btn-xs btn-emerald" onclick="openManualEntryModal('single')">+ طالب ودرجاته</button>`
    )}

    <div class="selector-bar">
      <div class="selector-row" style="margin-bottom:8px;">
        <div>
          <label class="selector-label">الصف الدراسي</label>
          <select class="select" style="height:35px;" onchange="v8StudentsClassFilter=this.value; v8StudentsSectionFilter='all'; renderStudentsViewV8()">
            <option value="all" ${v8StudentsClassFilter === 'all' ? 'selected' : ''}>كل الصفوف (${state.students.length})</option>
            ${state.classes.map((c) => `<option value="${c.id}" ${v8StudentsClassFilter === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="selector-label">الشعبة</label>
          <select class="select" style="height:35px;" ${!activeCls ? 'disabled' : ''} onchange="v8StudentsSectionFilter=this.value; renderStudentsViewV8()">
            <option value="all">جميع الشعب</option>
            ${(activeCls?.sections || []).map((sc) => `<option value="${sc.id}" ${v8StudentsSectionFilter === sc.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="search-box" style="margin-bottom:8px;">
        <span class="search-box-ico" aria-hidden="true">🔍</span>
        <input
          type="search"
          class="input search-box-input"
          placeholder="ابحث باسم الطالب..."
          value="${escapeHTML(v8StudentsQuery)}"
          oninput="v8StudentsQuery=this.value; renderStudentsViewV8()"
        />
      </div>

      <div style="display:flex; flex-wrap:wrap; gap:6px;">
        <button type="button" class="btn btn-xs btn-emerald" onclick="openManualEntryModal('single')">✍️ إضافة يدوية</button>
        <button type="button" class="btn btn-xs btn-primary" onclick="openManualEntryModal('bulk')">📋 إضافة قائمة كاملة</button>
        <button type="button" class="btn btn-xs btn-gold" onclick="openPhotoImportModal('names')">📷 استيراد أسماء من صور</button>
      </div>
    </div>

    <div class="v8-card-list">
      ${
        list.length === 0
          ? '<div class="empty-state">لا يوجد طلاب مطابقون للبحث أو الفلتر الحالي.</div>'
          : list
              .map((s, idx) => {
                const c = state.classes.find((x) => x.id === s.classId);
                const sc = c?.sections?.find((x) => x.id === s.sectionId);
                const t1 = c ? calcStudentTotals(s, c, 'term1') : null;
                const dSt = getStudentDailyStats(s.id);
                const alertAbs = dSt.absentDays >= (state.settings.absenceAlertLimit || 5);
                return `
                  <div class="v8-list-card">
                    <div class="v8-list-card-top">
                      <div style="cursor:pointer;" onclick="openStudentProfileModal('${s.id}')">
                        <div style="font-weight:800; font-size:0.9rem; color:var(--text);">${idx + 1}. ${escapeHTML(s.name)}</div>
                        <div class="item-meta">${escapeHTML(c?.name || '')} — ${escapeHTML(sc?.name || '')} • السلوك: ${escapeHTML(s.behaviorRating || 'ممتاز')} • الغياب: ${dSt.absentDays}</div>
                      </div>
                      <div style="display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end;">
                        ${t1 && t1.finalScore !== null ? `<span class="badge ${t1.status === 'fail' ? 'badge-fail' : t1.isExempt ? 'badge-exempt' : 'badge-pass'}">ف1: ${formatScore(t1.finalScore)}</span>` : ''}
                        ${alertAbs ? '<span class="badge badge-fail">⚠️ إنذار غياب</span>' : ''}
                      </div>
                    </div>
                    <div class="v8-pill-row">
                      <button type="button" class="btn btn-xs btn-primary" onclick="printStudentTerm1Card('${s.id}')">🖨 بطاقة ف1</button>
                      <button type="button" class="btn btn-xs btn-emerald" onclick="shareStudentTerm1WhatsApp('${s.id}')">💬 واتساب ف1</button>
                      <button type="button" class="btn btn-xs btn-secondary" onclick="jumpToStudentInGrades('${s.id}')">📊 الدرجات</button>
                      <button type="button" class="btn btn-xs btn-secondary" onclick="openQuickRenameModal('${s.id}')">✎ تعديل</button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;
}

/* ==========================================================================
   قسم 6: التحاضير اليومية (دفتر خطط الدروس)
   ========================================================================== */
function renderLessonsViewV8() {
  const el = document.getElementById('view-lessons');
  if (!el) return;
  const plans = (state.lessonPlans || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const filtered = plans.filter((lp) => {
    if (v8LessonsClassFilter !== 'all' && lp.classId !== v8LessonsClassFilter) return false;
    if (v8LessonsStatusFilter !== 'all' && lp.status !== v8LessonsStatusFilter) return false;
    return true;
  });

  const doneCnt = plans.filter((p) => p.status === 'done').length;

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'التحاضير اليومية',
      `المجموع: ${plans.length} تحضير • المكتمل: ${doneCnt}`,
      `<button type="button" class="btn btn-xs btn-primary" onclick="openLessonPlanModal()">+ تحضير جديد</button>`
    )}

    <div class="v8-filter-chips">
      <button type="button" class="v8-chip ${v8LessonsClassFilter === 'all' ? 'active' : ''}" onclick="v8LessonsClassFilter='all'; renderLessonsViewV8()">كل الصفوف</button>
      ${state.classes.map((c) => `<button type="button" class="v8-chip ${v8LessonsClassFilter === c.id ? 'active' : ''}" onclick="v8LessonsClassFilter='${c.id}'; renderLessonsViewV8()">${escapeHTML(c.name)}</button>`).join('')}
      <button type="button" class="v8-chip ${v8LessonsStatusFilter === 'planned' ? 'active' : ''}" onclick="v8LessonsStatusFilter = v8LessonsStatusFilter==='planned'?'all':'planned'; renderLessonsViewV8()">قيد التحضير</button>
      <button type="button" class="v8-chip ${v8LessonsStatusFilter === 'done' ? 'active' : ''}" onclick="v8LessonsStatusFilter = v8LessonsStatusFilter==='done'?'all':'done'; renderLessonsViewV8()">تم التدريس ✓</button>
    </div>

    <div class="v8-card-list">
      ${
        filtered.length === 0
          ? '<div class="empty-state">لا توجد تحاضير يومية بعد — اضغط <strong>+ تحضير جديد</strong> لإضافة خطة درس.</div>'
          : filtered
              .map((lp) => {
                const cls = state.classes.find((c) => c.id === lp.classId);
                const isDone = lp.status === 'done';
                return `
                  <div class="v8-list-card">
                    <div class="v8-list-card-top">
                      <div>
                        <div style="font-weight:800; font-size:0.92rem; color:var(--primary);">${escapeHTML(lp.title)}</div>
                        <div class="item-meta">${escapeHTML(cls?.name || 'عام')} • ${escapeHTML(lp.branch || state.settings.subject)} • 📅 ${escapeHTML(lp.date || todayISO())}</div>
                      </div>
                      <button type="button" class="badge ${isDone ? 'badge-pass' : 'badge-exempt'}" style="border:none; cursor:pointer;" onclick="toggleLessonStatus('${lp.id}')">
                        ${isDone ? '✓ تم التدريس' : '⏳ مخطط'}
                      </button>
                    </div>
                    ${lp.objectives ? `<div style="font-size:0.8rem; color:var(--text-secondary); margin-top:7px;"><strong>الأهداف:</strong> ${escapeHTML(lp.objectives)}</div>` : ''}
                    ${lp.homework ? `<div style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px;"><strong>الواجب البيتي:</strong> ${escapeHTML(lp.homework)}</div>` : ''}
                    <div class="v8-pill-row">
                      <button type="button" class="btn btn-xs btn-primary" onclick="printLessonPlanSheet('${lp.id}')">🖨 طباعة الخطة</button>
                      <button type="button" class="btn btn-xs btn-secondary" onclick="openLessonPlanModal('${lp.id}')">✎ تعديل</button>
                      <button type="button" class="btn btn-xs btn-danger" onclick="deleteLessonPlan('${lp.id}')">حذف</button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;
}

function openLessonPlanModal(planId = null) {
  const existing = planId ? (state.lessonPlans || []).find((x) => x.id === planId) : null;
  openModal(
    existing ? 'تعديل خطة التحضير' : 'إضافة تحضير يومي جديد',
    `
    <form onsubmit="saveLessonPlanForm(event, '${existing?.id || ''}')">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الصف الدراسي</label>
          <select name="classId" class="select">
            ${state.classes.map((c) => `<option value="${c.id}" ${(existing?.classId || selectedClassId) === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">التاريخ</label>
          <input type="date" name="date" class="input" value="${escapeHTML(existing?.date || todayISO())}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">الفرع / المادة</label>
        <input name="branch" class="input" placeholder="مثال: قواعد اللغة العربية / الأدب والنصوص" value="${escapeHTML(existing?.branch || state.settings.subject)}" />
      </div>
      <div class="form-group">
        <label class="form-label">عنوان الدرس</label>
        <input required name="title" class="input" placeholder="مثال: الفاعل وعلامات رفعه" value="${escapeHTML(existing?.title || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">الأهداف السلوكية والملخص</label>
        <textarea name="objectives" class="textarea" rows="3" placeholder="أهم محاور الشرح والأهداف...">${escapeHTML(existing?.objectives || '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">الواجب البيتي</label>
        <input name="homework" class="input" placeholder="مثال: حل التمرينات 1 و 2" value="${escapeHTML(existing?.homework || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">الحالة</label>
        <select name="status" class="select">
          <option value="planned" ${(existing?.status || 'planned') === 'planned' ? 'selected' : ''}>مخطط للتدريس</option>
          <option value="done" ${existing?.status === 'done' ? 'selected' : ''}>تم التدريس ✓</option>
        </select>
      </div>
      <button type="submit" class="btn btn-primary btn-block">${existing ? 'حفظ التعديلات' : 'إضافة التحضير'}</button>
    </form>
    `
  );
}

function saveLessonPlanForm(e, planId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  if (!Array.isArray(state.lessonPlans)) state.lessonPlans = [];
  const data = {
    id: planId || uid('lp'),
    classId: String(fd.get('classId') || ''),
    date: String(fd.get('date') || todayISO()),
    branch: String(fd.get('branch') || state.settings.subject).trim(),
    title: String(fd.get('title') || '').trim(),
    objectives: String(fd.get('objectives') || '').trim(),
    homework: String(fd.get('homework') || '').trim(),
    status: String(fd.get('status') || 'planned')
  };
  if (planId) {
    const idx = state.lessonPlans.findIndex((x) => x.id === planId);
    if (idx >= 0) state.lessonPlans[idx] = data;
  } else {
    state.lessonPlans.unshift(data);
  }
  saveState();
  closeModal();
  showToast('تم حفظ خطة التحضير اليومي ✓', 'success');
  renderLessonsViewV8();
}

function toggleLessonStatus(planId) {
  const lp = (state.lessonPlans || []).find((x) => x.id === planId);
  if (!lp) return;
  lp.status = lp.status === 'done' ? 'planned' : 'done';
  saveState();
  renderLessonsViewV8();
}

function deleteLessonPlan(planId) {
  if (!confirm('حذف خطة التحضير هذه؟')) return;
  state.lessonPlans = (state.lessonPlans || []).filter((x) => x.id !== planId);
  saveState();
  showToast('تم حذف التحضير', 'success');
  renderLessonsViewV8();
}

function printLessonPlanSheet(planId) {
  const lp = (state.lessonPlans || []).find((x) => x.id === planId);
  if (!lp) return;
  const cls = state.classes.find((c) => c.id === lp.classId);
  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">خطة التحضير اليومي</div>
          <div style="font-size:0.82rem;">المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong> • المادة: <strong>${escapeHTML(lp.branch)}</strong></div>
        </div>
        <div style="font-size:0.82rem; font-weight:700;">التاريخ: ${escapeHTML(lp.date)}</div>
      </div>
      <table class="sheet-table">
        <tbody>
          <tr><th style="width:150px;">الصف الدراسي</th><td class="name-col">${escapeHTML(cls?.name || 'عام')}</td></tr>
          <tr><th>عنوان الدرس</th><td class="name-col"><strong>${escapeHTML(lp.title)}</strong></td></tr>
          <tr><th>الأهداف والملخص</th><td class="name-col" style="white-space:pre-wrap;">${escapeHTML(lp.objectives || '-')}</td></tr>
          <tr><th>الواجب البيتي</th><td class="name-col">${escapeHTML(lp.homework || '-')}</td></tr>
          <tr><th>حالة التنفيذ</th><td class="name-col">${lp.status === 'done' ? 'تم التدريس ✓' : 'قيد التنفيذ'}</td></tr>
        </tbody>
      </table>
      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(state.settings.teacherName)}</div></div>
        <div>إدارة المدرسة<div class="sig-line">التوقيع</div></div>
      </div>
    </div>
  `;
  triggerOfficialPrint(html);
}

/* ==========================================================================
   قسم 7: الجدول المدرسي الأسبوعي (الأحد — الخميس)
   ========================================================================== */
function renderTimetableViewV8() {
  const el = document.getElementById('view-timetable');
  if (!el) return;
  const jsDay = new Date().getDay(); // 0=Sun .. 4=Thu
  const tt = state.timetable || {};

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'الجدول المدرسي',
      'اضغط على أي حصة لإضافتها أو تعديلها',
      `<button type="button" class="btn btn-xs btn-primary" onclick="printTimetableSheet()">🖨 طباعة</button>
       <button type="button" class="btn btn-xs btn-emerald" onclick="shareTimetableWhatsApp()">💬 مشاركة</button>`
    )}

    <div class="v8-timetable-wrap">
      <table class="v8-timetable">
        <thead>
          <tr>
            <th style="width:74px;">الحصة</th>
            ${V8_DAYS.map((d, di) => `<th class="${di === jsDay ? 'is-today' : ''}">${d}${di === jsDay ? ' ★' : ''}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${V8_PERIODS.map(
            (pName, pIdx) => `
            <tr>
              <th>${pName}</th>
              ${V8_DAYS.map((_, dIdx) => {
                const key = `${dIdx}_${pIdx}`;
                const slot = tt[key];
                const cls = slot ? state.classes.find((c) => c.id === slot.classId) : null;
                const sec = cls && slot ? cls.sections.find((s) => s.id === slot.sectionId) : null;
                return `
                  <td>
                    <button type="button" class="v8-tt-slot ${slot ? 'filled' : ''}" onclick="openTimetableSlotModal(${dIdx}, ${pIdx})">
                      ${
                        slot
                          ? `<span class="v8-tt-cls">${escapeHTML(cls?.name || slot.customLabel || 'حصة')}${sec ? ` (${escapeHTML(sec.name)})` : ''}</span>
                             <span class="v8-tt-sub">${escapeHTML(slot.subject || '')}${slot.room ? ` • ${escapeHTML(slot.room)}` : ''}</span>`
                          : `<span class="v8-tt-empty">+</span>`
                      }
                    </button>
                  </td>
                `;
              }).join('')}
            </tr>
          `
          ).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openTimetableSlotModal(dayIdx, periodIdx) {
  const key = `${dayIdx}_${periodIdx}`;
  const slot = (state.timetable || {})[key] || null;
  const initClsId = slot?.classId || state.classes[0]?.id || '';
  const initCls = state.classes.find((c) => c.id === initClsId);

  openModal(
    `حصة ${V8_DAYS[dayIdx]} — الحصة ${V8_PERIODS[periodIdx]}`,
    `
    <form onsubmit="saveTimetableSlotForm(event, '${key}')">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الصف الدراسي</label>
          <select id="tt-cls-sel" name="classId" class="select" onchange="updateTimetableSecOptions(this.value)">
            ${state.classes.map((c) => `<option value="${c.id}" ${initClsId === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">الشعبة</label>
          <select id="tt-sec-sel" name="sectionId" class="select">
            ${(initCls?.sections || []).map((s) => `<option value="${s.id}" ${slot?.sectionId === s.id ? 'selected' : ''}>${escapeHTML(s.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">المادة / الفرع</label>
          <input name="subject" class="input" value="${escapeHTML(slot?.subject || state.settings.subject)}" />
        </div>
        <div class="form-group">
          <label class="form-label">القاعة / ملاحظة</label>
          <input name="room" class="input" placeholder="مثال: قاعة 4" value="${escapeHTML(slot?.room || '')}" />
        </div>
      </div>
      <div style="display:flex; gap:8px;">
        <button type="submit" class="btn btn-primary" style="flex:1;">حفظ الحصة</button>
        ${slot ? `<button type="button" class="btn btn-danger" onclick="clearTimetableSlot('${key}')">تفريغ</button>` : ''}
      </div>
    </form>
    `
  );
}

function updateTimetableSecOptions(classId) {
  const cls = state.classes.find((c) => c.id === classId);
  const sel = document.getElementById('tt-sec-sel');
  if (!sel) return;
  sel.innerHTML = (cls?.sections || []).map((s) => `<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('');
}

function saveTimetableSlotForm(e, key) {
  e.preventDefault();
  const fd = new FormData(e.target);
  if (!state.timetable) state.timetable = {};
  state.timetable[key] = {
    classId: String(fd.get('classId') || ''),
    sectionId: String(fd.get('sectionId') || ''),
    subject: String(fd.get('subject') || '').trim(),
    room: String(fd.get('room') || '').trim()
  };
  saveState();
  closeModal();
  showToast('تم حفظ الحصة في الجدول ✓', 'success');
  renderTimetableViewV8();
}

function clearTimetableSlot(key) {
  if (state.timetable) delete state.timetable[key];
  saveState();
  closeModal();
  showToast('تم تفريغ الحصة', 'success');
  renderTimetableViewV8();
}

function printTimetableSheet() {
  const tt = state.timetable || {};
  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">الجدول الأسبوعي للحصص — ${escapeHTML(state.settings.teacherName)}</div>
        </div>
        <div style="font-size:0.8rem;">المادة: ${escapeHTML(state.settings.subject)}</div>
      </div>
      <table class="sheet-table">
        <thead>
          <tr><th>الحصة</th>${V8_DAYS.map((d) => `<th>${d}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${V8_PERIODS.map(
            (pName, pIdx) => `
            <tr>
              <th>${pName}</th>
              ${V8_DAYS.map((_, dIdx) => {
                const slot = tt[`${dIdx}_${pIdx}`];
                if (!slot) return '<td>—</td>';
                const cls = state.classes.find((c) => c.id === slot.classId);
                const sec = cls?.sections?.find((s) => s.id === slot.sectionId);
                return `<td><strong>${escapeHTML(cls?.name || '')}${sec ? ` (${escapeHTML(sec.name)})` : ''}</strong><br/><small>${escapeHTML(slot.subject || '')}${slot.room ? ` • ${escapeHTML(slot.room)}` : ''}</small></td>`;
              }).join('')}
            </tr>
          `
          ).join('')}
        </tbody>
      </table>
    </div>
  `;
  triggerOfficialPrint(html);
}

function shareTimetableWhatsApp() {
  const tt = state.timetable || {};
  const lines = [`📅 *الجدول المدرسي — ${state.settings.teacherName}*`, `🏫 ${state.settings.schoolName}`, '━━━━━━━━━━━━'];
  V8_DAYS.forEach((d, dIdx) => {
    const daySlots = [];
    V8_PERIODS.forEach((p, pIdx) => {
      const slot = tt[`${dIdx}_${pIdx}`];
      if (!slot) return;
      const cls = state.classes.find((c) => c.id === slot.classId);
      const sec = cls?.sections?.find((s) => s.id === slot.sectionId);
      daySlots.push(`  • ${p}: ${cls?.name || ''} ${sec ? `(${sec.name})` : ''} — ${slot.subject || ''}`);
    });
    if (daySlots.length) {
      lines.push(`*${d}:*`);
      lines.push(...daySlots);
    }
  });
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
}

/* ==========================================================================
   قسم 8: الكادر التدريسي والإداري
   ========================================================================== */
function renderStaffViewV8() {
  const el = document.getElementById('view-staff');
  if (!el) return;
  const list = (state.staff || []).filter((st) => {
    if (!v8StaffQuery.trim()) return true;
    const q = normalizeSearchText(v8StaffQuery);
    return normalizeSearchText(`${st.name} ${st.role} ${st.subject} ${st.notes}`).includes(q);
  });

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'الكادر التدريسي',
      `عدد الأعضاء: ${(state.staff || []).length}`,
      `<button type="button" class="btn btn-xs btn-primary" onclick="openStaffModal()">+ إضافة عضو</button>`
    )}

    <div class="search-box" style="margin-bottom:10px;">
      <span class="search-box-ico" aria-hidden="true">🔍</span>
      <input type="search" class="input search-box-input" placeholder="ابحث باسم المدرس أو الاختصاص..." value="${escapeHTML(v8StaffQuery)}" oninput="v8StaffQuery=this.value; renderStaffViewV8()" />
    </div>

    <div class="v8-card-list">
      ${
        list.length === 0
          ? '<div class="empty-state">لا يوجد أعضاء في دليل الكادر بعد — اضغط <strong>+ إضافة عضو</strong>.</div>'
          : list
              .map(
                (m) => `
              <div class="v8-list-card">
                <div class="v8-list-card-top">
                  <div>
                    <div style="font-weight:800; font-size:0.92rem; color:var(--text);">${escapeHTML(m.name)}</div>
                    <div class="item-meta">${escapeHTML(m.role || 'مدرس')} • ${escapeHTML(m.subject || '')}${m.phone ? ` • 📞 ${escapeHTML(m.phone)}` : ''}</div>
                    ${m.notes ? `<div class="item-meta" style="margin-top:3px;">${escapeHTML(m.notes)}</div>` : ''}
                  </div>
                  <span class="badge badge-navy">${escapeHTML(m.role || 'كادر')}</span>
                </div>
                <div class="v8-pill-row">
                  ${m.phone ? `<a href="tel:${escapeHTML(m.phone)}" class="btn btn-xs btn-primary" style="text-decoration:none;">📞 اتصال</a>` : ''}
                  ${m.phone ? `<button type="button" class="btn btn-xs btn-emerald" onclick="openWhatsApp('${escapeHTML(m.phone)}', 'السلام عليكم أستاذ ${escapeHTML(m.name)}')">💬 واتساب</button>` : ''}
                  <button type="button" class="btn btn-xs btn-secondary" onclick="openStaffModal('${m.id}')">✎ تعديل</button>
                  <button type="button" class="btn btn-xs btn-danger" onclick="deleteStaffMember('${m.id}')">حذف</button>
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>
  `;
}

function openStaffModal(memberId = null) {
  const m = memberId ? (state.staff || []).find((x) => x.id === memberId) : null;
  openModal(
    m ? 'تعديل بيانات عضو الكادر' : 'إضافة عضو للكادر التدريسي',
    `
    <form onsubmit="saveStaffForm(event, '${m?.id || ''}')">
      <div class="form-group">
        <label class="form-label">الاسم الكامل</label>
        <input required name="name" class="input" placeholder="مثال: الأستاذ حامد محمد ناجي" value="${escapeHTML(m?.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الصفة / المنصب</label>
          <input name="role" class="input" placeholder="مدير / معاون / مدرس" value="${escapeHTML(m?.role || 'مدرس')}" />
        </div>
        <div class="form-group">
          <label class="form-label">الاختصاص</label>
          <input name="subject" class="input" placeholder="اللغة العربية / الرياضيات..." value="${escapeHTML(m?.subject || '')}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">رقم الهاتف (واتساب)</label>
        <input name="phone" class="input" style="direction:ltr;" placeholder="07..." value="${escapeHTML(m?.phone || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">ملاحظات / الصفوف المكلف بها</label>
        <input name="notes" class="input" value="${escapeHTML(m?.notes || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">حفظ البيانات</button>
    </form>
    `
  );
}

function saveStaffForm(e, memberId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  if (!Array.isArray(state.staff)) state.staff = [];
  const item = {
    id: memberId || uid('stf'),
    name: String(fd.get('name') || '').trim(),
    role: String(fd.get('role') || 'مدرس').trim(),
    subject: String(fd.get('subject') || '').trim(),
    phone: String(fd.get('phone') || '').trim(),
    notes: String(fd.get('notes') || '').trim()
  };
  if (memberId) {
    const idx = state.staff.findIndex((x) => x.id === memberId);
    if (idx >= 0) state.staff[idx] = item;
  } else {
    state.staff.push(item);
  }
  saveState();
  closeModal();
  showToast('تم حفظ بيانات الكادر ✓', 'success');
  renderStaffViewV8();
}

function deleteStaffMember(memberId) {
  if (!confirm('حذف هذا العضو من دليل الكادر؟')) return;
  state.staff = (state.staff || []).filter((x) => x.id !== memberId);
  saveState();
  renderStaffViewV8();
}

/* ==========================================================================
   قسم 9: السلوك والانضباط (لوحة موحدة للتميز والملاحظات وإشعارات أولياء الأمور)
   ========================================================================== */
function renderBehaviorViewV8() {
  const el = document.getElementById('view-behavior');
  if (!el) return;

  const exemplary = state.students.filter((s) => (s.behaviorPoints || 0) >= 2 || s.behaviorRating === 'ممتاز');
  const followUp = state.students.filter((s) => (s.behaviorPoints || 0) < 0 || s.behaviorRating === 'يحتاج متابعة');
  const allLogs = [];
  state.students.forEach((s) => {
    const c = state.classes.find((x) => x.id === s.classId);
    (s.behaviorLogs || []).forEach((log) => {
      allLogs.push({ student: s, className: c?.name || '', log });
    });
  });
  allLogs.sort((a, b) => String(b.log.date || '').localeCompare(String(a.log.date || '')));

  let shownStudents = state.students.slice();
  if (v8BehaviorFilter === 'top') shownStudents = exemplary;
  else if (v8BehaviorFilter === 'watch') shownStudents = followUp;
  shownStudents.sort((a, b) => (b.behaviorPoints || 0) - (a.behaviorPoints || 0));

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'السلوك والانضباط',
      `المتميزون: ${exemplary.length} • يحتاجون متابعة: ${followUp.length}`,
      `<button type="button" class="btn btn-xs btn-primary" onclick="printBehaviorReportSheet()">🖨 طباعة التقرير</button>`
    )}

    <div class="v8-kpi-strip" style="margin-bottom:12px;">
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--emerald-text);">${exemplary.length}</div><div class="v8-kpi-lbl">سلوك ممتاز</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--danger);">${followUp.length}</div><div class="v8-kpi-lbl">يحتاج متابعة</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--primary);">${allLogs.filter((x) => x.log.type === 'positive').length}</div><div class="v8-kpi-lbl">مبادرات إيجابية</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--gold);">${allLogs.filter((x) => x.log.type === 'negative').length}</div><div class="v8-kpi-lbl">ملاحظات انضباط</div></div>
    </div>

    <div class="v8-filter-chips">
      <button type="button" class="v8-chip ${v8BehaviorFilter === 'all' ? 'active' : ''}" onclick="v8BehaviorFilter='all'; renderBehaviorViewV8()">جميع الطلاب (${state.students.length})</button>
      <button type="button" class="v8-chip ${v8BehaviorFilter === 'top' ? 'active' : ''}" onclick="v8BehaviorFilter='top'; renderBehaviorViewV8()">⭐ لوحة الشرف (${exemplary.length})</button>
      <button type="button" class="v8-chip ${v8BehaviorFilter === 'watch' ? 'active' : ''}" onclick="v8BehaviorFilter='watch'; renderBehaviorViewV8()">⚠️ يحتاجون متابعة (${followUp.length})</button>
    </div>

    <div class="v8-card-list">
      ${
        shownStudents.length === 0
          ? '<div class="empty-state">لا توجد حالات ضمن هذا التصنيف حالياً.</div>'
          : shownStudents
              .map((s) => {
                const c = state.classes.find((x) => x.id === s.classId);
                const sc = c?.sections?.find((x) => x.id === s.sectionId);
                const pts = s.behaviorPoints || 0;
                const badgeCls = pts >= 2 ? 'badge-pass' : pts < 0 ? 'badge-fail' : 'badge-navy';
                const lastLog = (s.behaviorLogs || [])[0];
                return `
                  <div class="v8-list-card">
                    <div class="v8-list-card-top">
                      <div>
                        <div style="font-weight:800; font-size:0.9rem;">${escapeHTML(s.name)}</div>
                        <div class="item-meta">${escapeHTML(c?.name || '')} — ${escapeHTML(sc?.name || '')} • التقييم: <strong>${escapeHTML(s.behaviorRating || 'ممتاز')}</strong></div>
                        ${lastLog ? `<div class="item-meta" style="margin-top:3px;">آخر ملاحظة (${escapeHTML(lastLog.date)}): ${escapeHTML(lastLog.note)}</div>` : ''}
                      </div>
                      <span class="badge ${badgeCls}">${pts > 0 ? `+${pts}` : pts} نقطة</span>
                    </div>
                    <div class="v8-pill-row">
                      <button type="button" class="btn btn-xs btn-primary" onclick="openBehaviorLogModal('${s.id}')">+ تسجيل سلوك / تكريم</button>
                      <button type="button" class="btn btn-xs btn-emerald" onclick="sendBehaviorWhatsApp('${s.id}')">💬 إشعار ولي الأمر</button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;
}

function sendBehaviorWhatsApp(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const lastLog = (s.behaviorLogs || [])[0];
  const msg = `السلام عليكم ولي أمر الطالب ${s.name} (${cls?.name || ''})\nنود إعلامكم بتقييم السلوك والانضباط: *${s.behaviorRating || 'ممتاز'}* (${s.behaviorPoints || 0} نقطة).${lastLog ? `\nالملاحظة: ${lastLog.note}` : ''}\n— ${state.settings.teacherName}`;
  if (s.guardianPhone && formatWhatsAppPhone(s.guardianPhone)) {
    openWhatsApp(s.guardianPhone, msg);
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }
}

function printBehaviorReportSheet() {
  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">تقرير السلوك والانضباط العام</div>
          <div style="font-size:0.8rem;">المدرس: ${escapeHTML(state.settings.teacherName)}</div>
        </div>
        <div style="font-size:0.8rem;">التاريخ: ${todayISO()}</div>
      </div>
      <table class="sheet-table">
        <thead><tr><th>ت</th><th>اسم الطالب</th><th>الصف والشعبة</th><th>التقييم</th><th>النقاط</th><th>آخر ملاحظة</th></tr></thead>
        <tbody>
          ${state.students
            .map((s, i) => {
              const c = state.classes.find((x) => x.id === s.classId);
              const sc = c?.sections?.find((x) => x.id === s.sectionId);
              const last = (s.behaviorLogs || [])[0];
              return `<tr><td>${i + 1}</td><td class="name-col">${escapeHTML(s.name)}</td><td>${escapeHTML(c?.name || '')} ${escapeHTML(sc?.name || '')}</td><td>${escapeHTML(s.behaviorRating || 'ممتاز')}</td><td><strong>${s.behaviorPoints || 0}</strong></td><td class="name-col">${escapeHTML(last?.note || '-')}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
  triggerOfficialPrint(html);
}

/* ==========================================================================
   قسم 11: الأرشيف والسجلات (حفظ لقطات الفصول والسنوات الدراسية)
   ========================================================================== */
function renderArchiveViewV8() {
  const el = document.getElementById('view-archive');
  if (!el) return;
  const archives = state.archives || [];

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'الأرشيف والسجلات',
      `عدد السجلات المؤرشفة: ${archives.length}`,
      `<button type="button" class="btn btn-xs btn-primary" onclick="openCreateArchiveModal()">+ أرشفة فصل الآن</button>`
    )}

    <div class="v8-settings-group">
      <h3 class="v8-settings-group-title">📦 أدوات الحفظ والنسخ الاحتياطي</h3>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button type="button" class="btn btn-sm btn-primary" onclick="openCreateArchiveModal()">🗂 حفظ أرشيف الفصل الحالي</button>
        <button type="button" class="btn btn-sm btn-emerald" onclick="exportBackupJson()">💾 تصدير نسخة JSON كاملة</button>
        <label class="btn btn-sm btn-secondary" style="cursor:pointer; text-align:center;">
          📥 استيراد نسخة احتياطية
          <input type="file" accept=".json" hidden onchange="importBackupJson(event)" />
        </label>
        <button type="button" class="btn btn-sm btn-gold" onclick="startNewAcademicYearSafe()">🎓 بدء سنة جديدة (مع أرشفة)</button>
      </div>
    </div>

    <div class="v8-card-list">
      ${
        archives.length === 0
          ? '<div class="empty-state">لا توجد سجلات مؤرشفة بعد — يمكنك حفظ أرشيف الفصل الأول أو نهاية العام في أي لحظة للرجوع إليه لاحقاً دون تعديل.</div>'
          : archives
              .map(
                (ar) => `
              <div class="v8-list-card">
                <div class="v8-list-card-top">
                  <div>
                    <div style="font-weight:800; font-size:0.92rem; color:var(--primary);">🗂 ${escapeHTML(ar.title)}</div>
                    <div class="item-meta">السنة: ${escapeHTML(ar.academicYear)} • المرحلة: ${escapeHTML(ar.stageLabel)} • التاريخ: ${escapeHTML(ar.createdAt)} • ${ar.rows.length} طالب</div>
                  </div>
                  <span class="badge badge-pass">نجاح ${ar.passRate}%</span>
                </div>
                <div class="v8-pill-row">
                  <button type="button" class="btn btn-xs btn-primary" onclick="viewArchiveSnapshotModal('${ar.id}')">👁 عرض السجل</button>
                  <button type="button" class="btn btn-xs btn-secondary" onclick="printArchiveSnapshot('${ar.id}')">🖨 طباعة A4</button>
                  <button type="button" class="btn btn-xs btn-danger" onclick="deleteArchiveSnapshot('${ar.id}')">حذف</button>
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>
  `;
}

function openCreateArchiveModal() {
  const cls = getSelectedClass() || state.classes[0];
  if (!cls) {
    showToast('لا توجد صفوف لأرشفتها', 'error');
    return;
  }
  openModal(
    'حفظ أرشيف سجل درجات رسمي',
    `
    <form onsubmit="saveArchiveSnapshotForm(event)">
      <div class="form-group">
        <label class="form-label">عنوان الأرشيف</label>
        <input required name="title" class="input" value="أرشيف الفصل الأول — ${escapeHTML(cls.name)} (${escapeHTML(state.settings.academicYear)})" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الصف الدراسي</label>
          <select name="classId" class="select">
            ${state.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">الفصل / المرحلة</label>
          <select name="stage" class="select">
            <option value="term1">الفصل الأول</option>
            <option value="midyear">نصف السنة</option>
            <option value="term2">الفصل الثاني</option>
            <option value="overall">السجل السنوي الكامل</option>
          </select>
        </div>
      </div>
      <button type="submit" class="btn btn-primary btn-block">🗂 حفظ في الأرشيف الآن</button>
    </form>
    `
  );
}

function saveArchiveSnapshotForm(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const classId = String(fd.get('classId') || '');
  const stage = String(fd.get('stage') || 'term1');
  const title = String(fd.get('title') || '').trim();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const stats = calcGroupPassStats(cls, 'all', stage);
  const snapshot = {
    id: uid('arc'),
    title,
    className: cls.name,
    subject: cls.subject || state.settings.subject,
    academicYear: state.settings.academicYear,
    stage,
    stageLabel: STAGE_LABELS[stage] || 'السجل السنوي',
    createdAt: todayISO(),
    passRate: stats.passRate,
    avgScore: stats.avgScore,
    rows: stats.rows.map((r) => ({
      name: r.student.name,
      sectionName: r.sectionName,
      score: r.calc.finalScore,
      max: r.calc.finalMax,
      status: r.calc.isExempt ? 'إعفاء' : r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '-'
    }))
  };
  if (!Array.isArray(state.archives)) state.archives = [];
  state.archives.unshift(snapshot);
  saveState();
  closeModal();
  showToast('تم حفظ السجل في الأرشيف بنجاح ✓', 'success');
  renderArchiveViewV8();
}

function viewArchiveSnapshotModal(arcId) {
  const ar = (state.archives || []).find((x) => x.id === arcId);
  if (!ar) return;
  openModal(
    `🗂 ${ar.title}`,
    `
    <div class="item-meta" style="margin-bottom:8px;">السنة: ${escapeHTML(ar.academicYear)} • نسبة النجاح: <strong>${ar.passRate}%</strong> • المتوسط: <strong>${formatScore(ar.avgScore)}</strong></div>
    <div class="gradebook-wrap" style="max-height:360px; overflow:auto;">
      <table class="sheet-table">
        <thead><tr><th>ت</th><th>اسم الطالب</th><th>الشعبة</th><th>الدرجة</th><th>النتيجة</th></tr></thead>
        <tbody>
          ${ar.rows.map((r, i) => `<tr><td>${i + 1}</td><td class="name-col">${escapeHTML(r.name)}</td><td>${escapeHTML(r.sectionName)}</td><td><strong>${r.score !== null ? `${formatScore(r.score)}/${r.max}` : '-'}</strong></td><td>${escapeHTML(r.status)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <button type="button" class="btn btn-primary btn-block" style="margin-top:10px;" onclick="closeModal(); printArchiveSnapshot('${ar.id}')">🖨 طباعة هذا الأرشيف</button>
    `
  );
}

function printArchiveSnapshot(arcId) {
  const ar = (state.archives || []).find((x) => x.id === arcId);
  if (!ar) return;
  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • أرشيف رسمي محفوظ</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">${escapeHTML(ar.title)}</div>
          <div style="font-size:0.8rem;">المادة: ${escapeHTML(ar.subject)} • السنة: ${escapeHTML(ar.academicYear)} • تاريخ الأرشفة: ${escapeHTML(ar.createdAt)}</div>
        </div>
        <div style="font-size:0.82rem; font-weight:800;">نسبة النجاح: ${ar.passRate}%</div>
      </div>
      <table class="sheet-table">
        <thead><tr><th>ت</th><th>اسم الطالب</th><th>الشعبة</th><th>الدرجة</th><th>النتيجة</th></tr></thead>
        <tbody>
          ${ar.rows.map((r, i) => `<tr><td>${i + 1}</td><td class="name-col">${escapeHTML(r.name)}</td><td>${escapeHTML(r.sectionName)}</td><td><strong>${r.score !== null ? `${formatScore(r.score)} / ${r.max}` : '-'}</strong></td><td>${escapeHTML(r.status)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(state.settings.teacherName)}</div></div>
        <div>إدارة المدرسة<div class="sig-line">الختم والتوقيع</div></div>
      </div>
    </div>
  `;
  triggerOfficialPrint(html);
}

function deleteArchiveSnapshot(arcId) {
  if (!confirm('حذف هذا السجل من الأرشيف؟')) return;
  state.archives = (state.archives || []).filter((x) => x.id !== arcId);
  saveState();
  renderArchiveViewV8();
}

function startNewAcademicYearSafe() {
  const nextYear = prompt('أدخل اسم السنة الدراسية الجديدة (سيتم أرشفة درجات جميع الصفوف الحالية تلقائياً قبل التصفير):', '2027 - 2028');
  if (!nextYear || !nextYear.trim()) return;
  if (!Array.isArray(state.archives)) state.archives = [];
  state.classes.forEach((cls) => {
    const stats = calcGroupPassStats(cls, 'all', 'overall');
    state.archives.unshift({
      id: uid('arc'),
      title: `أرشيف ختام العام — ${cls.name} (${state.settings.academicYear})`,
      className: cls.name,
      subject: cls.subject || state.settings.subject,
      academicYear: state.settings.academicYear,
      stage: 'overall',
      stageLabel: 'السجل السنوي الكامل',
      createdAt: todayISO(),
      passRate: stats.passRate,
      avgScore: stats.avgScore,
      rows: stats.rows.map((r) => ({
        name: r.student.name,
        sectionName: r.sectionName,
        score: r.calc.finalScore,
        max: r.calc.finalMax,
        status: r.calc.isExempt ? 'إعفاء' : r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '-'
      }))
    });
  });
  state.students.forEach((s) => {
    s.scores = {};
    s.behaviorLogs = [];
    s.behaviorPoints = 0;
  });
  state.dailyRecords = {};
  state.resultLocks = {};
  state.settings.academicYear = nextYear.trim();
  saveState();
  showToast(`تم حفظ الأرشيف وبدء السنة الدراسية ${nextYear.trim()} بنجاح ✓`, 'success');
  renderArchiveViewV8();
}

/* ==========================================================================
   قسم 12: الإعدادات والصلاحيات (قفل الدرجات + الرمز السري + المظهر + النسخ)
   ========================================================================== */
function renderSettingsViewV8() {
  const el = document.getElementById('view-settings');
  if (!el) return;
  const s = state.settings;
  const hasPin = Boolean(s.pinCode);

  el.innerHTML = `
    ${renderModuleHeaderHtml('الإعدادات والصلاحيات', 'حماية النتائج، قفل التطبيق، وبيانات المدرسة')}

    <!-- 1. Security & Result Locks -->
    <div class="v8-settings-group">
      <h3 class="v8-settings-group-title">🔐 الصلاحيات وحماية النتائج</h3>
      <div class="v8-toggle-row">
        <div>
          <div style="font-weight:800; font-size:0.84rem;">قفل التطبيق برمز سري (PIN)</div>
          <div class="item-meta">${hasPin ? 'مفعّل — يطلب الرمز عند الفتح وعند فتح قفل الدرجات المعتمدة' : 'غير مفعّل حالياً'}</div>
        </div>
        <div style="display:flex; gap:5px;">
          <button type="button" class="btn btn-xs btn-primary" onclick="openPinSetupModal()">${hasPin ? 'تغيير الرمز' : 'تفعيل الرمز'}</button>
          ${hasPin ? `<button type="button" class="btn btn-xs btn-danger" onclick="disableAppPin()">إلغاء</button>` : ''}
        </div>
      </div>

      <div class="v8-toggle-row">
        <div>
          <div style="font-weight:800; font-size:0.84rem;">المظهر الليلي / النهاري</div>
          <div class="item-meta">${s.darkMode ? 'الوضع الليلي مفعّل 🌙' : 'الوضع النهاري النظيف ☀️'}</div>
        </div>
        <button type="button" class="btn btn-xs btn-secondary" onclick="toggleDarkMode()">${s.darkMode ? '☀️ نهاري' : '🌙 ليلي'}</button>
      </div>

      <div class="v8-toggle-row">
        <div>
          <div style="font-weight:800; font-size:0.84rem;">🔢 تقريب الدرجات الكسرية</div>
          <div class="item-meta">${
            s.roundingMode === 'ceil'
              ? 'مفعّل — التقريب إلى العدد الأكبر (مثلاً 78.1 ← 79)'
              : s.roundingMode === 'floor'
                ? 'مفعّل — التقريب إلى العدد الأصغر (مثلاً 78.9 ← 78)'
                : s.roundingMode === 'nearest'
                  ? 'مفعّل — التقريب لأقرب عدد صحيح (مثلاً 78.5 ← 79)'
                  : 'بدون تقريب (إظهار الكسور العشرية كما هي)'
          }</div>
        </div>
        <button type="button" class="btn btn-xs btn-primary" onclick="if(typeof openGradeRoundingModal==='function') openGradeRoundingModal()">تخصيص</button>
      </div>
    </div>

    <!-- 2. Per-Class Stage Result Locks (منع التعديل بعد اعتماد النتائج) -->
    <div class="v8-settings-group">
      <h3 class="v8-settings-group-title">🔒 قفل الدرجات (منع التعديل بعد اعتماد النتائج)</h3>
      ${
        state.classes.length === 0
          ? '<div class="item-meta">لا توجد صفوف دراسية بعد.</div>'
          : state.classes
              .map(
                (cls) => `
              <div class="v8-toggle-row" style="flex-direction:column; align-items:stretch;">
                <div style="font-weight:800; font-size:0.84rem; margin-bottom:6px;">${escapeHTML(cls.name)}</div>
                <div style="display:flex; flex-wrap:wrap; gap:6px;">
                  ${['term1', 'midyear', 'term2', 'final']
                    .map((stKey) => {
                      const lk = isStageLocked(cls.id, stKey);
                      return `<button type="button" class="btn btn-xs ${lk ? 'btn-gold' : 'btn-secondary'}" onclick="toggleStageResultLock('${cls.id}', '${stKey}')">${lk ? '🔒 ' : '🔓 '}${STAGE_LABELS[stKey]}</button>`;
                    })
                    .join('')}
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>

    <!-- 3. School & Teacher Info + App Icon -->
    <div class="v8-settings-group">
      <h3 class="v8-settings-group-title">🏫 بيانات الأستاذ والمدرسة</h3>
      ${renderAppIconPickerHtml('settings')}
      <form onsubmit="saveSettingsForm(event)">
        <div class="form-group">
          <label class="form-label">اسم التطبيق / الأستاذ (يظهر في الترويسة والمطبوعات)</label>
          <input required name="appName" class="input" value="${escapeHTML(s.appName || 'الأستاذ عامر عبدالله')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">المادة الدراسية الافتراضية</label>
            <input required name="subject" class="input" value="${escapeHTML(s.subject || 'اللغة العربية')}" />
          </div>
          <div class="form-group">
            <label class="form-label">اسم المدرسة / المعهد</label>
            <input name="schoolName" class="input" value="${escapeHTML(s.schoolName || '')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">السنة الدراسية</label>
            <input name="academicYear" class="input" value="${escapeHTML(s.academicYear || '2026 - 2027')}" />
          </div>
          <div class="form-group">
            <label class="form-label">تنبيه الغياب عند (أيام)</label>
            <input type="number" min="1" max="30" name="absenceAlertLimit" class="input" value="${s.absenceAlertLimit || 5}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">مفتاح Gemini AI لقراءة السجلات بالصور بدقة عالية (اختياري)</label>
          <input type="password" name="geminiApiKey" class="input" style="direction:ltr;" placeholder="AIza..." value="${escapeHTML(s.geminiApiKey || '')}" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">حفظ الإعدادات</button>
      </form>
    </div>

    <!-- 4. Install, Backup & Update -->
    <div class="v8-settings-group">
      <h3 class="v8-settings-group-title">📲 التثبيت والنسخ الاحتياطي</h3>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${
          isAppInstalledStandalone()
            ? ''
            : '<button type="button" class="btn btn-emerald btn-block" onclick="triggerAppInstall()">📲 تثبيت التطبيق على واجهة الموبايل</button>'
        }
        <button type="button" class="btn btn-secondary btn-block" onclick="exportBackupJson()">💾 تصدير نسخة احتياطية كاملة (JSON)</button>
        <label class="btn btn-secondary btn-block" style="cursor:pointer; text-align:center;">
          📥 استيراد نسخة احتياطية
          <input type="file" accept=".json" hidden onchange="importBackupJson(event)" />
        </label>
        <button type="button" class="btn btn-gold btn-block" onclick="forceRefreshApp()">🔄 تحديث التطبيق (الإصدار v9)</button>
        <button type="button" class="btn btn-danger btn-block" onclick="clearAllClassroomData()">تصفير جميع البيانات (البدء من الصفر)</button>
      </div>
      <div style="text-align:center; font-size:0.74rem; color:var(--text-muted); margin-top:10px; font-weight:700;">
        الإصدار الحالي: <strong>v9</strong> • الغياب السريع + تقارير النهاية + تقريب الكسور + استوديو الأسئلة الامتحانية
      </div>
    </div>
  `;
}

function openPinSetupModal() {
  openModal(
    '🔐 إعداد الرمز السري (4 أرقام)',
    `
    <form onsubmit="savePinSetupForm(event)">
      <div class="form-group">
        <label class="form-label">أدخل رمزاً سرياً مكوناً من 4 أرقام</label>
        <input required name="pin1" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" class="input" style="direction:ltr; text-align:center; font-size:1.2rem; letter-spacing:8px;" placeholder="••••" />
      </div>
      <div class="form-group">
        <label class="form-label">تأكيد الرمز السري</label>
        <input required name="pin2" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" class="input" style="direction:ltr; text-align:center; font-size:1.2rem; letter-spacing:8px;" placeholder="••••" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">حفظ وتفعيل القفل</button>
    </form>
    `
  );
}

function savePinSetupForm(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const p1 = String(fd.get('pin1') || '').trim();
  const p2 = String(fd.get('pin2') || '').trim();
  if (!/^\d{4}$/.test(p1)) {
    showToast('يرجى إدخال 4 أرقام فقط', 'error');
    return;
  }
  if (p1 !== p2) {
    showToast('الرمزان غير متطابقين', 'error');
    return;
  }
  state.settings.pinCode = p1;
  v8PinUnlockedSession = true;
  saveState();
  closeModal();
  showToast('تم تفعيل الرمز السري لحماية التطبيق والدرجات ✓', 'success');
  renderSettingsViewV8();
}

function disableAppPin() {
  requestPinVerification('أدخل الرمز الحالي لإلغاء القفل', () => {
    state.settings.pinCode = '';
    saveState();
    showToast('تم إلغاء الرمز السري ✓', 'success');
    renderSettingsViewV8();
  });
}
