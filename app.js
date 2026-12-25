/* ==========================================================================
   تطبيق الأستاذ عامر عبدالله — إدارة الصفوف الدراسية والدرجات والغياب والسلوك
   ========================================================================== */

const STORAGE_KEY = 'amer_classroom_pwa_v1';

const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatScore(n) {
  if (n === '' || n === null || n === undefined || Number.isNaN(Number(n))) return '-';
  const num = Number(n);
  return Number.isInteger(num) ? String(num) : String(+num.toFixed(1));
}

function formatWhatsAppPhone(phone) {
  let clean = String(phone || '').replace(/[^\d]/g, '');
  if (clean.startsWith('00')) clean = clean.slice(2);
  if (clean.startsWith('07') && clean.length === 11) clean = '964' + clean.slice(1);
  else if (clean.startsWith('7') && clean.length === 10) clean = '964' + clean;
  return clean;
}

function openWhatsApp(phone, message) {
  const formatted = formatWhatsAppPhone(phone);
  if (!formatted) {
    showToast('لم يُسجَّل رقم هاتف لولي الأمر — أضفه من تعديل الطالب', 'error');
    return false;
  }
  window.open(`https://wa.me/${formatted}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  return true;
}

function getDefaultColumns() {
  return [
    { id: uid('col'), name: 'الشهر الأول', maxScore: 30, includeInTotal: true },
    { id: uid('col'), name: 'الشهر الثاني', maxScore: 30, includeInTotal: true },
    { id: uid('col'), name: 'التحضير اليومي', maxScore: 20, includeInTotal: true },
    { id: uid('col'), name: 'السلوك والالتزام', maxScore: 20, includeInTotal: true }
  ];
}

function getDefaultState() {
  const today = todayISO();
  const c1Cols = [
    { id: 'c1_m1', name: 'الشهر الأول', maxScore: 30, includeInTotal: true },
    { id: 'c1_m2', name: 'الشهر الثاني', maxScore: 30, includeInTotal: true },
    { id: 'c1_daily', name: 'التحضير اليومي', maxScore: 20, includeInTotal: true },
    { id: 'c1_beh', name: 'السلوك والالتزام', maxScore: 20, includeInTotal: true }
  ];
  const c2Cols = [
    { id: 'c2_m1', name: 'الشهر الأول', maxScore: 100, includeInTotal: true },
    { id: 'c2_m2', name: 'الشهر الثاني', maxScore: 100, includeInTotal: true },
    { id: 'c2_mid', name: 'نصف السنة', maxScore: 100, includeInTotal: true }
  ];

  return {
    settings: {
      appName: 'الأستاذ عامر عبدالله',
      teacherName: 'الأستاذ عامر عبدالله',
      subject: 'اللغة العربية',
      schoolName: 'إعدادية النخبة للبنين',
      academicYear: '2026 - 2027',
      teacherPhone: '07816664566',
      absenceAlertLimit: 5,
      geminiApiKey: ''
    },
    classes: [
      {
        id: 'cls_4sci',
        name: 'الرابع العلمي',
        subject: 'اللغة العربية',
        calcMode: 'sum', // 'sum' | 'average'
        passPercent: 50,
        sections: [
          { id: 'sec_4a', name: 'شعبة أ' },
          { id: 'sec_4b', name: 'شعبة ب' }
        ],
        columns: c1Cols
      },
      {
        id: 'cls_5sci',
        name: 'الخامس العلمي',
        subject: 'اللغة العربية',
        calcMode: 'average',
        passPercent: 50,
        sections: [
          { id: 'sec_5a', name: 'شعبة أ' },
          { id: 'sec_5b', name: 'شعبة ب' }
        ],
        columns: c2Cols
      }
    ],
    students: [
      {
        id: 's1',
        classId: 'cls_4sci',
        sectionId: 'sec_4a',
        name: 'مصطفى أحمد كريم',
        guardianPhone: '07701112233',
        behaviorRating: 'ممتاز',
        behaviorPoints: 3,
        behaviorLogs: [{ id: 'bl1', date: today, type: 'positive', points: 2, note: 'مشاركة متميزة وإعراب صحيح' }],
        scores: { c1_m1: 27, c1_m2: 29, c1_daily: 19, c1_beh: 20 },
        notes: ''
      },
      {
        id: 's2',
        classId: 'cls_4sci',
        sectionId: 'sec_4a',
        name: 'علي حسن كاظم',
        guardianPhone: '07802223344',
        behaviorRating: 'جيد',
        behaviorPoints: 1,
        behaviorLogs: [],
        scores: { c1_m1: 22, c1_m2: 24, c1_daily: 16, c1_beh: 17 },
        notes: ''
      },
      {
        id: 's3',
        classId: 'cls_4sci',
        sectionId: 'sec_4a',
        name: 'حسين عباس جاسم',
        guardianPhone: '07713334455',
        behaviorRating: 'مقبول',
        behaviorPoints: -1,
        behaviorLogs: [{ id: 'bl2', date: today, type: 'negative', points: -1, note: 'عدم إحضار دفتر القواعد' }],
        scores: { c1_m1: 11, c1_m2: 12, c1_daily: 10, c1_beh: 12 },
        notes: 'يحتاج متابعة في القواعد'
      },
      {
        id: 's4',
        classId: 'cls_4sci',
        sectionId: 'sec_4a',
        name: 'محمد صادق مهدي',
        guardianPhone: '07814445566',
        behaviorRating: 'ممتاز',
        behaviorPoints: 2,
        behaviorLogs: [],
        scores: { c1_m1: 25, c1_m2: 26, c1_daily: 18, c1_beh: 19 },
        notes: ''
      },
      {
        id: 's5',
        classId: 'cls_4sci',
        sectionId: 'sec_4b',
        name: 'يوسف حيدر فاضل',
        guardianPhone: '07725556677',
        behaviorRating: 'ممتاز',
        behaviorPoints: 2,
        behaviorLogs: [],
        scores: { c1_m1: 28, c1_m2: 27, c1_daily: 19, c1_beh: 20 },
        notes: ''
      },
      {
        id: 's6',
        classId: 'cls_4sci',
        sectionId: 'sec_4b',
        name: 'كرار قاسم سلمان',
        guardianPhone: '07826667788',
        behaviorRating: 'يحتاج متابعة',
        behaviorPoints: -2,
        behaviorLogs: [],
        scores: { c1_m1: 10, c1_m2: 14, c1_daily: 9, c1_beh: 11 },
        notes: ''
      },
      {
        id: 's7',
        classId: 'cls_5sci',
        sectionId: 'sec_5a',
        name: 'أحمد علاء حسين',
        guardianPhone: '07737778899',
        behaviorRating: 'ممتاز',
        behaviorPoints: 3,
        behaviorLogs: [],
        scores: { c2_m1: 88, c2_m2: 92, c2_mid: 90 },
        notes: ''
      },
      {
        id: 's8',
        classId: 'cls_5sci',
        sectionId: 'sec_5a',
        name: 'مرتضى رائد كريم',
        guardianPhone: '07838889900',
        behaviorRating: 'جيد',
        behaviorPoints: 0,
        behaviorLogs: [],
        scores: { c2_m1: 42, c2_m2: 46, c2_mid: 45 },
        notes: ''
      }
    ],
    dailyRecords: {
      [`${today}::cls_4sci::sec_4a`]: {
        s1: { att: 'present', prep: 'excellent', beh: 'excellent', note: '' },
        s2: { att: 'present', prep: 'good', beh: 'good', note: '' },
        s3: { att: 'absent', prep: 'none', beh: 'fair', note: '' },
        s4: { att: 'present', prep: 'excellent', beh: 'excellent', note: '' }
      }
    }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const def = getDefaultState();
    return {
      ...def,
      ...parsed,
      settings: { ...def.settings, ...(parsed.settings || {}) },
      classes: Array.isArray(parsed.classes) ? parsed.classes : def.classes,
      students: Array.isArray(parsed.students) ? parsed.students : def.students,
      dailyRecords: parsed.dailyRecords && typeof parsed.dailyRecords === 'object' ? parsed.dailyRecords : {}
    };
  } catch {
    return getDefaultState();
  }
}

let state = loadState();
let currentView = 'home';
let selectedClassId = state.classes[0]?.id || '';
let selectedSectionId = state.classes[0]?.sections?.[0]?.id || '';
let gradesSectionFilter = selectedSectionId || 'all'; // sectionId | 'all'
let selectedDailyDate = todayISO();
let studentSearchQuery = '';
let reportClassFilter = 'all';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('saveState failed:', err);
  }
}

function ensureValidSelection() {
  if (!state.classes.length) {
    selectedClassId = '';
    selectedSectionId = '';
    gradesSectionFilter = 'all';
    return;
  }
  let cls = state.classes.find((c) => c.id === selectedClassId);
  if (!cls) {
    cls = state.classes[0];
    selectedClassId = cls.id;
  }
  if (!Array.isArray(cls.sections) || cls.sections.length === 0) {
    cls.sections = [{ id: uid('sec'), name: 'شعبة أ' }];
  }
  if (!Array.isArray(cls.columns)) {
    cls.columns = getDefaultColumns();
  }
  if (!cls.sections.some((s) => s.id === selectedSectionId)) {
    selectedSectionId = cls.sections[0].id;
  }
  if (gradesSectionFilter !== 'all' && !cls.sections.some((s) => s.id === gradesSectionFilter)) {
    gradesSectionFilter = cls.sections[0].id;
  }
}

function getSelectedClass() {
  ensureValidSelection();
  return state.classes.find((c) => c.id === selectedClassId) || null;
}

function getSelectedSection() {
  const cls = getSelectedClass();
  if (!cls) return null;
  return cls.sections.find((s) => s.id === selectedSectionId) || cls.sections[0] || null;
}

function getSectionStudents(classId, sectionId = 'all') {
  return (state.students || []).filter(
    (s) => s.classId === classId && (sectionId === 'all' || s.sectionId === sectionId)
  );
}

/* ==========================================================================
   Toast & Modal Helpers
   ========================================================================== */
function showToast(msg, type = 'default') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').hidden = false;
}

function closeModal() {
  document.getElementById('modal-overlay').hidden = true;
  document.getElementById('modal-body').innerHTML = '';
}

function renderHeader() {
  const s = state.settings;
  const titleEl = document.getElementById('header-app-name');
  const subEl = document.getElementById('header-app-sub');
  if (titleEl) titleEl.textContent = s.appName || 'الأستاذ عامر عبدالله';
  if (subEl) subEl.textContent = `${s.schoolName || 'إدارة الصفوف والدرجات'} • ${s.academicYear || '2026 - 2027'}`;
  document.title = `${s.appName || 'الأستاذ عامر عبدالله'} — إدارة الصفوف والدرجات`;
}

function switchView(viewName) {
  currentView = viewName;
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  renderCurrentView();
}

function renderCurrentView() {
  ensureValidSelection();
  renderHeader();
  if (currentView === 'home') renderHomeView();
  else if (currentView === 'classes') renderClassesView();
  else if (currentView === 'grades') renderGradesView();
  else if (currentView === 'daily') renderDailyView();
  else if (currentView === 'reports') renderReportsView();
}

/* ==========================================================================
   محرّك حساب المجموع النهائي ونسب النجاح والرسوب والسجل اليومي
   ========================================================================== */
function calcStudentTotals(student, cls) {
  const cols = cls?.columns || [];
  const includedCols = cols.filter((c) => c.includeInTotal !== false);
  const activeCols = includedCols.length ? includedCols : cols;
  const passPct = Number(cls?.passPercent ?? 50);
  const mode = cls?.calcMode || 'sum';

  let enteredCount = 0;
  let sumScores = 0;
  let sumMax = 0;
  let pctSum = 0;

  activeCols.forEach((col) => {
    const colMax = Math.max(1, Number(col.maxScore) || 100);
    sumMax += colMax;
    const raw = student.scores?.[col.id];
    if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
      const val = Number(raw);
      enteredCount++;
      sumScores += val;
      pctSum += (val / colMax) * 100;
    }
  });

  if (enteredCount === 0 || activeCols.length === 0) {
    return {
      enteredCount: 0,
      finalScore: null,
      finalMax: mode === 'average' ? 100 : sumMax,
      percent: null,
      status: 'pending',
      gradeLabel: 'غير مكتمل'
    };
  }

  let finalScore = 0;
  let finalMax = sumMax;
  let percent = 0;

  if (mode === 'average') {
    finalMax = 100;
    const avgPct = pctSum / enteredCount;
    finalScore = +avgPct.toFixed(1);
    percent = Math.round(avgPct);
  } else {
    finalScore = +sumScores.toFixed(1);
    finalMax = sumMax;
    percent = sumMax > 0 ? Math.round((sumScores / sumMax) * 100) : 0;
  }

  const status = percent >= passPct ? 'pass' : 'fail';
  let gradeLabel = 'راسب';
  if (percent >= 90) gradeLabel = 'امتياز';
  else if (percent >= 80) gradeLabel = 'جيد جداً';
  else if (percent >= 70) gradeLabel = 'جيد';
  else if (percent >= 60) gradeLabel = 'متوسط';
  else if (percent >= passPct) gradeLabel = 'مقبول';

  return {
    enteredCount,
    finalScore,
    finalMax,
    percent,
    status,
    gradeLabel
  };
}

function calcGroupPassStats(cls, sectionId = 'all') {
  if (!cls) {
    return { total: 0, graded: 0, pass: 0, fail: 0, pending: 0, passRate: 0, failRate: 0, avgScore: 0, highest: null, lowest: null, rows: [] };
  }
  const list = getSectionStudents(cls.id, sectionId);
  const rows = list.map((s) => ({
    student: s,
    sectionName: cls.sections.find((sec) => sec.id === s.sectionId)?.name || '',
    calc: calcStudentTotals(s, cls)
  }));

  let graded = 0;
  let pass = 0;
  let fail = 0;
  let pending = 0;
  let scoreSum = 0;
  let highest = null;
  let lowest = null;

  rows.forEach((r) => {
    if (r.calc.status === 'pending') {
      pending++;
    } else {
      graded++;
      scoreSum += r.calc.finalScore;
      if (r.calc.status === 'pass') pass++;
      else fail++;
      if (highest === null || r.calc.finalScore > highest) highest = r.calc.finalScore;
      if (lowest === null || r.calc.finalScore < lowest) lowest = r.calc.finalScore;
    }
  });

  const passRate = graded > 0 ? Math.round((pass / graded) * 100) : 0;
  const failRate = graded > 0 ? Math.round((fail / graded) * 100) : 0;
  const avgScore = graded > 0 ? +(scoreSum / graded).toFixed(1) : 0;

  const ranked = [...rows]
    .filter((r) => r.calc.status !== 'pending')
    .sort((a, b) => (b.calc.finalScore || 0) - (a.calc.finalScore || 0));

  return {
    total: list.length,
    graded,
    pass,
    fail,
    pending,
    passRate,
    failRate,
    avgScore,
    highest,
    lowest,
    rows,
    ranked
  };
}

function getStudentDailyStats(studentId) {
  let presentDays = 0;
  let absentDays = 0;
  let excusedDays = 0;
  let prepPoints = 0;
  let prepCount = 0;
  let behScoreSum = 0;
  let behCount = 0;

  const prepMap = { excellent: 100, good: 80, average: 55, none: 0 };
  const behMap = { excellent: 100, good: 80, fair: 60, poor: 35 };

  Object.values(state.dailyRecords || {}).forEach((dayObj) => {
    const rec = dayObj?.[studentId];
    if (!rec) return;
    if (rec.att === 'present') presentDays++;
    else if (rec.att === 'absent') absentDays++;
    else if (rec.att === 'excused') excusedDays++;

    if (rec.prep && prepMap[rec.prep] !== undefined) {
      prepPoints += prepMap[rec.prep];
      prepCount++;
    }
    if (rec.beh && behMap[rec.beh] !== undefined) {
      behScoreSum += behMap[rec.beh];
      behCount++;
    }
  });

  const totalAtt = presentDays + absentDays + excusedDays;
  const attRate = totalAtt > 0 ? Math.round((presentDays / totalAtt) * 100) : 100;
  const prepAvgPct = prepCount > 0 ? Math.round(prepPoints / prepCount) : null;
  const behAvgPct = behCount > 0 ? Math.round(behScoreSum / behCount) : null;

  return { presentDays, absentDays, excusedDays, totalAtt, attRate, prepCount, prepAvgPct, behCount, behAvgPct };
}

function getTodayAbsenceSummary() {
  const prefix = `${todayISO()}::`;
  let present = 0;
  let absent = 0;
  let excused = 0;
  Object.entries(state.dailyRecords || {}).forEach(([key, dayObj]) => {
    if (!key.startsWith(prefix)) return;
    Object.values(dayObj || {}).forEach((rec) => {
      if (rec?.att === 'present') present++;
      else if (rec?.att === 'absent') absent++;
      else if (rec?.att === 'excused') excused++;
    });
  });
  return { present, absent, excused };
}

/* ==========================================================================
   1. الرئيسية (Home View)
   ========================================================================== */
function renderHomeView() {
  const el = document.getElementById('view-home');
  const totalStudents = state.students.length;
  const totalSections = state.classes.reduce((acc, c) => acc + (c.sections?.length || 0), 0);

  let allGraded = 0;
  let allPass = 0;
  const classSummaries = state.classes.map((cls) => {
    const st = calcGroupPassStats(cls, 'all');
    allGraded += st.graded;
    allPass += st.pass;
    return { cls, st };
  });
  const overallPassRate = allGraded > 0 ? Math.round((allPass / allGraded) * 100) : 0;
  const todayAtt = getTodayAbsenceSummary();

  el.innerHTML = `
    <div class="hero-card">
      <div class="hero-top">
        <div>
          <div class="hero-kicker">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.subject)}</div>
          <h2 class="hero-title">سجل ${escapeHTML(state.settings.teacherName)}</h2>
        </div>
        <span class="badge" style="background:rgba(255,255,255,0.16); color:#fde68a;">${escapeHTML(state.settings.academicYear)}</span>
      </div>
      <div class="hero-stats-row">
        <div>
          <div class="hero-stat-lbl">إجمالي الطلاب</div>
          <div class="hero-stat-val">${totalStudents} طالب</div>
        </div>
        <div>
          <div class="hero-stat-lbl">الصفوف / الشعب</div>
          <div class="hero-stat-val">${state.classes.length} / ${totalSections}</div>
        </div>
        <div>
          <div class="hero-stat-lbl">نسبة النجاح العامة</div>
          <div class="hero-stat-val" style="color:#86efac;">${overallPassRate}%</div>
        </div>
      </div>
    </div>

    <div class="quick-grid">
      <button type="button" class="quick-tile" onclick="openPhotoImportModal('names')">
        <div class="quick-tile-ico gold">📷</div>
        <div>
          <div class="quick-tile-title">استيراد أسماء</div>
          <div class="quick-tile-sub">من صورة أو نص</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="openPhotoImportModal('grades')">
        <div class="quick-tile-ico">📊</div>
        <div>
          <div class="quick-tile-title">توزيع درجات</div>
          <div class="quick-tile-sub">من صورة للسجل</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="switchView('daily')">
        <div class="quick-tile-ico emerald">✓</div>
        <div>
          <div class="quick-tile-title">اليومي والغياب</div>
          <div class="quick-tile-sub">غياب اليوم: ${todayAtt.absent}</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="printGradebookSheet()">
        <div class="quick-tile-ico">🖨</div>
        <div>
          <div class="quick-tile-title">طباعة السجل</div>
          <div class="quick-tile-sub">كشف A4 رسمي</div>
        </div>
      </button>
    </div>

    <div class="section-header">
      <h2 class="section-title">نسب النجاح والرسوب لكل صف دراسي</h2>
      <button type="button" class="btn btn-sm btn-primary" onclick="openClassModal()">+ صف جديد</button>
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
                  <div style="display:flex; gap:5px;">
                    <span class="badge badge-pass">نجاح ${st.passRate}%</span>
                    <span class="badge badge-fail">رسوب ${st.failRate}%</span>
                  </div>
                </div>
                <div class="ratio-bar">
                  <div class="ratio-bar-pass" style="width:${st.graded > 0 ? st.passRate : 0}%;"></div>
                  <div class="ratio-bar-fail" style="width:${st.graded > 0 ? st.failRate : 0}%;"></div>
                </div>
                <div class="ratio-legend">
                  <span style="color:var(--emerald-text);">✓ ناجح: ${st.pass}</span>
                  <span style="color:var(--text-muted);">المتوسط: ${formatScore(st.avgScore)}</span>
                  <span style="color:var(--danger);">✗ راسب: ${st.fail}</span>
                </div>
                <div class="section-pills">
                  ${cls.sections
                    .map((sec) => {
                      const secCnt = getSectionStudents(cls.id, sec.id).length;
                      return `<button type="button" class="sec-pill" onclick="jumpToSectionGrades('${cls.id}', '${sec.id}')">${escapeHTML(sec.name)} (${secCnt})</button>`;
                    })
                    .join('')}
                  <button type="button" class="btn btn-xs btn-secondary" onclick="openSectionModal('${cls.id}')">+ شعبة</button>
                </div>
              </div>
            `)
            .join('')
    }
  `;
}

function jumpToSectionGrades(classId, sectionId) {
  selectedClassId = classId;
  selectedSectionId = sectionId;
  gradesSectionFilter = sectionId;
  switchView('grades');
}

/* ==========================================================================
   2. الصفوف والشعب والطلاب (Classes & Sections View)
   ========================================================================== */
function renderClassesView() {
  const el = document.getElementById('view-classes');
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  const secStudents = cls && sec ? getSectionStudents(cls.id, sec.id) : [];
  const q = studentSearchQuery.trim().toLowerCase();
  const filtered = q ? secStudents.filter((s) => s.name.toLowerCase().includes(q) || (s.guardianPhone || '').includes(q)) : secStudents;

  el.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <h2 class="section-title">الصفوف الدراسية والشعب</h2>
      <button type="button" class="btn btn-sm btn-primary" onclick="openClassModal()">+ صف جديد</button>
    </div>

    ${
      state.classes.length === 0
        ? '<div class="empty-state">أضف أول صف دراسي (مثلاً: الرابع العلمي) ثم أضف الشعب (أ، ب، ج...).</div>'
        : state.classes
            .map((c) => {
              const isSelCls = cls && c.id === cls.id;
              const clsCount = getSectionStudents(c.id, 'all').length;
              return `
                <div class="item-card" style="${isSelCls ? 'border-color:var(--primary); box-shadow:0 0 0 1px var(--primary);' : ''}">
                  <div class="item-top">
                    <div style="cursor:pointer;" onclick="selectClassAndFirstSection('${c.id}')">
                      <h3 class="item-title">${escapeHTML(c.name)}</h3>
                      <div class="item-meta">${escapeHTML(c.subject || state.settings.subject)} • ${clsCount} طالب • ${c.calcMode === 'average' ? 'نظام المعدل' : 'نظام المجموع'} (النجاح ${c.passPercent ?? 50}%)</div>
                    </div>
                    <div style="display:flex; gap:5px;">
                      <button type="button" class="btn btn-xs btn-secondary" onclick="openClassModal('${c.id}')">تعديل</button>
                      <button type="button" class="btn btn-xs btn-danger" onclick="deleteClass('${c.id}')">حذف</button>
                    </div>
                  </div>
                  <div class="section-pills">
                    ${c.sections
                      .map((sc) => {
                        const active = isSelCls && sec && sc.id === sec.id;
                        const cnt = getSectionStudents(c.id, sc.id).length;
                        return `<button type="button" class="sec-pill ${active ? 'active' : ''}" onclick="selectClassAndSection('${c.id}', '${sc.id}')">${escapeHTML(sc.name)} (${cnt})</button>`;
                      })
                      .join('')}
                    <button type="button" class="btn btn-xs btn-primary" onclick="openSectionModal('${c.id}')">+ إضافة شعبة</button>
                  </div>
                </div>
              `;
            })
            .join('')
    }

    ${
      cls && sec
        ? `
      <div class="section-header">
        <h2 class="section-title">طلاب ${escapeHTML(cls.name)} — ${escapeHTML(sec.name)} (${secStudents.length})</h2>
        <div style="display:flex; gap:5px;">
          <button type="button" class="btn btn-xs btn-secondary" onclick="openSectionModal('${cls.id}', '${sec.id}')">تعديل الشعبة</button>
          ${cls.sections.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" onclick="deleteSection('${cls.id}', '${sec.id}')">حذف الشعبة</button>` : ''}
        </div>
      </div>

      <div style="display:flex; gap:6px; margin-bottom:10px; flex-wrap:wrap;">
        <input type="search" class="input" style="flex:1; min-width:160px;" placeholder="ابحث باسم الطالب..." value="${escapeHTML(studentSearchQuery)}" oninput="studentSearchQuery=this.value; renderClassesView()" />
        <button type="button" class="btn btn-sm btn-gold" onclick="openPhotoImportModal('names')">📷 استيراد من صورة</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="openStudentModal()">+ طالب</button>
      </div>

      ${
        filtered.length === 0
          ? '<div class="empty-state">لا يوجد طلاب في هذه الشعبة بعد.<br/><div style="display:flex; justify-content:center; gap:8px; margin-top:10px;"><button type="button" class="btn btn-sm btn-gold" onclick="openPhotoImportModal(\'names\')">📷 استيراد الأسماء من صورة</button><button type="button" class="btn btn-sm btn-primary" onclick="openStudentModal()">+ إضافة طالب يدوياً</button></div></div>'
          : filtered
              .map((s, idx) => {
                const calc = calcStudentTotals(s, cls);
                const dSt = getStudentDailyStats(s.id);
                const absAlert = dSt.absentDays >= (state.settings.absenceAlertLimit || 5);
                const badgeHtml =
                  calc.status === 'pass'
                    ? `<span class="badge badge-pass">ناجح • ${formatScore(calc.finalScore)}/${calc.finalMax}</span>`
                    : calc.status === 'fail'
                      ? `<span class="badge badge-fail">راسب • ${formatScore(calc.finalScore)}/${calc.finalMax}</span>`
                      : '<span class="badge badge-muted">بدون درجات</span>';

                return `
                  <div class="item-card">
                    <div class="item-top">
                      <div>
                        <h3 class="item-title">${idx + 1}. ${escapeHTML(s.name)}</h3>
                        <div class="item-meta">
                          السلوك: <strong>${escapeHTML(s.behaviorRating || 'ممتاز')}</strong> (${s.behaviorPoints >= 0 ? `+${s.behaviorPoints || 0}` : s.behaviorPoints}) •
                          الغياب: <strong style="color:${absAlert ? 'var(--danger)' : 'inherit'}">${dSt.absentDays} يوم</strong>
                          ${s.guardianPhone ? ` • ${escapeHTML(s.guardianPhone)}` : ''}
                        </div>
                      </div>
                      ${badgeHtml}
                    </div>
                    <div class="item-actions">
                      <button type="button" class="btn btn-xs btn-primary" onclick="openStudentProfileModal('${s.id}')">ملف الطالب</button>
                      <button type="button" class="btn btn-xs btn-secondary" onclick="printStudentCard('${s.id}')">🖨 طباعة بطاقة</button>
                      <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendStudentReportWhatsApp('${s.id}')">واتساب</button>
                      <button type="button" class="btn btn-xs btn-secondary" onclick="openStudentModal('${s.id}')">تعديل</button>
                      <button type="button" class="btn btn-xs btn-danger" onclick="deleteStudent('${s.id}')">حذف</button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    `
        : ''
    }
  `;
}

function selectClassAndFirstSection(classId) {
  selectedClassId = classId;
  const cls = state.classes.find((c) => c.id === classId);
  selectedSectionId = cls?.sections?.[0]?.id || '';
  gradesSectionFilter = selectedSectionId || 'all';
  renderCurrentView();
}

function selectClassAndSection(classId, sectionId) {
  selectedClassId = classId;
  selectedSectionId = sectionId;
  gradesSectionFilter = sectionId;
  renderCurrentView();
}

function openClassModal(classId = null) {
  const cls = classId ? state.classes.find((c) => c.id === classId) : null;
  openModal(
    cls ? 'تعديل الصف الدراسي' : 'إضافة صف دراسي جديد',
    `
    <form onsubmit="saveClassForm(event, '${cls?.id || ''}')">
      <div class="form-group">
        <label class="form-label">اسم الصف الدراسي</label>
        <input required name="name" class="input" placeholder="مثال: الرابع العلمي / السادس الأدبي" value="${escapeHTML(cls?.name || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">المادة الدراسية</label>
        <input required name="subject" class="input" placeholder="مثال: اللغة العربية" value="${escapeHTML(cls?.subject || state.settings.subject || 'اللغة العربية')}" />
      </div>
      ${
        !cls
          ? `
        <div class="form-group">
          <label class="form-label">الشعب الابتدائية (افصل بينها بفاصلة — يمكنك إضافة شعب لاحقاً)</label>
          <input name="initialSections" class="input" value="شعبة أ، شعبة ب" placeholder="شعبة أ، شعبة ب، شعبة ج" />
        </div>
      `
          : ''
      }
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">طريقة حساب المجموع النهائي</label>
          <select name="calcMode" class="select">
            <option value="sum" ${(!cls || cls.calcMode === 'sum') ? 'selected' : ''}>مجموع الخانات (مثلاً 30+30+20+20 = 100)</option>
            <option value="average" ${cls?.calcMode === 'average' ? 'selected' : ''}>معدل الخانات (من 100%)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">نسبة النجاح (%)</label>
          <input required type="number" min="1" max="100" name="passPercent" class="input" value="${cls?.passPercent ?? 50}" />
        </div>
      </div>
      <button type="submit" class="btn btn-primary btn-block">${cls ? 'حفظ التعديلات' : 'إضافة الصف الدراسي'}</button>
    </form>
  `
  );
}

function saveClassForm(e, classId = '') {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = String(fd.get('name') || '').trim();
  const subject = String(fd.get('subject') || '').trim() || state.settings.subject;
  const calcMode = fd.get('calcMode') === 'average' ? 'average' : 'sum';
  const passPercent = Math.min(100, Math.max(1, Number(fd.get('passPercent')) || 50));
  if (!name) return;

  if (classId) {
    const cls = state.classes.find((c) => c.id === classId);
    if (cls) {
      cls.name = name;
      cls.subject = subject;
      cls.calcMode = calcMode;
      cls.passPercent = passPercent;
    }
    showToast('تم تحديث إعدادات الصف ✓', 'success');
  } else {
    const rawSecs = String(fd.get('initialSections') || 'شعبة أ')
      .split(/[،,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sections = (rawSecs.length ? rawSecs : ['شعبة أ']).map((sName) => ({ id: uid('sec'), name: sName }));
    const newCls = {
      id: uid('cls'),
      name,
      subject,
      calcMode,
      passPercent,
      sections,
      columns: getDefaultColumns()
    };
    state.classes.push(newCls);
    selectedClassId = newCls.id;
    selectedSectionId = sections[0].id;
    gradesSectionFilter = sections[0].id;
    showToast(`تمت إضافة الصف (${name}) مع ${sections.length} شعبة ✓`, 'success');
  }
  saveState();
  closeModal();
  renderCurrentView();
}

function deleteClass(classId) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  if (!confirm(`حذف الصف "${cls.name}" مع جميع شعبه وطلابه ودرجاته؟`)) return;
  state.classes = state.classes.filter((c) => c.id !== classId);
  state.students = state.students.filter((s) => s.classId !== classId);
  saveState();
  ensureValidSelection();
  showToast('تم حذف الصف');
  renderCurrentView();
}

function openSectionModal(classId, sectionId = null) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const sec = sectionId ? cls.sections.find((s) => s.id === sectionId) : null;
  const nextLetter = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'][cls.sections.length] || String(cls.sections.length + 1);

  openModal(
    sec ? `تعديل الشعبة — ${cls.name}` : `إضافة شعبة جديدة إلى ${cls.name}`,
    `
    <form onsubmit="saveSectionForm(event, '${cls.id}', '${sec?.id || ''}')">
      <div class="form-group">
        <label class="form-label">اسم الشعبة</label>
        <input required name="name" class="input" placeholder="مثال: شعبة ج" value="${escapeHTML(sec ? sec.name : `شعبة ${nextLetter}`)}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">${sec ? 'حفظ الاسم' : '+ إضافة الشعبة'}</button>
    </form>
  `
  );
}

function saveSectionForm(e, classId, sectionId = '') {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const name = String(new FormData(e.target).get('name') || '').trim();
  if (!name) return;

  if (sectionId) {
    const sec = cls.sections.find((s) => s.id === sectionId);
    if (sec) sec.name = name;
    showToast('تم تعديل اسم الشعبة ✓', 'success');
  } else {
    const newSec = { id: uid('sec'), name };
    cls.sections.push(newSec);
    selectedClassId = cls.id;
    selectedSectionId = newSec.id;
    gradesSectionFilter = newSec.id;
    showToast(`تمت إضافة ${name} إلى ${cls.name} ✓`, 'success');
  }
  saveState();
  closeModal();
  renderCurrentView();
}

function deleteSection(classId, sectionId) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls || cls.sections.length <= 1) {
    showToast('لا يمكن حذف الشعبة الوحيدة في الصف', 'error');
    return;
  }
  const sec = cls.sections.find((s) => s.id === sectionId);
  if (!confirm(`حذف "${sec?.name}" مع جميع طلابها ودرجاتهم؟`)) return;
  cls.sections = cls.sections.filter((s) => s.id !== sectionId);
  state.students = state.students.filter((s) => !(s.classId === classId && s.sectionId === sectionId));
  saveState();
  ensureValidSelection();
  showToast('تم حذف الشعبة');
  renderCurrentView();
}

function openStudentModal(studentId = null) {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) {
    showToast('أضف صفاً وشعبة أولاً', 'error');
    return;
  }
  const stu = studentId ? state.students.find((s) => s.id === studentId) : null;
  const targetCls = stu ? state.classes.find((c) => c.id === stu.classId) || cls : cls;
  const secOpts = (targetCls.sections || [])
    .map((sc) => `<option value="${sc.id}" ${(stu ? stu.sectionId : sec.id) === sc.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`)
    .join('');

  openModal(
    stu ? 'تعديل بيانات الطالب' : `إضافة طالب إلى ${cls.name} - ${sec.name}`,
    `
    <form onsubmit="saveStudentForm(event, '${stu?.id || ''}', '${targetCls.id}')">
      <div class="form-group">
        <label class="form-label">اسم الطالب الثلاثي</label>
        <input required name="name" class="input" placeholder="مثال: مصطفى أحمد كريم" value="${escapeHTML(stu?.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الشعبة</label>
          <select name="sectionId" class="select">${secOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label">هاتف ولي الأمر (اختياري للواتساب)</label>
          <input type="tel" name="guardianPhone" class="input" placeholder="0770xxxxxxx" value="${escapeHTML(stu?.guardianPhone || '')}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">تقييم السلوك العام</label>
        <select name="behaviorRating" class="select">
          ${['ممتاز', 'جيد', 'مقبول', 'يحتاج متابعة'].map((b) => `<option value="${b}" ${(stu?.behaviorRating || 'ممتاز') === b ? 'selected' : ''}>${b}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">ملاحظات عن الطالب</label>
        <input name="notes" class="input" placeholder="اختياري..." value="${escapeHTML(stu?.notes || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">${stu ? 'حفظ التعديلات' : 'إضافة الطالب'}</button>
    </form>
  `
  );
}

function saveStudentForm(e, studentId = '', classId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = String(fd.get('name') || '').trim();
  if (!name) return;
  const sectionId = fd.get('sectionId') || selectedSectionId;
  const guardianPhone = String(fd.get('guardianPhone') || '').trim();
  const behaviorRating = fd.get('behaviorRating') || 'ممتاز';
  const notes = String(fd.get('notes') || '').trim();

  if (studentId) {
    const stu = state.students.find((s) => s.id === studentId);
    if (stu) {
      stu.name = name;
      stu.sectionId = sectionId;
      stu.guardianPhone = guardianPhone;
      stu.behaviorRating = behaviorRating;
      stu.notes = notes;
    }
    showToast('تم تحديث بيانات الطالب ✓', 'success');
  } else {
    state.students.push({
      id: uid('stu'),
      classId,
      sectionId,
      name,
      guardianPhone,
      behaviorRating,
      behaviorPoints: 0,
      behaviorLogs: [],
      scores: {},
      notes
    });
    showToast(`تمت إضافة الطالب (${name}) ✓`, 'success');
  }
  saveState();
  closeModal();
  renderCurrentView();
}

function deleteStudent(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  if (!confirm(`حذف الطالب "${s.name}" وجميع درجاته؟`)) return;
  state.students = state.students.filter((x) => x.id !== studentId);
  saveState();
  showToast('تم حذف الطالب');
  renderCurrentView();
}

/* ==========================================================================
   3. سجل الدرجات القابل للتعديل وإضافة الخانات (Gradebook View)
   ========================================================================== */
function renderGradesView() {
  const el = document.getElementById('view-grades');
  const cls = getSelectedClass();
  if (!cls) {
    el.innerHTML = '<div class="empty-state">أضف صفاً دراسياً أولاً من تبويب <strong>الشعب</strong>.</div>';
    return;
  }

  const cols = cls.columns || [];
  const stats = calcGroupPassStats(cls, gradesSectionFilter);
  const classAllStats = calcGroupPassStats(cls, 'all');
  const secLabel = gradesSectionFilter === 'all' ? 'كل الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');

  el.innerHTML = `
    <div class="selector-bar">
      <div class="selector-row">
        <div>
          <label class="selector-label">الصف الدراسي</label>
          <select class="select" style="height:35px;" onchange="selectClassAndFirstSection(this.value)">
            ${state.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="selector-label">الشعبة</label>
          <select class="select" style="height:35px;" onchange="gradesSectionFilter=this.value; if(this.value!=='all') selectedSectionId=this.value; renderGradesView()">
            <option value="all" ${gradesSectionFilter === 'all' ? 'selected' : ''}>كل شعب الصف (${classAllStats.total})</option>
            ${cls.sections.map((sc) => `<option value="${sc.id}" ${gradesSectionFilter === sc.id ? 'selected' : ''}>${escapeHTML(sc.name)} (${getSectionStudents(cls.id, sc.id).length})</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:9px;">
        <button type="button" class="btn btn-xs btn-primary" onclick="openColumnModal('${cls.id}')">+ إضافة خانة</button>
        <button type="button" class="btn btn-xs btn-gold" onclick="openPhotoImportModal('grades')">📷 توزيع درجات من صورة</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openClassModal('${cls.id}')">⚙ ${cls.calcMode === 'average' ? 'المعدل' : 'المجموع'} (${cls.passPercent ?? 50}%)</button>
        <button type="button" class="btn btn-xs btn-emerald" onclick="printGradebookSheet()">🖨 طباعة السجل</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="exportGradebookCSV()">📥 Excel</button>
      </div>
    </div>

    <!-- Live Pass / Fail Panel -->
    <div id="gb-pass-panel" class="pass-panel">
      ${renderPassPanelInnerHtml(stats, `${cls.name} — ${secLabel}`, classAllStats, gradesSectionFilter !== 'all')}
    </div>

    ${
      stats.rows.length === 0
        ? `<div class="empty-state">لا يوجد طلاب في ${escapeHTML(cls.name)} (${escapeHTML(secLabel)}).<br/><button type="button" class="btn btn-sm btn-gold" style="margin-top:8px;" onclick="openPhotoImportModal('names')">📷 استيراد أسماء من صورة</button></div>`
        : `
      <div class="gradebook-wrap">
        <table class="gb-table" id="gradebook-table">
          <thead>
            <tr>
              <th class="gb-sticky">اسم الطالب (${stats.rows.length})</th>
              ${cols
                .map(
                  (col) => `
                <th>
                  <div class="gb-col-head">
                    <button type="button" class="gb-col-edit-btn" title="اضغط لتعديل أو حذف أو تحريك الخانة" onclick="openColumnModal('${cls.id}', '${col.id}')">
                      ${escapeHTML(col.name)} ✎
                    </button>
                    <span class="gb-col-max">من ${col.maxScore}${col.includeInTotal === false ? ' • إضافي' : ''}</span>
                  </div>
                </th>
              `
                )
                .join('')}
              <th>${cls.calcMode === 'average' ? 'المعدل' : 'المجموع'}</th>
              <th>النتيجة</th>
            </tr>
          </thead>
          <tbody>
            ${stats.rows
              .map((row, rIdx) => {
                const s = row.student;
                const c = row.calc;
                const rowCls = c.status === 'pass' ? 'gb-row-pass' : c.status === 'fail' ? 'gb-row-fail' : '';
                const badgeCls = c.status === 'pass' ? 'badge-pass' : c.status === 'fail' ? 'badge-fail' : 'badge-muted';
                const statusLabel = c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '—';
                return `
                  <tr id="gb-row-${s.id}" class="${rowCls}">
                    <td class="gb-sticky">
                      <div class="gb-stu-name" onclick="openStudentProfileModal('${s.id}')">
                        <span class="gb-stu-num">${rIdx + 1}</span>
                        <span>${escapeHTML(s.name)}${gradesSectionFilter === 'all' ? ` <small style="color:var(--text-muted); font-weight:600;">(${escapeHTML(row.sectionName)})</small>` : ''}</span>
                      </div>
                    </td>
                    ${cols
                      .map((col, cIdx) => {
                        const val = s.scores?.[col.id];
                        const over = val !== undefined && val !== '' && Number(val) > Number(col.maxScore);
                        return `
                          <td>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              class="gb-score-input ${over ? 'over-max' : ''}"
                              data-row="${rIdx}"
                              data-col="${cIdx}"
                              value="${val !== undefined && val !== null ? val : ''}"
                              placeholder="-"
                              oninput="handleInlineScoreInput('${s.id}', '${col.id}', this, ${col.maxScore})"
                              onkeydown="handleGradeKeyNav(event, ${rIdx}, ${cIdx})"
                            />
                          </td>
                        `;
                      })
                      .join('')}
                    <td id="gb-tot-${s.id}" class="gb-total-cell">${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</td>
                    <td id="gb-res-${s.id}"><span class="badge ${badgeCls}">${statusLabel}${c.percent !== null ? ` ${c.percent}%` : ''}</span></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
      <div class="item-meta" style="text-align:center;">
        💡 اضغط على عنوان أي خانة لتعديلها أو حذفها أو نقلها، واضغط <strong>Enter</strong> للانتقال السريع للطالب التالي.
      </div>
    `
    }
  `;
}

function renderPassPanelInnerHtml(stats, titleLabel, classAllStats = null, showClassNote = false) {
  const classSummaryLine =
    showClassNote && classAllStats
      ? `<div class="item-meta" style="margin-top:6px; padding-top:5px; border-top:1px dashed var(--border);">إجمالي الصف بالكامل (كل الشعب): نجاح <strong style="color:var(--emerald-text);">${classAllStats.passRate}% (${classAllStats.pass})</strong> • رسوب <strong style="color:var(--danger);">${classAllStats.failRate}% (${classAllStats.fail})</strong></div>`
      : '';

  return `
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:7px;">
      <strong style="font-size:0.8rem; color:var(--primary);">إحصائية ${escapeHTML(titleLabel)}</strong>
      <span class="item-meta">المتوسط: <strong>${formatScore(stats.avgScore)}</strong></span>
    </div>
    <div class="pass-metrics">
      <div class="pass-metric">
        <div class="pass-metric-lbl">ناجح</div>
        <div class="pass-metric-val" style="color:var(--emerald-text);">${stats.pass}</div>
      </div>
      <div class="pass-metric">
        <div class="pass-metric-lbl">راسب</div>
        <div class="pass-metric-val" style="color:var(--danger);">${stats.fail}</div>
      </div>
      <div class="pass-metric">
        <div class="pass-metric-lbl">نسبة النجاح</div>
        <div class="pass-metric-val" style="color:var(--emerald-text);">${stats.passRate}%</div>
      </div>
      <div class="pass-metric">
        <div class="pass-metric-lbl">نسبة الرسوب</div>
        <div class="pass-metric-val" style="color:var(--danger);">${stats.failRate}%</div>
      </div>
    </div>
    <div class="ratio-bar">
      <div class="ratio-bar-pass" style="width:${stats.graded > 0 ? stats.passRate : 0}%;"></div>
      <div class="ratio-bar-fail" style="width:${stats.graded > 0 ? stats.failRate : 0}%;"></div>
    </div>
    ${classSummaryLine}
  `;
}

function handleInlineScoreInput(studentId, colId, inputEl, colMax) {
  const s = state.students.find((x) => x.id === studentId);
  const cls = getSelectedClass();
  if (!s || !cls) return;
  if (!s.scores) s.scores = {};

  const raw = String(inputEl.value).trim();
  if (raw === '') {
    delete s.scores[colId];
    inputEl.classList.remove('over-max');
  } else {
    const val = Number(raw);
    if (!Number.isNaN(val) && val >= 0) {
      s.scores[colId] = val;
      inputEl.classList.toggle('over-max', val > Number(colMax));
    }
  }
  saveState();

  // Live DOM update without losing focus!
  const c = calcStudentTotals(s, cls);
  const rowEl = document.getElementById(`gb-row-${s.id}`);
  const totEl = document.getElementById(`gb-tot-${s.id}`);
  const resEl = document.getElementById(`gb-res-${s.id}`);
  if (rowEl) {
    rowEl.classList.remove('gb-row-pass', 'gb-row-fail');
    if (c.status === 'pass') rowEl.classList.add('gb-row-pass');
    else if (c.status === 'fail') rowEl.classList.add('gb-row-fail');
  }
  if (totEl) totEl.textContent = c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-';
  if (resEl) {
    const badgeCls = c.status === 'pass' ? 'badge-pass' : c.status === 'fail' ? 'badge-fail' : 'badge-muted';
    const label = c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '—';
    resEl.innerHTML = `<span class="badge ${badgeCls}">${label}${c.percent !== null ? ` ${c.percent}%` : ''}</span>`;
  }

  const panelEl = document.getElementById('gb-pass-panel');
  if (panelEl) {
    const stats = calcGroupPassStats(cls, gradesSectionFilter);
    const allStats = calcGroupPassStats(cls, 'all');
    const secLabel = gradesSectionFilter === 'all' ? 'كل الشعب' : (cls.sections.find((sec) => sec.id === gradesSectionFilter)?.name || '');
    panelEl.innerHTML = renderPassPanelInnerHtml(stats, `${cls.name} — ${secLabel}`, allStats, gradesSectionFilter !== 'all');
  }
}

function handleGradeKeyNav(e, rowIdx, colIdx) {
  if (e.key === 'Enter' || e.key === 'ArrowDown') {
    e.preventDefault();
    const next = document.querySelector(`.gb-score-input[data-row="${rowIdx + 1}"][data-col="${colIdx}"]`);
    if (next) { next.focus(); next.select(); }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    const prev = document.querySelector(`.gb-score-input[data-row="${rowIdx - 1}"][data-col="${colIdx}"]`);
    if (prev) { prev.focus(); prev.select(); }
  }
}

function openColumnModal(classId, colId = null) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const colIdx = colId ? cls.columns.findIndex((x) => x.id === colId) : -1;
  const col = colIdx !== -1 ? cls.columns[colIdx] : null;

  openModal(
    col ? `تعديل خانة: ${col.name}` : `إضافة خانة جديدة إلى ${cls.name}`,
    `
    <form onsubmit="saveColumnForm(event, '${cls.id}', '${col?.id || ''}')">
      <div class="form-group">
        <label class="form-label">اسم الخانة</label>
        <input required name="name" class="input" placeholder="مثال: امتحان يومي / الشفهي / نصف السنة / الواجبات" value="${escapeHTML(col?.name || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">الدرجة العظمى للخانة</label>
        <input required type="number" min="1" max="1000" name="maxScore" class="input" value="${col ? col.maxScore : 10}" />
      </div>
      <div class="form-group" style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" id="chk-col-incl" name="includeInTotal" ${!col || col.includeInTotal !== false ? 'checked' : ''} />
        <label for="chk-col-incl" style="font-size:0.84rem; font-weight:700;">تدخل هذه الخانة في حساب المجموع النهائي والنجاح</label>
      </div>
      <button type="submit" class="btn btn-primary btn-block">${col ? 'حفظ تعديل الخانة' : '+ إضافة الخانة للسجل'}</button>
    </form>
    ${
      col
        ? `
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:10px;">
        <button type="button" class="btn btn-sm btn-secondary" onclick="moveColumn('${cls.id}', '${col.id}', -1)" ${colIdx <= 0 ? 'disabled' : ''}>→ تحريك يمين</button>
        <button type="button" class="btn btn-sm btn-secondary" onclick="moveColumn('${cls.id}', '${col.id}', 1)" ${colIdx >= cls.columns.length - 1 ? 'disabled' : ''}>← تحريك يسار</button>
        <button type="button" class="btn btn-sm btn-danger" onclick="deleteColumn('${cls.id}', '${col.id}')">حذف الخانة</button>
      </div>
    `
        : ''
    }
  `
  );
}

function saveColumnForm(e, classId, colId = '') {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const fd = new FormData(e.target);
  const name = String(fd.get('name') || '').trim();
  const maxScore = Math.max(1, Number(fd.get('maxScore')) || 10);
  const includeInTotal = Boolean(fd.get('includeInTotal'));
  if (!name) return;

  if (colId) {
    const col = cls.columns.find((c) => c.id === colId);
    if (col) {
      col.name = name;
      col.maxScore = maxScore;
      col.includeInTotal = includeInTotal;
    }
    showToast('تم تعديل الخانة وإعادة حساب المجاميع ✓', 'success');
  } else {
    const newCol = { id: uid('col'), name, maxScore, includeInTotal };
    cls.columns.push(newCol);
    if (typeof ocrModalState !== 'undefined') ocrModalState.columnId = newCol.id;
    showToast(`تمت إضافة خانة "${name}" بنجاح ✓`, 'success');
  }
  saveState();
  closeModal();
  renderCurrentView();
}

function moveColumn(classId, colId, dir) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const idx = cls.columns.findIndex((c) => c.id === colId);
  const next = idx + dir;
  if (idx === -1 || next < 0 || next >= cls.columns.length) return;
  const [item] = cls.columns.splice(idx, 1);
  cls.columns.splice(next, 0, item);
  saveState();
  closeModal();
  renderCurrentView();
}

function deleteColumn(classId, colId) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  if (cls.columns.length <= 1) {
    showToast('يجب بقاء خانة واحدة على الأقل في السجل', 'error');
    return;
  }
  const col = cls.columns.find((c) => c.id === colId);
  if (!confirm(`حذف خانة "${col?.name}" وجميع الدرجات المسجّلة فيها؟`)) return;
  cls.columns = cls.columns.filter((c) => c.id !== colId);
  state.students
    .filter((s) => s.classId === classId)
    .forEach((s) => {
      if (s.scores) delete s.scores[colId];
    });
  saveState();
  closeModal();
  showToast('تم حذف الخانة');
  renderCurrentView();
}

/* ==========================================================================
   4. اليومي والغياب والتحضير والسلوك (Daily View)
   ========================================================================== */
function getDailyRecordKey(dateStr, classId, sectionId) {
  return `${dateStr}::${classId}::${sectionId}`;
}

function getDailyRec(dateStr, classId, sectionId, studentId) {
  const key = getDailyRecordKey(dateStr, classId, sectionId);
  return state.dailyRecords?.[key]?.[studentId] || { att: '', prep: '', beh: '', note: '' };
}

function setDailyField(studentId, field, value) {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) return;
  const key = getDailyRecordKey(selectedDailyDate, cls.id, sec.id);
  if (!state.dailyRecords) state.dailyRecords = {};
  if (!state.dailyRecords[key]) state.dailyRecords[key] = {};
  const cur = state.dailyRecords[key][studentId] || { att: 'present', prep: '', beh: '', note: '' };
  cur[field] = value;
  if (field === 'prep' && value !== 'none' && !cur.att) cur.att = 'present';
  if (field === 'beh' && !cur.att) cur.att = 'present';
  state.dailyRecords[key][studentId] = cur;

  // Also keep student's latest behavior rating synced when setting daily behavior
  if (field === 'beh') {
    const stu = state.students.find((s) => s.id === studentId);
    const labelMap = { excellent: 'ممتاز', good: 'جيد', fair: 'مقبول', poor: 'يحتاج متابعة' };
    if (stu && labelMap[value]) stu.behaviorRating = labelMap[value];
  }

  saveState();
  renderDailyView();
}

function bulkMarkDaily(field, value, toastMsg) {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) return;
  const students = getSectionStudents(cls.id, sec.id);
  if (!students.length) return;
  const key = getDailyRecordKey(selectedDailyDate, cls.id, sec.id);
  if (!state.dailyRecords[key]) state.dailyRecords[key] = {};
  students.forEach((s) => {
    const cur = state.dailyRecords[key][s.id] || { att: 'present', prep: '', beh: '', note: '' };
    cur[field] = value;
    state.dailyRecords[key][s.id] = cur;
  });
  saveState();
  showToast(toastMsg, 'success');
  renderDailyView();
}

function renderDailyView() {
  const el = document.getElementById('view-daily');
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) {
    el.innerHTML = '<div class="empty-state">أضف صفاً وشعبة أولاً من تبويب <strong>الشعب</strong>.</div>';
    return;
  }

  const students = getSectionStudents(cls.id, sec.id);
  let pCnt = 0;
  let aCnt = 0;
  let eCnt = 0;
  students.forEach((s) => {
    const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
    if (rec.att === 'present') pCnt++;
    else if (rec.att === 'absent') aCnt++;
    else if (rec.att === 'excused') eCnt++;
  });

  el.innerHTML = `
    <div class="selector-bar">
      <div class="selector-row" style="margin-bottom:8px;">
        <div>
          <label class="selector-label">الصف الدراسي</label>
          <select class="select" style="height:35px;" onchange="selectClassAndFirstSection(this.value)">
            ${state.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="selector-label">الشعبة</label>
          <select class="select" style="height:35px;" onchange="selectedSectionId=this.value; renderDailyView()">
            ${cls.sections.map((sc) => `<option value="${sc.id}" ${sc.id === sec.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
        <input type="date" class="input" style="max-width:155px; height:34px;" value="${selectedDailyDate}" onchange="selectedDailyDate=this.value; renderDailyView()" />
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-emerald" onclick="bulkMarkDaily('att', 'present', 'تم تحضير جميع طلاب الشعبة ✓')">✓ تحضير الكل</button>
          <button type="button" class="btn btn-xs btn-gold" onclick="openSyncDailyToGradeModal()">⚡ ترحيل للدرجات</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="printDailyAttendanceSheet()">🖨 طباعة الكشف</button>
        </div>
      </div>
    </div>

    <div class="info-banner" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
      <span>تاريخ <strong>${selectedDailyDate}</strong> • الطلاب: <strong>${students.length}</strong></span>
      <span>حضور: <strong style="color:var(--emerald-text);">${pCnt}</strong> • غياب: <strong style="color:var(--danger);">${aCnt}</strong> • إجازة: <strong style="color:var(--gold);">${eCnt}</strong></span>
    </div>

    ${
      students.length === 0
        ? '<div class="empty-state">لا يوجد طلاب في هذه الشعبة بعد.</div>'
        : students
            .map((s, idx) => {
              const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
              const dSt = getStudentDailyStats(s.id);
              const absWarn = dSt.absentDays >= (state.settings.absenceAlertLimit || 5);
              return `
                <div class="item-card">
                  <div class="item-top" style="margin-bottom:4px;">
                    <div>
                      <h3 class="item-title">${idx + 1}. ${escapeHTML(s.name)}</h3>
                      <div class="item-meta">
                        إجمالي الغياب: <strong style="color:${absWarn ? 'var(--danger)' : 'inherit'}">${dSt.absentDays} يوم${absWarn ? ' ⚠️' : ''}</strong> •
                        نقاط السلوك: <strong style="color:${(s.behaviorPoints || 0) >= 0 ? 'var(--emerald-text)' : 'var(--danger)'}">${(s.behaviorPoints || 0) >= 0 ? `+${s.behaviorPoints || 0}` : s.behaviorPoints}</strong>
                      </div>
                    </div>
                    <div style="display:flex; gap:4px;">
                      <button type="button" class="btn btn-xs btn-secondary" onclick="openBehaviorLogModal('${s.id}')">± سلوك</button>
                      ${rec.att === 'absent' ? `<button type="button" class="btn btn-xs btn-whatsapp" onclick="sendAbsenceWhatsApp('${s.id}')">تنبيه غياب</button>` : ''}
                    </div>
                  </div>

                  <div class="daily-controls-grid">
                    <div class="daily-control-row">
                      <span class="daily-control-lbl">الغياب اليومي:</span>
                      <div class="pill-group">
                        <button type="button" class="pill-opt ${rec.att === 'present' ? 'active-green' : ''}" onclick="setDailyField('${s.id}', 'att', 'present')">حاضر</button>
                        <button type="button" class="pill-opt ${rec.att === 'absent' ? 'active-red' : ''}" onclick="setDailyField('${s.id}', 'att', 'absent')">غائب</button>
                        <button type="button" class="pill-opt ${rec.att === 'excused' ? 'active-gold' : ''}" onclick="setDailyField('${s.id}', 'att', 'excused')">مجاز</button>
                      </div>
                    </div>
                    <div class="daily-control-row">
                      <span class="daily-control-lbl">التحضير اليومي:</span>
                      <div class="pill-group">
                        <button type="button" class="pill-opt ${rec.prep === 'excellent' ? 'active-green' : ''}" onclick="setDailyField('${s.id}', 'prep', 'excellent')">ممتاز</button>
                        <button type="button" class="pill-opt ${rec.prep === 'good' ? 'active-navy' : ''}" onclick="setDailyField('${s.id}', 'prep', 'good')">جيد</button>
                        <button type="button" class="pill-opt ${rec.prep === 'average' ? 'active-gold' : ''}" onclick="setDailyField('${s.id}', 'prep', 'average')">متوسط</button>
                        <button type="button" class="pill-opt ${rec.prep === 'none' ? 'active-red' : ''}" onclick="setDailyField('${s.id}', 'prep', 'none')">لم يحضّر</button>
                      </div>
                    </div>
                    <div class="daily-control-row">
                      <span class="daily-control-lbl">السلوك:</span>
                      <div class="pill-group">
                        <button type="button" class="pill-opt ${rec.beh === 'excellent' ? 'active-green' : ''}" onclick="setDailyField('${s.id}', 'beh', 'excellent')">ممتاز</button>
                        <button type="button" class="pill-opt ${rec.beh === 'good' ? 'active-navy' : ''}" onclick="setDailyField('${s.id}', 'beh', 'good')">جيد</button>
                        <button type="button" class="pill-opt ${rec.beh === 'fair' ? 'active-gold' : ''}" onclick="setDailyField('${s.id}', 'beh', 'fair')">مقبول</button>
                        <button type="button" class="pill-opt ${rec.beh === 'poor' ? 'active-red' : ''}" onclick="setDailyField('${s.id}', 'beh', 'poor')">متابعة</button>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')
    }
  `;
}

function sendAbsenceWhatsApp(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const dSt = getStudentDailyStats(s.id);
  const msg = `السلام عليكم ولي أمر الطالب (${s.name}) المحترم.\nنود إبلاغكم من ${state.settings.teacherName} (${state.settings.schoolName}) بأن الطالب تغيّب اليوم (${selectedDailyDate}) عن درس ${cls?.subject || state.settings.subject} (${cls?.name || ''} - ${sec?.name || ''}).\nإجمالي الغيابات المسجّلة: ${dSt.absentDays} يوم.\nيرجى المتابعة ولكم جزيل الشكر.`;
  openWhatsApp(s.guardianPhone, msg);
}

function openBehaviorLogModal(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const logs = (s.behaviorLogs || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  openModal(
    `سجل السلوك والملاحظات — ${s.name}`,
    `
    <div class="info-banner">
      التقييم العام: <strong>${escapeHTML(s.behaviorRating || 'ممتاز')}</strong> • مجموع النقاط: <strong>${(s.behaviorPoints || 0) >= 0 ? `+${s.behaviorPoints || 0}` : s.behaviorPoints}</strong>
    </div>
    <form onsubmit="saveBehaviorLogForm(event, '${s.id}')" style="margin-bottom:12px;">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">نوع الملاحظة السلوكية</label>
          <select name="type" class="select">
            <option value="positive">سلوك إيجابي / مشاركة (+)</option>
            <option value="negative">ملاحظة سلوكية / مخالفة (-)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">النقاط</label>
          <input required type="number" min="1" max="10" name="points" class="input" value="1" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">التفاصيل / السبب</label>
        <input required name="note" class="input" placeholder="مثال: انضباط ومشاركة / تشويش / عدم إحضار الواجب" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">حفظ الملاحظة السلوكية</button>
    </form>

    <div class="section-header" style="margin:6px 0;">
      <strong style="font-size:0.82rem; color:var(--primary);">السجل السلوكي (${logs.length})</strong>
    </div>
    ${
      logs.length === 0
        ? '<div class="empty-state" style="padding:12px;">لا توجد ملاحظات سلوكية مسجّلة.</div>'
        : logs
            .map(
              (b) => `
          <div class="item-card" style="padding:8px 10px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div style="font-weight:700; font-size:0.82rem;">${escapeHTML(b.note)}</div>
              <div class="item-meta">${escapeHTML(b.date)}</div>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="badge ${b.type === 'positive' ? 'badge-pass' : 'badge-fail'}">${b.type === 'positive' ? '+' : '-'}${Math.abs(Number(b.points) || 1)}</span>
              <button type="button" class="btn btn-xs btn-danger" onclick="deleteBehaviorLog('${s.id}', '${b.id}')">حذف</button>
            </div>
          </div>
        `
            )
            .join('')
    }
  `
  );
}

function saveBehaviorLogForm(e, studentId) {
  e.preventDefault();
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const fd = new FormData(e.target);
  const type = fd.get('type') === 'negative' ? 'negative' : 'positive';
  const pts = Math.max(1, Number(fd.get('points')) || 1);
  const delta = type === 'positive' ? pts : -pts;
  const note = String(fd.get('note') || '').trim();
  if (!note) return;

  if (!s.behaviorLogs) s.behaviorLogs = [];
  s.behaviorLogs.unshift({ id: uid('bl'), date: selectedDailyDate || todayISO(), type, points: delta, note });
  s.behaviorPoints = (Number(s.behaviorPoints) || 0) + delta;
  if (s.behaviorPoints >= 2) s.behaviorRating = 'ممتاز';
  else if (s.behaviorPoints >= 0) s.behaviorRating = 'جيد';
  else if (s.behaviorPoints >= -2) s.behaviorRating = 'مقبول';
  else s.behaviorRating = 'يحتاج متابعة';

  saveState();
  showToast('تم حفظ الملاحظة السلوكية ✓', 'success');
  renderCurrentView();
  openBehaviorLogModal(studentId);
}

function deleteBehaviorLog(studentId, logId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const target = (s.behaviorLogs || []).find((b) => b.id === logId);
  if (!target) return;
  s.behaviorLogs = s.behaviorLogs.filter((b) => b.id !== logId);
  s.behaviorPoints = (Number(s.behaviorPoints) || 0) - (Number(target.points) || 0);
  saveState();
  renderCurrentView();
  openBehaviorLogModal(studentId);
}

function openSyncDailyToGradeModal() {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec || !cls.columns?.length) return;

  openModal(
    'ترحيل التحضير اليومي أو السلوك إلى سجل الدرجات',
    `
    <div class="info-banner">
      يحوّل البرنامج تقييمات <strong>التحضير اليومي</strong> أو <strong>السلوك</strong> المسجّلة للشعبة تلقائياً إلى درجات داخل الخانة التي تختارها من سجل الدرجات!
    </div>
    <form onsubmit="applySyncDailyToGrade(event, '${cls.id}', '${sec.id}')">
      <div class="form-group">
        <label class="form-label">المصدر</label>
        <select name="source" class="select">
          <option value="prep">معدل التحضير اليومي للطلاب</option>
          <option value="beh">تقييم السلوك والالتزام اليومي</option>
          <option value="att">نسبة الحضور (بدون غياب)</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">الخانة المستهدفة في سجل الدرجات</label>
        <select name="colId" class="select">
          ${cls.columns.map((c) => `<option value="${c.id}">${escapeHTML(c.name)} (من ${c.maxScore})</option>`).join('')}
        </select>
      </div>
      <button type="submit" class="btn btn-emerald btn-block">⚡ ترحيل وحساب الدرجات الآن</button>
    </form>
  `
  );
}

function applySyncDailyToGrade(e, classId, sectionId) {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const fd = new FormData(e.target);
  const source = fd.get('source');
  const colId = fd.get('colId');
  const col = cls.columns.find((c) => c.id === colId);
  if (!col) return;

  const maxScore = Number(col.maxScore) || 10;
  const students = getSectionStudents(classId, sectionId);
  let updated = 0;

  students.forEach((s) => {
    const dSt = getStudentDailyStats(s.id);
    let pct = null;
    if (source === 'prep') pct = dSt.prepAvgPct;
    else if (source === 'beh') pct = dSt.behAvgPct !== null ? dSt.behAvgPct : Math.min(100, Math.max(40, 80 + (Number(s.behaviorPoints) || 0) * 5));
    else if (source === 'att') pct = dSt.totalAtt > 0 ? dSt.attRate : null;

    if (pct !== null) {
      if (!s.scores) s.scores = {};
      s.scores[col.id] = Math.round((pct / 100) * maxScore);
      updated++;
    }
  });

  saveState();
  closeModal();
  showToast(`تم ترحيل درجات (${updated}) طالب إلى خانة "${col.name}" ✓`, 'success');
  gradesSectionFilter = sectionId;
  switchView('grades');
}

/* ==========================================================================
   5. التقارير ونسب النجاح والرسوب + ملف الطالب (Reports View)
   ========================================================================== */
function renderReportsView() {
  const el = document.getElementById('view-reports');
  const targetCls = reportClassFilter === 'all' ? getSelectedClass() : state.classes.find((c) => c.id === reportClassFilter) || getSelectedClass();
  const topStats = targetCls ? calcGroupPassStats(targetCls, 'all') : null;
  const failRows = topStats ? topStats.rows.filter((r) => r.calc.status === 'fail') : [];

  el.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <h2 class="section-title">نسب النجاح والرسوب لكل صف وشعبة</h2>
      <button type="button" class="btn btn-sm btn-emerald" onclick="printAllClassesSummarySheet()">🖨 طباعة التقرير</button>
    </div>

    ${
      state.classes.length === 0
        ? '<div class="empty-state">لا توجد صفوف مسجّلة بعد.</div>'
        : state.classes
            .map((cls) => {
              const allSt = calcGroupPassStats(cls, 'all');
              return `
                <div class="item-card">
                  <div class="item-top">
                    <div>
                      <h3 class="item-title">${escapeHTML(cls.name)} — ${escapeHTML(cls.subject || state.settings.subject)}</h3>
                      <div class="item-meta">الطلاب: ${allSt.total} • الممتحنون: ${allSt.graded} • المتوسط: <strong>${formatScore(allSt.avgScore)}</strong></div>
                    </div>
                    <span class="badge badge-pass">نجاح ${allSt.passRate}%</span>
                  </div>
                  <div class="ratio-bar" style="margin-bottom:6px;">
                    <div class="ratio-bar-pass" style="width:${allSt.graded > 0 ? allSt.passRate : 0}%;"></div>
                    <div class="ratio-bar-fail" style="width:${allSt.graded > 0 ? allSt.failRate : 0}%;"></div>
                  </div>
                  <table class="sheet-table" style="margin-bottom:0; font-size:0.74rem;">
                    <thead>
                      <tr>
                        <th>الشعبة</th>
                        <th>العدد</th>
                        <th>ناجح</th>
                        <th>راسب</th>
                        <th>نسبة النجاح</th>
                        <th>نسبة الرسوب</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${cls.sections
                        .map((sec) => {
                          const sSt = calcGroupPassStats(cls, sec.id);
                          return `
                            <tr>
                              <td class="name-col">${escapeHTML(sec.name)}</td>
                              <td>${sSt.total}</td>
                              <td style="color:var(--emerald-text); font-weight:800;">${sSt.pass}</td>
                              <td style="color:var(--danger); font-weight:800;">${sSt.fail}</td>
                              <td><strong>${sSt.passRate}%</strong></td>
                              <td>${sSt.failRate}%</td>
                            </tr>
                          `;
                        })
                        .join('')}
                      <tr style="background:#f0f4f9; font-weight:800;">
                        <td class="name-col">إجمالي الصف</td>
                        <td>${allSt.total}</td>
                        <td style="color:var(--emerald-text);">${allSt.pass}</td>
                        <td style="color:var(--danger);">${allSt.fail}</td>
                        <td>${allSt.passRate}%</td>
                        <td>${allSt.failRate}%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `;
            })
            .join('')
    }

    ${
      targetCls && topStats
        ? `
      <div class="section-header">
        <h2 class="section-title">أوائل الصف (${escapeHTML(targetCls.name)})</h2>
        <select class="select" style="max-width:155px; height:34px;" onchange="reportClassFilter=this.value; renderReportsView()">
          ${state.classes.map((c) => `<option value="${c.id}" ${c.id === targetCls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="item-card">
        ${
          topStats.ranked.length === 0
            ? '<div class="item-meta" style="text-align:center;">لا توجد درجات مسجّلة لهذا الصف بعد.</div>'
            : topStats.ranked
                .slice(0, 5)
                .map(
                  (r, i) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; ${i > 0 ? 'border-top:1px solid var(--border);' : ''}">
                <div>
                  <strong>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${escapeHTML(r.student.name)}</strong>
                  <span class="item-meta"> (${escapeHTML(r.sectionName)})</span>
                </div>
                <span class="badge ${r.calc.status === 'pass' ? 'badge-pass' : 'badge-fail'}">${formatScore(r.calc.finalScore)} / ${r.calc.finalMax} (${r.calc.percent}%)</span>
              </div>
            `
                )
                .join('')
        }
      </div>

      ${
        failRows.length > 0
          ? `
        <div class="section-header">
          <h2 class="section-title" style="color:var(--danger);">طلاب يحتاجون متابعة / راسبون (${failRows.length})</h2>
        </div>
        ${failRows
          .map(
            (r) => `
          <div class="item-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div style="font-weight:800; font-size:0.86rem;">${escapeHTML(r.student.name)} <small style="color:var(--text-muted);">(${escapeHTML(r.sectionName)})</small></div>
              <div class="item-meta">المجموع: <strong style="color:var(--danger);">${formatScore(r.calc.finalScore)} / ${r.calc.finalMax} (${r.calc.percent}%)</strong></div>
            </div>
            <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendStudentReportWhatsApp('${r.student.id}')">تنبيه ولي الأمر</button>
          </div>
        `
          )
          .join('')}
      `
          : ''
      }
    `
        : ''
    }
  `;
}

function openStudentProfileModal(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const calc = calcStudentTotals(s, cls);
  const dSt = getStudentDailyStats(s.id);
  const cols = cls?.columns || [];

  openModal(
    `بطاقة الطالب — ${s.name}`,
    `
    <div class="official-sheet" style="margin-bottom:12px;">
      <div class="sheet-header">
        <div>
          <div style="font-weight:800; color:var(--primary); font-size:0.95rem;">${escapeHTML(state.settings.teacherName)}</div>
          <div class="item-meta">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(cls?.name || '')} - ${escapeHTML(sec?.name || '')}</div>
        </div>
        <span class="badge ${calc.status === 'pass' ? 'badge-pass' : calc.status === 'fail' ? 'badge-fail' : 'badge-muted'}">${escapeHTML(calc.gradeLabel)}</span>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th>الخانة</th>
            <th>الدرجة</th>
            <th>العظمى</th>
          </tr>
        </thead>
        <tbody>
          ${cols
            .map(
              (col) => `
            <tr>
              <td class="name-col">${escapeHTML(col.name)}</td>
              <td><strong>${formatScore(s.scores?.[col.id])}</strong></td>
              <td>${col.maxScore}</td>
            </tr>
          `
            )
            .join('')}
          <tr style="background:#f0f4f9; font-weight:800;">
            <td class="name-col">${cls?.calcMode === 'average' ? 'المعدل النهائي' : 'المجموع النهائي'}</td>
            <td>${formatScore(calc.finalScore)}</td>
            <td>${calc.finalMax}${calc.percent !== null ? ` (${calc.percent}%)` : ''}</td>
          </tr>
        </tbody>
      </table>

      <div class="sheet-summary-grid" style="grid-template-columns:repeat(3, 1fr); margin-bottom:0;">
        <div class="sheet-summary-box">
          <div class="item-meta">الغيابات</div>
          <strong style="color:${dSt.absentDays > 0 ? 'var(--danger)' : 'var(--emerald-text)'};">${dSt.absentDays} يوم</strong>
        </div>
        <div class="sheet-summary-box">
          <div class="item-meta">التحضير اليومي</div>
          <strong>${dSt.prepAvgPct !== null ? `${dSt.prepAvgPct}%` : '—'}</strong>
        </div>
        <div class="sheet-summary-box">
          <div class="item-meta">السلوك</div>
          <strong>${escapeHTML(s.behaviorRating || 'ممتاز')} (${(s.behaviorPoints || 0) >= 0 ? `+${s.behaviorPoints || 0}` : s.behaviorPoints})</strong>
        </div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
      <button type="button" class="btn btn-primary" onclick="printStudentCard('${s.id}')">🖨 طباعة البطاقة</button>
      <button type="button" class="btn btn-whatsapp" onclick="sendStudentReportWhatsApp('${s.id}')">إرسال لولي الأمر</button>
    </div>
    <button type="button" class="btn btn-secondary btn-block" style="margin-top:8px;" onclick="openBehaviorLogModal('${s.id}')">± سجل السلوك والملاحظات</button>
  `
  );
}

function sendStudentReportWhatsApp(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const calc = calcStudentTotals(s, cls);
  const dSt = getStudentDailyStats(s.id);
  const scoreLines = (cls?.columns || [])
    .map((col) => `- ${col.name}: ${formatScore(s.scores?.[col.id])} / ${col.maxScore}`)
    .join('\n');
  const msg = `تقرير درجات وسلوك الطالب — ${state.settings.teacherName}\nالمدرسة: ${state.settings.schoolName}\nالطالب: ${s.name}\nالصف: ${cls?.name || ''} - ${sec?.name || ''} (${cls?.subject || state.settings.subject})\n\n📊 الدرجات:\n${scoreLines}\n- ${cls?.calcMode === 'average' ? 'المعدل النهائي' : 'المجموع النهائي'}: ${formatScore(calc.finalScore)} / ${calc.finalMax}${calc.percent !== null ? ` (${calc.percent}% - ${calc.gradeLabel})` : ''}\n\n📅 الحضور والسلوك:\n- أيام الحضور: ${dSt.presentDays} | الغياب: ${dSt.absentDays}\n- السلوك العام: ${s.behaviorRating || 'ممتاز'}\n\nمع تمنياتنا بالنجاح والتفوق!`;
  openWhatsApp(s.guardianPhone, msg);
}

/* ==========================================================================
   6. الطباعة الرسمية A4 وتصدير Excel والنسخ الاحتياطي
   ========================================================================== */
function triggerOfficialPrint(html) {
  const root = document.getElementById('print-root');
  if (!root) return;
  root.innerHTML = html;
  setTimeout(() => {
    window.print();
  }, 60);
}

function printGradebookSheet() {
  const cls = getSelectedClass();
  if (!cls) {
    showToast('لا يوجد صف للطباعة', 'error');
    return;
  }
  const cols = cls.columns || [];
  const stats = calcGroupPassStats(cls, gradesSectionFilter);
  const secLabel = gradesSectionFilter === 'all' ? 'جميع الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.82rem; font-weight:700; color:#475569;">${escapeHTML(state.settings.schoolName)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">سجل درجات ${escapeHTML(cls.name)} — ${escapeHTML(secLabel)}</div>
          <div style="font-size:0.78rem; color:#334155;">المادة: <strong>${escapeHTML(cls.subject || state.settings.subject)}</strong> • المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong> • السنة الدراسية: ${escapeHTML(state.settings.academicYear)}</div>
        </div>
        <div style="text-align:left; font-size:0.76rem; color:#475569;">
          <div>التاريخ: ${todayISO()}</div>
          <div>النجاح من: ${cls.passPercent ?? 50}%</div>
        </div>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:32px;">ت</th>
            <th>اسم الطالب</th>
            ${gradesSectionFilter === 'all' ? '<th>الشعبة</th>' : ''}
            ${cols.map((c) => `<th>${escapeHTML(c.name)}<br/><small>(${c.maxScore})</small></th>`).join('')}
            <th>${cls.calcMode === 'average' ? 'المعدل' : 'المجموع'}</th>
            <th>النتيجة</th>
            <th>الغياب</th>
            <th>السلوك</th>
          </tr>
        </thead>
        <tbody>
          ${stats.rows
            .map((row, idx) => {
              const s = row.student;
              const c = row.calc;
              const dSt = getStudentDailyStats(s.id);
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td class="name-col">${escapeHTML(s.name)}</td>
                  ${gradesSectionFilter === 'all' ? `<td>${escapeHTML(row.sectionName)}</td>` : ''}
                  ${cols.map((col) => `<td>${formatScore(s.scores?.[col.id])}</td>`).join('')}
                  <td><strong>${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</strong></td>
                  <td style="font-weight:800; color:${c.status === 'pass' ? '#14532d' : c.status === 'fail' ? '#b91c1c' : '#64748b'};">${c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '-'}</td>
                  <td>${dSt.absentDays}</td>
                  <td>${escapeHTML(s.behaviorRating || 'ممتاز')}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>

      <div class="sheet-summary-grid">
        <div class="sheet-summary-box"><div>عدد الطلاب</div><strong>${stats.total}</strong></div>
        <div class="sheet-summary-box"><div>الناجحون</div><strong style="color:#14532d;">${stats.pass} (${stats.passRate}%)</strong></div>
        <div class="sheet-summary-box"><div>الراسبون</div><strong style="color:#b91c1c;">${stats.fail} (${stats.failRate}%)</strong></div>
        <div class="sheet-summary-box"><div>متوسط الصف</div><strong>${formatScore(stats.avgScore)}</strong></div>
      </div>

      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(state.settings.teacherName)}</div></div>
        <div>إدارة المدرسة<div class="sig-line">الختم والتوقيع</div></div>
      </div>
    </div>
  `;
  triggerOfficialPrint(html);
}

function printStudentCard(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const calc = calcStudentTotals(s, cls);
  const dSt = getStudentDailyStats(s.id);
  const cols = cls?.columns || [];

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">بطاقة درجات وسلوك الطالب</div>
          <div style="font-size:0.84rem;">المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong> • المادة: <strong>${escapeHTML(cls?.subject || state.settings.subject)}</strong></div>
        </div>
        <div style="font-size:0.78rem; text-align:left;">التاريخ: ${todayISO()}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px; font-size:0.86rem;">
        <div>اسم الطالب: <strong>${escapeHTML(s.name)}</strong></div>
        <div>الصف والشعبة: <strong>${escapeHTML(cls?.name || '')} — ${escapeHTML(sec?.name || '')}</strong></div>
      </div>
      <table class="sheet-table">
        <thead><tr><th>الخانة / الامتحان</th><th>الدرجة</th><th>العظمى</th></tr></thead>
        <tbody>
          ${cols.map((c) => `<tr><td class="name-col">${escapeHTML(c.name)}</td><td><strong>${formatScore(s.scores?.[c.id])}</strong></td><td>${c.maxScore}</td></tr>`).join('')}
          <tr style="background:#eef3f9; font-weight:800;">
            <td class="name-col">${cls?.calcMode === 'average' ? 'المعدل النهائي' : 'المجموع النهائي'}</td>
            <td>${formatScore(calc.finalScore)} (${calc.percent !== null ? `${calc.percent}%` : '-'})</td>
            <td>${calc.finalMax} — ${escapeHTML(calc.gradeLabel)}</td>
          </tr>
        </tbody>
      </table>
      <div class="sheet-summary-grid" style="grid-template-columns:repeat(3, 1fr);">
        <div class="sheet-summary-box"><div>أيام الحضور / الغياب</div><strong>${dSt.presentDays} / ${dSt.absentDays}</strong></div>
        <div class="sheet-summary-box"><div>نسبة التحضير اليومي</div><strong>${dSt.prepAvgPct !== null ? `${dSt.prepAvgPct}%` : '-'}</strong></div>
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

function printDailyAttendanceSheet() {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) return;
  const students = getSectionStudents(cls.id, sec.id);
  const attLabels = { present: 'حاضر', absent: 'غائب', excused: 'مجاز', '': '-' };
  const prepLabels = { excellent: 'ممتاز', good: 'جيد', average: 'متوسط', none: 'لم يحضّر', '': '-' };
  const behLabels = { excellent: 'ممتاز', good: 'جيد', fair: 'مقبول', poor: 'متابعة', '': '-' };

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)}</div>
          <div style="font-size:1.1rem; font-weight:800; color:#1e3a5f;">كشف الغياب والتحضير اليومي والسلوك</div>
          <div style="font-size:0.8rem;">${escapeHTML(cls.name)} — ${escapeHTML(sec.name)} • ${escapeHTML(state.settings.teacherName)}</div>
        </div>
        <div style="font-size:0.82rem; font-weight:800;">التاريخ: ${selectedDailyDate}</div>
      </div>
      <table class="sheet-table">
        <thead>
          <tr><th>ت</th><th>اسم الطالب</th><th>الحضور</th><th>التحضير اليومي</th><th>السلوك</th><th>إجمالي الغياب</th></tr>
        </thead>
        <tbody>
          ${students
            .map((s, i) => {
              const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
              const dSt = getStudentDailyStats(s.id);
              return `<tr><td>${i + 1}</td><td class="name-col">${escapeHTML(s.name)}</td><td>${attLabels[rec.att || '']}</td><td>${prepLabels[rec.prep || '']}</td><td>${behLabels[rec.beh || '']}</td><td>${dSt.absentDays}</td></tr>`;
            })
            .join('')}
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

function printAllClassesSummarySheet() {
  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.84rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">تقرير نسب النجاح والرسوب لجميع الصفوف</div>
          <div style="font-size:0.8rem;">${escapeHTML(state.settings.teacherName)} • ${escapeHTML(state.settings.subject)}</div>
        </div>
        <div style="font-size:0.8rem;">التاريخ: ${todayISO()}</div>
      </div>
      <table class="sheet-table">
        <thead><tr><th>الصف الدراسي</th><th>الشعبة</th><th>العدد</th><th>ناجح</th><th>راسب</th><th>نسبة النجاح</th><th>نسبة الرسوب</th><th>المتوسط</th></tr></thead>
        <tbody>
          ${state.classes
            .map((cls) =>
              cls.sections
                .map((sec) => {
                  const st = calcGroupPassStats(cls, sec.id);
                  return `<tr><td class="name-col">${escapeHTML(cls.name)}</td><td>${escapeHTML(sec.name)}</td><td>${st.total}</td><td>${st.pass}</td><td>${st.fail}</td><td><strong>${st.passRate}%</strong></td><td>${st.failRate}%</td><td>${formatScore(st.avgScore)}</td></tr>`;
                })
                .join('')
            )
            .join('')}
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

function exportGradebookCSV() {
  const cls = getSelectedClass();
  if (!cls) return;
  const cols = cls.columns || [];
  const stats = calcGroupPassStats(cls, gradesSectionFilter);
  const headers = ['ت', 'اسم الطالب', 'الشعبة', ...cols.map((c) => `${c.name} (${c.maxScore})`), cls.calcMode === 'average' ? 'المعدل' : 'المجموع', 'النسبة %', 'النتيجة', 'إجمالي الغياب', 'السلوك'];
  const rows = stats.rows.map((r, i) => {
    const dSt = getStudentDailyStats(r.student.id);
    return [
      i + 1,
      r.student.name,
      r.sectionName,
      ...cols.map((c) => r.student.scores?.[c.id] ?? ''),
      r.calc.finalScore ?? '',
      r.calc.percent ?? '',
      r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '',
      dSt.absentDays,
      r.student.behaviorRating || 'ممتاز'
    ];
  });
  rows.push(['', 'ملخص الصف', '', ...cols.map(() => ''), `نجاح: ${stats.pass} (${stats.passRate}%)`, `رسوب: ${stats.fail} (${stats.failRate}%)`, `المتوسط: ${stats.avgScore}`, '', '']);

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `grades-${cls.name}-${todayISO()}.csv`;
  a.click();
  showToast('تم تصدير سجل الدرجات بصيغة Excel (CSV) ✓', 'success');
}

/* ==========================================================================
   7. الإعدادات والنسخ الاحتياطي (Settings Modal)
   ========================================================================== */
function openSettingsModal() {
  const s = state.settings;
  openModal(
    'إعدادات التطبيق والنسخ الاحتياطي',
    `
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
        <label class="form-label">مفتاح Gemini AI لقراءة خط اليد من الصور (اختياري)</label>
        <input type="password" name="geminiApiKey" class="input" style="direction:ltr;" placeholder="AIza... (اختياري — القراءة المجانية تعمل بدونه)" value="${escapeHTML(s.geminiApiKey || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">حفظ الإعدادات</button>
    </form>

    <hr style="border:none; border-top:1px solid var(--border); margin:14px 0;" />
    <div style="display:flex; flex-direction:column; gap:8px;">
      <button type="button" class="btn btn-secondary btn-block" onclick="exportBackupJson()">تصدير نسخة احتياطية كاملة (JSON)</button>
      <label class="btn btn-secondary btn-block" style="cursor:pointer;">
        استيراد نسخة احتياطية
        <input type="file" accept=".json" hidden onchange="importBackupJson(event)" />
      </label>
      <button type="button" class="btn btn-gold btn-block" onclick="forceRefreshApp()">تحديث التطبيق (جلب آخر نسخة)</button>
      <button type="button" class="btn btn-danger btn-block" onclick="clearAllClassroomData()">تصفير جميع البيانات (البدء من الصفر)</button>
    </div>
  `
  );
}

function saveSettingsForm(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const appName = String(fd.get('appName') || 'الأستاذ عامر عبدالله').trim();
  state.settings.appName = appName;
  state.settings.teacherName = appName;
  state.settings.subject = String(fd.get('subject') || 'اللغة العربية').trim();
  state.settings.schoolName = String(fd.get('schoolName') || '').trim();
  state.settings.academicYear = String(fd.get('academicYear') || '2026 - 2027').trim();
  state.settings.absenceAlertLimit = Math.max(1, Number(fd.get('absenceAlertLimit')) || 5);
  state.settings.geminiApiKey = String(fd.get('geminiApiKey') || '').trim();
  saveState();
  closeModal();
  showToast('تم حفظ الإعدادات بنجاح ✓', 'success');
  renderCurrentView();
}

function exportBackupJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `amer-classroom-backup-${todayISO()}.json`;
  a.click();
  showToast('تم تنزيل النسخة الاحتياطية ✓', 'success');
}

function importBackupJson(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const def = getDefaultState();
      state = {
        ...def,
        ...parsed,
        settings: { ...def.settings, ...(parsed.settings || {}) },
        classes: Array.isArray(parsed.classes) ? parsed.classes : [],
        students: Array.isArray(parsed.students) ? parsed.students : [],
        dailyRecords: parsed.dailyRecords || {}
      };
      saveState();
      ensureValidSelection();
      closeModal();
      showToast('تم استيراد النسخة الاحتياطية بنجاح ✓', 'success');
      renderCurrentView();
    } catch {
      showToast('ملف النسخة الاحتياطية غير صالح', 'error');
    }
  };
  reader.readAsText(file);
}

function clearAllClassroomData() {
  if (!confirm('هل تريد مسح جميع الصفوف والطلاب والدرجات والغيابات والبدء من الصفر؟')) return;
  state = {
    settings: { ...state.settings },
    classes: [],
    students: [],
    dailyRecords: {}
  };
  saveState();
  ensureValidSelection();
  closeModal();
  showToast('تم تصفير البيانات — يمكنك الآن إضافة صفوفك وشعبك', 'success');
  renderCurrentView();
}

function forceRefreshApp() {
  if ('caches' in window) {
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).finally(() => window.location.reload());
  } else {
    window.location.reload();
  }
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.getElementById('btn-photo-import')?.addEventListener('click', () => {
    openPhotoImportModal(currentView === 'grades' ? 'grades' : 'names');
  });
  document.getElementById('btn-quick-print')?.addEventListener('click', () => printGradebookSheet());
  document.getElementById('btn-settings')?.addEventListener('click', () => openSettingsModal());

  document.getElementById('modal-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then((reg) => reg.update().catch(() => {})).catch(() => {});
  }

  ensureValidSelection();
  renderCurrentView();
});
