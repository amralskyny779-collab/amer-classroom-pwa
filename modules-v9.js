/* ==========================================================================
   تطبيق الأستاذ عامر عبدالله — وحدة v9 المتكاملة
   1. تقريب الدرجات الكسرية (للأكبر / للأصغر / لأقرب صحيح) + قرار المساعدة (45-49 -> 50)
   2. أخذ الغياب السريع لكل صف وشعبة لوحده + إرسال التقرير للواتساب وكارت PNG
   3. تقارير النهاية الشاملة (نهاية الفصل / نصف السنة / نهاية العام الدراسي)
   4. استوديو كتابة وتصميم الأسئلة الامتحانية (الخطوط، الألوان، الصور، الشعر، الطباعة A4 ونسختان وWord وPNG)
   ========================================================================== */

/* --------------------------------------------------------------------------
   أدوات مساعدة مشتركة في v9
   -------------------------------------------------------------------------- */
const V9_ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function v9GetArabicDayName(isoDate) {
  try {
    const parts = String(isoDate || todayISO()).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return V9_ARABIC_DAYS[d.getDay()] || '';
  } catch {
    return '';
  }
}

function v9HexToSoftRgba(hex, alpha = 0.1) {
  const clean = String(hex || '#1e3a5f').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(30, 58, 95, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function v9CopyText(text, okMsg = 'تم النسخ بنجاح ✓') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast(okMsg, 'success'),
      () => v9FallbackCopy(text, okMsg)
    );
  } else {
    v9FallbackCopy(text, okMsg);
  }
}

function v9FallbackCopy(text, okMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(okMsg, 'success');
  } catch {
    showToast('تعذر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً', 'error');
  }
  ta.remove();
}

function v9DownloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function v9SharePngDataUrl(dataUrl, filename, title, fallbackText = '') {
  try {
    if (dataUrl && navigator.share) {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, text: title, files: [file] });
        showToast('تم فتح قائمة المشاركة ✓', 'success');
        return;
      }
      if (fallbackText) {
        await navigator.share({ title, text: fallbackText });
        showToast('تمت المشاركة بنجاح ✓', 'success');
        return;
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  if (dataUrl) {
    v9DownloadDataUrl(dataUrl, filename);
    showToast('تم حفظ الصورة عالية الدقة (PNG) ✓', 'success');
  }
}

function v9ResizeImageFile(file, maxWidth = 880, quality = 0.82, asPng = false) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        try {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          const ctx = canvas.getContext('2d');
          if (!asPng) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(asPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
        } catch {
          reject(new Error('تعذر معالجة الصورة'));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function v9LoadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function v9WrapCanvasLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n');
  const out = [];
  paragraphs.forEach((para) => {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      return;
    }
    const words = trimmed.split(/\s+/);
    let line = '';
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) out.push(line);
  });
  return out;
}

/* ==========================================================================
   1. محرك تقريب الدرجات الكسرية + قرار المساعدة (45-49 -> 50)
   ========================================================================== */
const V9_ROUNDING_OPTIONS = [
  {
    key: 'none',
    icon: '➖',
    title: 'بدون تقريب (إبقاء الكسور)',
    ex: '78.1 ← 78.1  •  78.5 ← 78.5  •  78.9 ← 78.9'
  },
  {
    key: 'ceil',
    icon: '⬆️',
    title: 'تقريب إلى الأكبر (لصالح الطالب)',
    ex: '78.1 ← 79  •  78.5 ← 79  •  78.9 ← 79'
  },
  {
    key: 'floor',
    icon: '⬇️',
    title: 'تقريب إلى الأصغر (حذف الكسر)',
    ex: '78.1 ← 78  •  78.5 ← 78  •  78.9 ← 78'
  },
  {
    key: 'nearest',
    icon: '≈',
    title: 'تقريب لأقرب عدد صحيح',
    ex: '78.1 ← 78  •  78.5 ← 79  •  78.9 ← 79'
  }
];

function v9CountFractionalCells(cls, stage = 'all') {
  if (!cls) return 0;
  const cols = stage && stage !== 'all' ? getColsForStage(cls, stage) : (cls.columns || []);
  const students = getSectionStudents(cls.id, 'all');
  let count = 0;
  students.forEach((s) => {
    cols.forEach((col) => {
      const val = s.scores?.[col.id];
      if (val !== undefined && val !== null && val !== '' && !Number.isNaN(Number(val))) {
        if (!Number.isInteger(Number(val))) count++;
      }
    });
  });
  return count;
}

function v9FindNearPassCandidates(cls, stage = 'term1') {
  if (!cls) return [];
  const passPct = Number(cls.passPercent ?? 50);
  const lowBound = Math.max(0, passPct - 5);
  const stageFilter = stage === 'all' || stage === 'final' ? 'overall' : stage;
  const students = getSectionStudents(cls.id, 'all');
  const list = [];
  students.forEach((s) => {
    const calc = calcStudentTotals(s, cls, stageFilter);
    if (calc.percent !== null && calc.percent >= lowBound && calc.percent < passPct) {
      const secName = cls.sections.find((x) => x.id === s.sectionId)?.name || '';
      list.push({ student: s, sectionName: secName, calc, needed: Math.ceil(passPct - calc.percent) });
    }
  });
  return list;
}

function openGradeRoundingModal(classId = null, stage = null) {
  const cls = (classId ? state.classes.find((c) => c.id === classId) : null) || getSelectedClass() || state.classes[0] || null;
  const activeStage = stage || gradesStageTab || 'term1';
  const curMode = state.settings?.roundingMode || 'none';
  const fracCount = cls ? v9CountFractionalCells(cls, activeStage) : 0;
  const nearPassStage = activeStage === 'all' ? 'term1' : activeStage;
  const nearPassList = cls ? v9FindNearPassCandidates(cls, nearPassStage) : [];
  const stageName = STAGE_LABELS[activeStage] || 'السجل';
  const nearStageName = STAGE_LABELS[nearPassStage] || 'الفصل الأول';

  openModal(
    '🔢 تقريب الدرجات الكسرية وقرار المساعدة',
    `
    <div class="info-banner" style="margin-bottom:10px;">
      اختر طريقة التقريب التلقائي للدرجات والمعدلات (معدل الشهرين، المجموع، السعي السنوي، والدرجة النهائية). يتحدّث الجدول والطباعة فوراً بمجرد الاختيار.
    </div>

    <div class="v9-round-grid">
      ${V9_ROUNDING_OPTIONS.map(
        (opt) => `
        <button type="button" class="v9-round-card ${curMode === opt.key ? 'active' : ''}" onclick="setGradeRoundingMode('${opt.key}', '${cls ? cls.id : ''}', '${activeStage}')">
          <div class="v9-round-title">${opt.icon} ${opt.title}</div>
          <div class="v9-round-ex">${opt.ex}</div>
        </button>
      `
      ).join('')}
    </div>

    ${
      cls
        ? `
      <div class="ocr-quick-col-box" style="margin-bottom:10px;">
        <strong style="display:block; font-size:0.82rem; color:var(--primary); margin-bottom:5px;">
          ⚡ تقريب الكسور داخل خلايا الجدول المحفوظة (${escapeHTML(cls.name)} — ${escapeHTML(stageName)})
        </strong>
        <div class="item-meta" style="margin-bottom:8px;">
          ${
            fracCount > 0
              ? `يوجد حالياً <strong>${fracCount}</strong> درجة تحتوي على كسر عشري في هذا النطاق.`
              : 'لا توجد حالياً خلايا فردية تحتوي على كسور عشريّة (معدلات الشهرين والنهائي تُقرّب تلقائياً حسب اختيارك أعلاه).'
          }
        </div>
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">
          <button type="button" class="btn btn-xs btn-primary" onclick="batchRoundStoredScores('${cls.id}', '${activeStage}', 'ceil')">⬆️ للأكبر</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="batchRoundStoredScores('${cls.id}', '${activeStage}', 'floor')">⬇️ للأصغر</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="batchRoundStoredScores('${cls.id}', '${activeStage}', 'nearest')">≈ لأقرب صحيح</button>
        </div>
      </div>

      <div class="ocr-quick-col-box" style="margin-bottom:0; border-color:var(--gold-border); background:var(--gold-soft);">
        <strong style="display:block; font-size:0.82rem; color:#92400e; margin-bottom:5px;">
          ✨ مساعد قرار الدرجات الحرجة (45–49 ← 50) — ${escapeHTML(cls.name)} (${escapeHTML(nearStageName)})
        </strong>
        ${
          nearPassList.length === 0
            ? '<div class="item-meta">لا يوجد طلاب في المنطقة الحرجة (45–49) ضمن هذه المرحلة حالياً.</div>'
            : `
              <div class="item-meta" style="margin-bottom:7px;">
                يوجد <strong>${nearPassList.length}</strong> طالب ضمن الدرجات الحرجة يحتاجون بين 1 و 5 درجات للنجاح:
              </div>
              <div style="max-height:140px; overflow-y:auto; margin-bottom:8px;">
                ${nearPassList
                  .map(
                    (r) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.78rem; padding:4px 6px; background:var(--surface); border-radius:8px; margin-bottom:4px; border:1px solid var(--border);">
                    <span><strong>${escapeHTML(r.student.name)}</strong> <span class="item-meta">(${escapeHTML(r.sectionName)})</span></span>
                    <span style="font-weight:800; color:#b45309;">${formatScore(r.calc.finalScore)} ← +${r.needed}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
              <button type="button" class="btn btn-gold btn-block btn-sm" onclick="applyDecisionMarksHelper('${cls.id}', '${nearPassStage}')">
                ✨ تطبيق قرار المساعدة ورفعهم إلى النجاح (${Number(cls.passPercent ?? 50)})
              </button>
            `
        }
      </div>
    `
        : ''
    }
    `
  );
}

function setGradeRoundingMode(mode, classId = '', stage = 'term1') {
  const valid = ['none', 'ceil', 'floor', 'nearest'];
  if (!valid.includes(mode)) return;
  state.settings.roundingMode = mode;
  saveState();
  renderCurrentView();
  const lbl = V9_ROUNDING_OPTIONS.find((o) => o.key === mode)?.title || mode;
  showToast(`تم التبديل إلى: ${lbl} ✓`, 'success');
  openGradeRoundingModal(classId || null, stage || null);
}

function batchRoundStoredScores(classId, stage = 'all', mode = 'ceil') {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const cols = stage && stage !== 'all' ? getColsForStage(cls, stage) : (cls.columns || []);
  const students = getSectionStudents(cls.id, 'all');

  let updated = 0;
  let skippedLocked = 0;

  cols.forEach((col) => {
    const colStage = getColumnStage(col);
    if (typeof isStageLocked === 'function' && isStageLocked(cls.id, colStage)) {
      skippedLocked++;
      return;
    }
    const maxVal = Math.max(1, Number(col.maxScore) || 100);
    students.forEach((s) => {
      const raw = s.scores?.[col.id];
      if (raw === undefined || raw === null || raw === '' || Number.isNaN(Number(raw))) return;
      const num = Number(raw);
      if (Number.isInteger(num)) return;
      const rounded = Math.min(maxVal, Math.max(0, applyGradeRounding(num, mode)));
      if (rounded !== num) {
        s.scores[col.id] = rounded;
        updated++;
      }
    });
  });

  if (updated > 0) {
    saveState();
    renderCurrentView();
    showToast(`تم تقريب ${updated} درجة كسرية داخل الجدول بنجاح ✓`, 'success');
  } else if (skippedLocked > 0) {
    showToast('بعض المراحل مقفولة — افتح القفل من الإعدادات أولاً', 'error');
  } else {
    showToast('لا توجد درجات كسرية داخل الخلايا لتقريبها', 'default');
  }
  openGradeRoundingModal(classId, stage);
}

function applyDecisionMarksHelper(classId, stage = 'term1') {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  if (typeof isStageLocked === 'function' && isStageLocked(cls.id, stage)) {
    showToast(`درجات ${STAGE_LABELS[stage] || ''} مقفولة حالياً — افتح القفل أولاً`, 'error');
    return;
  }
  const passPct = Number(cls.passPercent ?? 50);
  const candidates = v9FindNearPassCandidates(cls, stage);
  if (!candidates.length) {
    showToast('لا يوجد طلاب في الدرجات الحرجة', 'default');
    return;
  }

  const stageCols = getColsForStage(cls, stage).filter((c) => c.includeInTotal !== false);
  const usableCols = stageCols.length ? stageCols : (cls.columns || []).filter((c) => c.includeInTotal !== false);
  if (!usableCols.length) {
    showToast('لا توجد أعمدة درجات متاحة للتعديل', 'error');
    return;
  }

  // Prefer non-monthly columns (daily/behavior/direct exam) first so 1 mark = +1 total, then monthly columns
  const orderedCols = [
    ...usableCols.filter((c) => !isMonthlyExamColumn(c)),
    ...usableCols.filter((c) => isMonthlyExamColumn(c))
  ];
  const stageFilter = stage === 'all' || stage === 'final' ? 'overall' : stage;

  let lifted = 0;
  candidates.forEach(({ student }) => {
    if (!student.scores) student.scores = {};
    let guard = 0;
    while (guard < 25) {
      guard++;
      const curCalc = calcStudentTotals(student, cls, stageFilter);
      if (curCalc.percent === null || curCalc.percent >= passPct) break;
      let added = false;
      for (const col of orderedCols) {
        const colStage = getColumnStage(col);
        if (typeof isStageLocked === 'function' && isStageLocked(cls.id, colStage)) continue;
        const maxVal = Math.max(1, Number(col.maxScore) || 100);
        const curVal = Number(student.scores[col.id]);
        if (Number.isNaN(curVal)) continue;
        if (curVal < maxVal) {
          student.scores[col.id] = Math.min(maxVal, +(curVal + 1).toFixed(1));
          added = true;
          break;
        }
      }
      if (!added) break;
    }
    const afterCalc = calcStudentTotals(student, cls, stageFilter);
    if (afterCalc.percent !== null && afterCalc.percent >= passPct) lifted++;
  });

  if (lifted > 0) {
    saveState();
    renderCurrentView();
    showToast(`تم رفع ${lifted} طالب من الدرجات الحرجة إلى النجاح بنجاح ✨`, 'success');
  } else {
    showToast('تعذر تطبيق المساعدة — تحقق من وجود درجات مُدخلة وغير مقفولة', 'error');
  }
  openGradeRoundingModal(classId, stage);
}

/* ==========================================================================
   2. أخذ الغياب السريع لكل صف لوحده + إرسال التقرير للواتساب وكارت PNG
   ========================================================================== */
let v9DailyMode = 'quick'; // 'quick' | 'detailed'
let v9QuickAttFilter = 'all'; // 'all' | 'absent' | 'excused' | 'present' | 'unmarked'

function v9IsSectionRollCallComplete(dateStr, classId, sectionId) {
  const students = getSectionStudents(classId, sectionId);
  if (!students.length) return false;
  const key = getDailyRecordKey(dateStr, classId, sectionId);
  const map = state.dailyRecords?.[key];
  if (!map) return false;
  return students.every((s) => Boolean(map[s.id]?.att));
}

function v9GetSectionAttendanceSummary(dateStr, classId, sectionId) {
  const students = getSectionStudents(classId, sectionId);
  const present = [];
  const absent = [];
  const excused = [];
  const unmarked = [];
  students.forEach((s) => {
    const rec = getDailyRec(dateStr, classId, sectionId, s.id);
    if (rec.att === 'present') present.push(s);
    else if (rec.att === 'absent') absent.push(s);
    else if (rec.att === 'excused') excused.push(s);
    else unmarked.push(s);
  });
  const total = students.length;
  const rate = total > 0 ? Math.round((present.length / total) * 100) : 100;
  return { total, present, absent, excused, unmarked, rate };
}

function v9RenderDailyModeSwitchHtml() {
  return `
    ${renderModuleHeaderHtml('الحضور والغياب السريع', 'أخذ غياب كل صف وشعبة لوحده وإرسال التقرير للواتساب')}
    <div class="v9-mode-switch">
      <button type="button" class="v9-mode-btn ${v9DailyMode === 'quick' ? 'active' : ''}" onclick="setV9DailyMode('quick')">
        ⚡ الغياب السريع (صف لوحده)
      </button>
      <button type="button" class="v9-mode-btn ${v9DailyMode === 'detailed' ? 'active' : ''}" onclick="setV9DailyMode('detailed')">
        📋 التحضير والسلوك التفصيلي
      </button>
    </div>
  `;
}

function setV9DailyMode(mode) {
  v9DailyMode = mode === 'detailed' ? 'detailed' : 'quick';
  renderDailyViewV9();
}

function v9SelectQuickSection(classId, sectionId) {
  selectedClassId = classId;
  selectedSectionId = sectionId;
  v9QuickAttFilter = 'all';
  renderDailyViewV9();
}

function renderDailyViewV9() {
  const el = document.getElementById('view-daily');
  if (!el) return;

  if (v9DailyMode === 'detailed') {
    renderDailyView();
    el.insertAdjacentHTML('afterbegin', v9RenderDailyModeSwitchHtml());
    return;
  }

  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (!cls || !sec) {
    el.innerHTML = `
      ${v9RenderDailyModeSwitchHtml()}
      <div class="empty-state">أضف صفاً وشعبة أولاً من قسم <strong>الصفوف والشعب</strong>.</div>
    `;
    return;
  }

  // Build flat 1-tap pills for every class/section
  const allPills = [];
  state.classes.forEach((c) => {
    (c.sections || []).forEach((sc) => {
      const done = v9IsSectionRollCallComplete(selectedDailyDate, c.id, sc.id);
      const isActive = c.id === cls.id && sc.id === sec.id;
      allPills.push({
        classId: c.id,
        sectionId: sc.id,
        label: `${c.name} — ${sc.name}`,
        done,
        isActive
      });
    });
  });

  const students = getSectionStudents(cls.id, sec.id);
  const sum = v9GetSectionAttendanceSummary(selectedDailyDate, cls.id, sec.id);
  const dayName = v9GetArabicDayName(selectedDailyDate);
  const alertLimit = Number(state.settings?.absenceAlertLimit || 5);

  const filteredStudents = students.filter((s) => {
    const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
    if (v9QuickAttFilter === 'absent') return rec.att === 'absent';
    if (v9QuickAttFilter === 'excused') return rec.att === 'excused';
    if (v9QuickAttFilter === 'present') return rec.att === 'present';
    if (v9QuickAttFilter === 'unmarked') return !rec.att;
    return true;
  });

  el.innerHTML = `
    ${v9RenderDailyModeSwitchHtml()}

    <!-- 1-tap per-class/section pills -->
    <div class="v9-sec-pills-scroll" role="tablist" aria-label="اختيار الصف والشعبة">
      ${allPills
        .map(
          (p) => `
        <button type="button" class="v9-sec-pill ${p.isActive ? 'active' : ''} ${p.done ? 'done-dot' : ''}" onclick="v9SelectQuickSection('${p.classId}', '${p.sectionId}')">
          ${escapeHTML(p.label)}
        </button>
      `
        )
        .join('')}
    </div>

    <!-- Date & Quick Actions Card -->
    <div class="selector-bar" style="margin-bottom:10px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
          <input type="date" class="input" style="max-width:155px; height:35px;" value="${selectedDailyDate}" onchange="selectedDailyDate=this.value; renderDailyViewV9()" />
          <span class="v8-year-pill">${dayName ? `يوم ${dayName}` : selectedDailyDate}</span>
        </div>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openAttendanceWhatsAppReportModal('${cls.id}', '${sec.id}', '${selectedDailyDate}')">
          📤 عرض التقرير
        </button>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn btn-xs btn-emerald" onclick="quickMarkAllPresent('${cls.id}', '${sec.id}')">✓ اعتبار الكل حاضراً</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="sortStudentsAlphabetically('${cls.id}', '${sec.id}')">🔤 ترتيب أبجدي</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="quickResetTodaySection('${cls.id}', '${sec.id}')">🔄 مسح غياب اليوم</button>
      </div>
    </div>

    <!-- Filter Chips -->
    <div class="v8-filter-chips" id="v9-qatt-chips">
      <button type="button" class="v8-chip ${v9QuickAttFilter === 'all' ? 'active' : ''}" onclick="v9QuickAttFilter='all'; renderDailyViewV9()">الكل (${sum.total})</button>
      <button type="button" class="v8-chip ${v9QuickAttFilter === 'absent' ? 'active' : ''}" onclick="v9QuickAttFilter='absent'; renderDailyViewV9()">غائب (${sum.absent.length})</button>
      <button type="button" class="v8-chip ${v9QuickAttFilter === 'excused' ? 'active' : ''}" onclick="v9QuickAttFilter='excused'; renderDailyViewV9()">مجاز (${sum.excused.length})</button>
      <button type="button" class="v8-chip ${v9QuickAttFilter === 'present' ? 'active' : ''}" onclick="v9QuickAttFilter='present'; renderDailyViewV9()">حاضر (${sum.present.length})</button>
      <button type="button" class="v8-chip ${v9QuickAttFilter === 'unmarked' ? 'active' : ''}" onclick="v9QuickAttFilter='unmarked'; renderDailyViewV9()">غير محدد (${sum.unmarked.length})</button>
    </div>

    <!-- Fast 1-Tap Roll Call List -->
    ${
      students.length === 0
        ? `<div class="empty-state">لا يوجد طلاب في ${escapeHTML(cls.name)} (${escapeHTML(sec.name)}). أضف طلاباً أولاً من قسم الطلاب.</div>`
        : filteredStudents.length === 0
          ? `<div class="empty-state">لا يوجد طلاب ضمن هذا التصنيف حالياً.</div>`
          : filteredStudents
              .map((s) => {
                const idx = students.indexOf(s) + 1;
                const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
                const stats = getStudentDailyStats(s.id);
                const rowStCls = rec.att ? `st-${rec.att}` : '';
                const highAbs = stats.absentDays >= alertLimit;
                return `
                  <div id="qatt-row-${s.id}" class="v9-quick-row ${rowStCls}">
                    <div class="v9-quick-name">
                      <div class="v9-quick-name-main">${idx}. ${escapeHTML(s.name)}</div>
                      <div class="v9-quick-name-sub" style="${highAbs ? 'color:#dc2626; font-weight:800;' : ''}">
                        ${
                          stats.absentDays > 0
                            ? `${highAbs ? '⚠️ ' : ''}إجمالي الغياب: ${stats.absentDays} يوم`
                            : 'منتظم بالحضور'
                        }
                      </div>
                    </div>
                    <div class="v9-att-tri">
                      <button type="button" class="v9-att-pill ${rec.att === 'present' ? 'on-present' : ''}" data-att="present" onclick="quickSetAttendance('${cls.id}', '${sec.id}', '${s.id}', 'present')">حاضر</button>
                      <button type="button" class="v9-att-pill ${rec.att === 'absent' ? 'on-absent' : ''}" data-att="absent" onclick="quickSetAttendance('${cls.id}', '${sec.id}', '${s.id}', 'absent')">غائب</button>
                      <button type="button" class="v9-att-pill ${rec.att === 'excused' ? 'on-excused' : ''}" data-att="excused" onclick="quickSetAttendance('${cls.id}', '${sec.id}', '${s.id}', 'excused')">مجاز</button>
                    </div>
                  </div>
                `;
              })
              .join('')
    }

    <!-- Prominent Sticky Finish & Send WhatsApp Bar -->
    ${
      students.length > 0
        ? `
      <div class="v9-finish-att-bar" id="v9-finish-att-bar">
        <div class="v9-finish-att-stats" id="v9-finish-att-stats">
          <span>${escapeHTML(cls.name)} • ${escapeHTML(sec.name)}</span>
          <span>
            <span style="color:#15803d;">حاضر: ${sum.present.length}</span> •
            <span style="color:#dc2626;">غائب: ${sum.absent.length}</span> •
            <span style="color:#d97706;">مجاز: ${sum.excused.length}</span>
            ${sum.unmarked.length > 0 ? `• <span style="color:var(--text-muted);">متبقي: ${sum.unmarked.length}</span>` : ''}
          </span>
        </div>
        <button type="button" class="btn btn-emerald btn-block" onclick="finishQuickAttendanceAndReport('${cls.id}', '${sec.id}')">
          ✅ إنهاء أخذ الغياب وإرسال التقرير للواتساب
        </button>
      </div>
    `
        : ''
    }
  `;
}

function quickSetAttendance(classId, sectionId, studentId, status) {
  const key = getDailyRecordKey(selectedDailyDate, classId, sectionId);
  if (!state.dailyRecords) state.dailyRecords = {};
  if (!state.dailyRecords[key]) state.dailyRecords[key] = {};
  const cur = state.dailyRecords[key][studentId] || { att: '', prep: '', beh: '', note: '' };
  cur.att = status;
  state.dailyRecords[key][studentId] = cur;
  saveState();

  // In-place zero-jank DOM update when viewing all
  if (v9QuickAttFilter !== 'all') {
    renderDailyViewV9();
    return;
  }

  const row = document.getElementById(`qatt-row-${studentId}`);
  if (row) {
    row.classList.remove('st-present', 'st-absent', 'st-excused');
    row.classList.add(`st-${status}`);
    row.querySelectorAll('.v9-att-pill').forEach((btn) => {
      const a = btn.dataset.att;
      btn.classList.remove('on-present', 'on-absent', 'on-excused');
      if (a === status) btn.classList.add(`on-${status}`);
    });
  }

  // Update summary counters & filter chip labels cleanly in place
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  const sum = v9GetSectionAttendanceSummary(selectedDailyDate, classId, sectionId);
  const statsEl = document.getElementById('v9-finish-att-stats');
  if (statsEl && cls && sec) {
    statsEl.innerHTML = `
      <span>${escapeHTML(cls.name)} • ${escapeHTML(sec.name)}</span>
      <span>
        <span style="color:#15803d;">حاضر: ${sum.present.length}</span> •
        <span style="color:#dc2626;">غائب: ${sum.absent.length}</span> •
        <span style="color:#d97706;">مجاز: ${sum.excused.length}</span>
        ${sum.unmarked.length > 0 ? `• <span style="color:var(--text-muted);">متبقي: ${sum.unmarked.length}</span>` : ''}
      </span>
    `;
  }
  const chipsEl = document.getElementById('v9-qatt-chips');
  if (chipsEl) {
    const btns = chipsEl.querySelectorAll('.v8-chip');
    if (btns[0]) btns[0].textContent = `الكل (${sum.total})`;
    if (btns[1]) btns[1].textContent = `غائب (${sum.absent.length})`;
    if (btns[2]) btns[2].textContent = `مجاز (${sum.excused.length})`;
    if (btns[3]) btns[3].textContent = `حاضر (${sum.present.length})`;
    if (btns[4]) btns[4].textContent = `غير محدد (${sum.unmarked.length})`;
  }
}

function quickMarkAllPresent(classId, sectionId) {
  const students = getSectionStudents(classId, sectionId);
  if (!students.length) return;
  const key = getDailyRecordKey(selectedDailyDate, classId, sectionId);
  if (!state.dailyRecords) state.dailyRecords = {};
  if (!state.dailyRecords[key]) state.dailyRecords[key] = {};
  students.forEach((s) => {
    const cur = state.dailyRecords[key][s.id] || { att: '', prep: '', beh: '', note: '' };
    cur.att = 'present';
    state.dailyRecords[key][s.id] = cur;
  });
  saveState();
  showToast('تم اعتبار جميع طلاب الشعبة حاضرين ✓', 'success');
  renderDailyViewV9();
}

function quickResetTodaySection(classId, sectionId) {
  const key = getDailyRecordKey(selectedDailyDate, classId, sectionId);
  if (state.dailyRecords && state.dailyRecords[key]) {
    delete state.dailyRecords[key];
    saveState();
    showToast('تم مسح سجل غياب اليوم لهذه الشعبة', 'default');
    renderDailyViewV9();
  }
}

function finishQuickAttendanceAndReport(classId, sectionId) {
  const students = getSectionStudents(classId, sectionId);
  if (!students.length) {
    showToast('لا يوجد طلاب في هذه الشعبة', 'error');
    return;
  }
  const key = getDailyRecordKey(selectedDailyDate, classId, sectionId);
  if (!state.dailyRecords) state.dailyRecords = {};
  if (!state.dailyRecords[key]) state.dailyRecords[key] = {};

  let autoMarked = 0;
  students.forEach((s) => {
    const cur = state.dailyRecords[key][s.id] || { att: '', prep: '', beh: '', note: '' };
    if (!cur.att) {
      cur.att = 'present';
      state.dailyRecords[key][s.id] = cur;
      autoMarked++;
    }
  });
  saveState();
  renderDailyViewV9();

  if (autoMarked > 0) {
    showToast(`تم تسجيل الباقين (${autoMarked}) كحضور وتجهيز تقرير الغياب ✓`, 'success');
  } else {
    showToast('اكتمل أخذ الغياب — التقرير جاهز للإرسال ✓', 'success');
  }
  openAttendanceWhatsAppReportModal(classId, sectionId, selectedDailyDate);
}

function buildAttendanceWhatsAppText(classId, sectionId, dateStr) {
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  if (!cls || !sec) return '';
  const sum = v9GetSectionAttendanceSummary(dateStr, classId, sectionId);
  const dayName = v9GetArabicDayName(dateStr);
  const s = state.settings || {};

  const lines = [
    `📋 *تقرير الغياب اليومي*`,
    `🏫 *${s.schoolName || 'المدرسة'}*`,
    `📚 الصف: *${cls.name} — ${sec.name}*`,
    `📖 المادة: ${cls.subject || s.subject || 'اللغة العربية'}`,
    `📅 اليوم والتاريخ: ${dayName ? `${dayName} ` : ''}${dateStr}`,
    `👨‍🏫 المدرس: ${s.teacherName || s.appName || 'الأستاذ عامر عبدالله'}`,
    `────────────────`,
    `👥 العدد الكلي: *${sum.total}*`,
    `✅ الحضور: *${sum.present.length}* (${sum.rate}%)`,
    `❌ الغياب: *${sum.absent.length}*`,
    `🟡 المجازون: *${sum.excused.length}*`
  ];

  if (sum.absent.length > 0) {
    lines.push(`────────────────`, `❌ *قائمة الطلاب الغائبين (${sum.absent.length}):*`);
    sum.absent.forEach((stu, i) => {
      const stStats = getStudentDailyStats(stu.id);
      const extra = stStats.absentDays > 1 ? ` (إجمالي غيابه: ${stStats.absentDays})` : '';
      lines.push(`${i + 1}. ${stu.name}${extra}`);
    });
  } else {
    lines.push(`────────────────`, `🌟 *لا يوجد غياب اليوم — حضور كامل بحمد الله!*`);
  }

  if (sum.excused.length > 0) {
    lines.push(`────────────────`, `🟡 *قائمة المجازين (${sum.excused.length}):*`);
    sum.excused.forEach((stu, i) => {
      lines.push(`${i + 1}. ${stu.name}`);
    });
  }

  return lines.join('\n');
}

function renderAttendanceReportCanvasDataUrl(classId, sectionId, dateStr) {
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  if (!cls || !sec) return null;
  const sum = v9GetSectionAttendanceSummary(dateStr, classId, sectionId);
  const dayName = v9GetArabicDayName(dateStr);
  const s = state.settings || {};

  const W = 960;
  const listCount = Math.max(1, sum.absent.length) + (sum.excused.length > 0 ? sum.excused.length + 1 : 0);
  const H = 370 + listCount * 42 + 80;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);

  // Header gradient
  const grad = g.createLinearGradient(0, 0, W, 150);
  grad.addColorStop(0, '#163052');
  grad.addColorStop(1, '#24537c');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 150);

  g.direction = 'rtl';
  g.textAlign = 'right';
  g.fillStyle = '#fde68a';
  g.font = 'bold 20px Cairo, sans-serif';
  g.fillText(`${s.schoolName || 'المدرسة'}  •  ${s.academicYear || ''}`, W - 32, 42);

  g.fillStyle = '#ffffff';
  g.font = 'bold 31px Cairo, sans-serif';
  g.fillText(`تقرير الغياب اليومي — ${cls.name} (${sec.name})`, W - 32, 90);

  g.fillStyle = '#dbeafe';
  g.font = '600 18px Cairo, sans-serif';
  g.fillText(`${dayName ? `يوم ${dayName} • ` : ''}${dateStr}   •   المدرس: ${s.teacherName || s.appName}`, W - 32, 126);

  // 4 KPI Cards
  const kpis = [
    { lbl: 'العدد الكلي', val: String(sum.total), bg: '#f1f5f9', clr: '#1e3a5f' },
    { lbl: 'الحضور', val: `${sum.present.length} (${sum.rate}%)`, bg: '#dcfce7', clr: '#15803d' },
    { lbl: 'الغياب', val: String(sum.absent.length), bg: '#fee2e2', clr: '#dc2626' },
    { lbl: 'المجازون', val: String(sum.excused.length), bg: '#fef3c7', clr: '#b45309' }
  ];
  const gap = 14;
  const boxW = Math.floor((W - 64 - gap * 3) / 4);
  kpis.forEach((k, i) => {
    const x = W - 32 - boxW * (i + 1) - gap * i;
    const y = 172;
    g.fillStyle = k.bg;
    g.fillRect(x, y, boxW, 86);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 1;
    g.strokeRect(x, y, boxW, 86);

    g.textAlign = 'center';
    g.fillStyle = k.clr;
    g.font = 'bold 28px Cairo, sans-serif';
    g.fillText(k.val, x + boxW / 2, y + 40);
    g.fillStyle = '#475569';
    g.font = 'bold 16px Cairo, sans-serif';
    g.fillText(k.lbl, x + boxW / 2, y + 70);
  });

  // Absent list
  let curY = 295;
  g.textAlign = 'right';
  g.fillStyle = '#991b1b';
  g.font = 'bold 22px Cairo, sans-serif';
  g.fillText(`قائمة الطلاب الغائبين (${sum.absent.length}):`, W - 32, curY);
  curY += 16;

  if (sum.absent.length === 0) {
    g.fillStyle = '#dcfce7';
    g.fillRect(32, curY, W - 64, 48);
    g.fillStyle = '#15803d';
    g.font = 'bold 20px Cairo, sans-serif';
    g.textAlign = 'center';
    g.fillText('لا يوجد غياب اليوم بحمد الله — حضور كامل 100%', W / 2, curY + 31);
    curY += 62;
  } else {
    sum.absent.forEach((stu, idx) => {
      g.fillStyle = idx % 2 === 0 ? '#fef2f2' : '#ffffff';
      g.fillRect(32, curY, W - 64, 38);
      g.strokeStyle = '#fecaca';
      g.strokeRect(32, curY, W - 64, 38);
      const stStats = getStudentDailyStats(stu.id);
      g.textAlign = 'right';
      g.fillStyle = '#0f172a';
      g.font = 'bold 18px Cairo, sans-serif';
      g.fillText(`${idx + 1}. ${stu.name}`, W - 46, curY + 25);
      g.textAlign = 'left';
      g.fillStyle = '#b91c1c';
      g.font = '600 15px Cairo, sans-serif';
      g.fillText(`إجمالي غيابه: ${stStats.absentDays} يوم`, 46, curY + 25);
      curY += 42;
    });
  }

  if (sum.excused.length > 0) {
    curY += 12;
    g.textAlign = 'right';
    g.fillStyle = '#92400e';
    g.font = 'bold 20px Cairo, sans-serif';
    g.fillText(`قائمة المجازين (${sum.excused.length}):`, W - 32, curY);
    curY += 14;
    sum.excused.forEach((stu, idx) => {
      g.fillStyle = '#fffbeb';
      g.fillRect(32, curY, W - 64, 38);
      g.strokeStyle = '#fde68a';
      g.strokeRect(32, curY, W - 64, 38);
      g.fillStyle = '#0f172a';
      g.font = 'bold 18px Cairo, sans-serif';
      g.fillText(`${idx + 1}. ${stu.name}`, W - 46, curY + 25);
      curY += 42;
    });
  }

  // Footer
  g.textAlign = 'center';
  g.fillStyle = '#64748b';
  g.font = '600 15px Cairo, sans-serif';
  g.fillText(`تطبيق ${s.teacherName || s.appName} لإدارة الصفوف والدرجات والغياب`, W / 2, H - 22);

  return canvas.toDataURL('image/png');
}

function v9UpdateAttendancePhone(val) {
  state.settings.attendanceReportPhone = String(val || '').trim();
  saveState();
}

function sendAttendanceReportWhatsApp(classId, sectionId, dateStr) {
  const text = buildAttendanceWhatsAppText(classId, sectionId, dateStr);
  if (!text) return;
  const phoneRaw = state.settings?.attendanceReportPhone || '';
  const phone = formatWhatsAppPhone(phoneRaw);
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener');
  showToast('جاري فتح واتساب لإرسال تقرير الغياب ✓', 'success');
}

function shareAttendanceReportPngNative(classId, sectionId, dateStr) {
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  const dataUrl = renderAttendanceReportCanvasDataUrl(classId, sectionId, dateStr);
  const text = buildAttendanceWhatsAppText(classId, sectionId, dateStr);
  const fname = `تقرير_الغياب_${cls?.name || ''}_${sec?.name || ''}_${dateStr}.png`;
  v9SharePngDataUrl(dataUrl, fname, `تقرير الغياب — ${cls?.name || ''} ${sec?.name || ''}`, text);
}

function printQuickAttendanceSheet(classId, sectionId, dateStr) {
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  if (!cls || !sec) return;
  const students = getSectionStudents(classId, sectionId);
  const sum = v9GetSectionAttendanceSummary(dateStr, classId, sectionId);
  const dayName = v9GetArabicDayName(dateStr);
  const s = state.settings || {};

  const rowsHtml = students
    .map((stu, i) => {
      const rec = getDailyRec(dateStr, classId, sectionId, stu.id);
      const stLbl = rec.att === 'present' ? 'حاضر ✓' : rec.att === 'absent' ? 'غائب ✕' : rec.att === 'excused' ? 'مجاز' : '—';
      const stStats = getStudentDailyStats(stu.id);
      return `
        <tr>
          <td>${i + 1}</td>
          <td class="name-col">${escapeHTML(stu.name)}</td>
          <td style="font-weight:800; color:${rec.att === 'absent' ? '#b91c1c' : rec.att === 'present' ? '#15803d' : '#b45309'};">${stLbl}</td>
          <td>${stStats.absentDays}</td>
          <td>${escapeHTML(rec.note || '')}</td>
        </tr>
      `;
    })
    .join('');

  triggerOfficialPrint(`
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-weight:800; font-size:0.95rem; color:#1e3a5f;">${escapeHTML(s.schoolName || 'المدرسة')}</div>
          <div style="font-size:0.78rem; color:#475569;">السنة الدراسية: ${escapeHTML(s.academicYear || '')}</div>
        </div>
        <div style="text-align:center;">
          <div style="font-weight:800; font-size:1.05rem; color:#1e3a5f;">كشف الحضور والغياب اليومي</div>
          <div style="font-size:0.82rem; font-weight:700;">${escapeHTML(cls.name)} — ${escapeHTML(sec.name)}</div>
        </div>
        <div style="text-align:left; font-size:0.78rem;">
          <div>التاريخ: ${dayName ? `${dayName} ` : ''}${escapeHTML(dateStr)}</div>
          <div>المدرس: ${escapeHTML(s.teacherName || s.appName)}</div>
        </div>
      </div>

      <div class="sheet-summary-grid">
        <div class="sheet-summary-box"><strong>العدد الكلي</strong><div>${sum.total}</div></div>
        <div class="sheet-summary-box"><strong>الحضور</strong><div style="color:#15803d; font-weight:800;">${sum.present.length} (${sum.rate}%)</div></div>
        <div class="sheet-summary-box"><strong>الغياب</strong><div style="color:#b91c1c; font-weight:800;">${sum.absent.length}</div></div>
        <div class="sheet-summary-box"><strong>المجازون</strong><div style="color:#b45309; font-weight:800;">${sum.excused.length}</div></div>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:42px;">ت</th>
            <th>اسم الطالب</th>
            <th style="width:95px;">حالة اليوم</th>
            <th style="width:95px;">إجمالي الغياب</th>
            <th>ملاحظات</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(s.teacherName || s.appName)}</div></div>
        <div>إدارة المدرسة<div class="sig-line">الختم والتوقيع</div></div>
      </div>
    </div>
  `);
}

function v9SendAbsentGuardianAlert(studentId, classId, sectionId, dateStr) {
  const stu = state.students.find((s) => s.id === studentId);
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((x) => x.id === sectionId);
  if (!stu || !cls) return;
  const msg = `السلام عليكم ولي أمر الطالب (${stu.name}) المحترم، نود إعلامكم بتغيّب ابنكم اليوم (${dateStr}) عن درس ${cls.subject || state.settings.subject} في ${cls.name}${sec ? ` (${sec.name})` : ''}. مع التقدير — ${state.settings.teacherName || state.settings.appName}.`;
  openWhatsApp(stu.guardianPhone || '', msg);
}

function openAttendanceWhatsAppReportModal(classId, sectionId, dateStr) {
  const cls = state.classes.find((c) => c.id === classId);
  const sec = cls?.sections.find((s) => s.id === sectionId);
  if (!cls || !sec) return;
  const sum = v9GetSectionAttendanceSummary(dateStr, classId, sectionId);
  const reportText = buildAttendanceWhatsAppText(classId, sectionId, dateStr);
  const pngUrl = renderAttendanceReportCanvasDataUrl(classId, sectionId, dateStr);
  const savedPhone = state.settings?.attendanceReportPhone || '';

  openModal(
    `📤 تقرير غياب ${cls.name} (${sec.name})`,
    `
    <div class="v8-kpi-strip" style="margin-bottom:10px;">
      <div class="v8-kpi-box"><div class="v8-kpi-val">${sum.total}</div><div class="v8-kpi-lbl">الكل</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--emerald-text);">${sum.present.length}</div><div class="v8-kpi-lbl">حاضر</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:#dc2626;">${sum.absent.length}</div><div class="v8-kpi-lbl">غائب</div></div>
      <div class="v8-kpi-box"><div class="v8-kpi-val" style="color:var(--gold);">${sum.excused.length}</div><div class="v8-kpi-lbl">مجاز</div></div>
    </div>

    <div class="form-group" style="margin-bottom:9px;">
      <label class="form-label">رقم واتساب الإدارة / المدير (اختياري — يُحفظ تلقائياً)</label>
      <input
        type="tel"
        class="input"
        style="direction:ltr; text-align:left;"
        placeholder="077... (أو اتركه فارغاً لاختيار أي كروب في واتساب)"
        value="${escapeHTML(savedPhone)}"
        oninput="v9UpdateAttendancePhone(this.value)"
      />
    </div>

    <div class="v9-wa-preview-box">${escapeHTML(reportText)}</div>

    <div style="display:flex; flex-direction:column; gap:7px; margin-bottom:12px;">
      <button type="button" class="btn btn-emerald btn-block" onclick="sendAttendanceReportWhatsApp('${classId}', '${sectionId}', '${dateStr}')">
        💬 إرسال تقرير الغياب للواتساب الآن
      </button>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">
        <button type="button" class="btn btn-primary btn-xs" onclick="shareAttendanceReportPngNative('${classId}', '${sectionId}', '${dateStr}')">📲 صورة PNG</button>
        <button type="button" class="btn btn-secondary btn-xs" onclick="v9CopyText(buildAttendanceWhatsAppText('${classId}', '${sectionId}', '${dateStr}'), 'تم نسخ تقرير الغياب ✓')">📋 نسخ النص</button>
        <button type="button" class="btn btn-secondary btn-xs" onclick="printQuickAttendanceSheet('${classId}', '${sectionId}', '${dateStr}')">🖨 طباعة A4</button>
      </div>
    </div>

    ${
      sum.absent.length > 0
        ? `
      <div class="ocr-quick-col-box" style="margin-bottom:12px;">
        <strong style="display:block; font-size:0.8rem; color:#b91c1c; margin-bottom:6px;">📲 تنبيه أولياء أمور الطلاب الغائبين مباشرة:</strong>
        ${sum.absent
          .map(
            (stu) => `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:5px 0; border-bottom:1px solid var(--border);">
                <span style="font-size:0.8rem; font-weight:700;">${escapeHTML(stu.name)}</span>
                <button type="button" class="btn btn-xs btn-emerald" onclick="v9SendAbsentGuardianAlert('${stu.id}', '${classId}', '${sectionId}', '${dateStr}')">💬 تنبيه ولي الأمر</button>
              </div>
            `
          )
          .join('')}
      </div>
    `
        : ''
    }

    ${
      pngUrl
        ? `
      <div>
        <div class="item-meta" style="margin-bottom:4px;">معاينة بطاقة تقرير الغياب (PNG):</div>
        <img src="${pngUrl}" alt="بطاقة تقرير الغياب" class="v8-png-preview" />
      </div>
    `
        : ''
    }
    `
  );
}

/* ==========================================================================
   3. استوديو تقارير النهاية الشاملة (نهاية الفصل / نصف السنة / نهاية العام)
   ========================================================================== */
let v9EndReportPeriod = 'overall'; // 'overall' | 'term1' | 'midyear' | 'term2'
let v9EndReportClassId = 'all'; // 'all' | classId

const V9_END_PERIOD_LABELS = {
  overall: 'تقرير نهاية العام الدراسي الشامل',
  term1: 'تقرير نهاية الفصل الأول',
  midyear: 'تقرير امتحانات نصف السنة',
  term2: 'تقرير نهاية الفصل الثاني'
};

function v9CollectEndReportData(period = 'overall', classIdFilter = 'all') {
  const classes = classIdFilter === 'all'
    ? (state.classes || [])
    : (state.classes || []).filter((c) => c.id === classIdFilter);

  const stageKey = period === 'overall' ? 'overall' : period;
  let total = 0;
  let graded = 0;
  let pass = 0;
  let fail = 0;
  let exempt = 0;
  let pending = 0;
  let scoreSum = 0;

  const classBreakdowns = [];
  const allRows = [];
  const nearPassRows = [];
  const failRows = [];
  const exemptRows = [];
  const highAbsenceRows = [];
  const alertLimit = Number(state.settings?.absenceAlertLimit || 5);

  // Stage progression accumulators
  const progKeys = ['term1', 'midyear', 'term2', 'overall'];
  const progression = {};
  progKeys.forEach((pk) => {
    progression[pk] = { graded: 0, pass: 0, fail: 0, exempt: 0, scoreSum: 0 };
  });

  classes.forEach((cls) => {
    const clsStats = calcGroupPassStats(cls, 'all', stageKey);
    const passPct = Number(cls.passPercent ?? 50);
    const lowNear = Math.max(0, passPct - 5);

    total += clsStats.total;
    graded += clsStats.graded;
    pass += clsStats.pass;
    fail += clsStats.fail;
    exempt += clsStats.exempt;
    pending += clsStats.pending;
    clsStats.rows.forEach((r) => {
      if (r.calc.percent !== null) scoreSum += r.calc.percent;
      const attStats = getStudentDailyStats(r.student.id);
      const enriched = {
        ...r,
        classId: cls.id,
        className: cls.name,
        subject: cls.subject || state.settings.subject,
        attStats
      };
      allRows.push(enriched);
      if (r.calc.isExempt) exemptRows.push(enriched);
      if (r.calc.status === 'fail') failRows.push(enriched);
      if (r.calc.percent !== null && r.calc.percent >= lowNear && r.calc.percent < passPct) {
        nearPassRows.push(enriched);
      }
      if (attStats.absentDays >= alertLimit) {
        highAbsenceRows.push(enriched);
      }
    });

    // Progression per stage
    progKeys.forEach((pk) => {
      const st = calcGroupPassStats(cls, 'all', pk);
      progression[pk].graded += st.graded;
      progression[pk].pass += st.pass;
      progression[pk].fail += st.fail;
      progression[pk].exempt += st.exempt;
      st.rows.forEach((r) => {
        if (r.calc.percent !== null) progression[pk].scoreSum += r.calc.percent;
      });
    });

    const secStats = (cls.sections || []).map((sec) => ({
      section: sec,
      stats: calcGroupPassStats(cls, sec.id, stageKey)
    }));

    classBreakdowns.push({ cls, stats: clsStats, sections: secStats });
  });

  const passRate = graded > 0 ? Math.round((pass / graded) * 100) : 0;
  const failRate = graded > 0 ? Math.round((fail / graded) * 100) : 0;
  const exemptRate = graded > 0 ? Math.round((exempt / graded) * 100) : 0;
  const avgScore = graded > 0 ? applyGradeRounding(scoreSum / graded) : 0;

  const ranked = allRows
    .filter((r) => r.calc.percent !== null)
    .sort((a, b) => (b.calc.percent - a.calc.percent) || a.student.name.localeCompare(b.student.name, 'ar'));

  const progressionList = progKeys.map((pk) => {
    const p = progression[pk];
    return {
      key: pk,
      label: pk === 'overall' ? 'النهائي / السعي' : STAGE_LABELS[pk],
      graded: p.graded,
      pass: p.pass,
      fail: p.fail,
      exempt: p.exempt,
      passRate: p.graded > 0 ? Math.round((p.pass / p.graded) * 100) : 0,
      avgScore: p.graded > 0 ? applyGradeRounding(p.scoreSum / p.graded) : 0
    };
  });

  highAbsenceRows.sort((a, b) => b.attStats.absentDays - a.attStats.absentDays);

  return {
    period,
    periodTitle: V9_END_PERIOD_LABELS[period] || 'تقرير النهاية',
    scopeLabel: classIdFilter === 'all' ? 'جميع الصفوف' : (classes[0]?.name || ''),
    total,
    graded,
    pass,
    fail,
    exempt,
    pending,
    passRate,
    failRate,
    exemptRate,
    avgScore,
    classBreakdowns,
    allRows,
    ranked,
    topTen: ranked.slice(0, 10),
    exemptRows: exemptRows.sort((a, b) => (b.calc.percent || 0) - (a.calc.percent || 0)),
    nearPassRows: nearPassRows.sort((a, b) => (b.calc.percent || 0) - (a.calc.percent || 0)),
    failRows: failRows.sort((a, b) => (a.calc.percent || 0) - (b.calc.percent || 0)),
    highAbsenceRows,
    progressionList
  };
}

function renderReportsViewV9() {
  const el = document.getElementById('view-reports');
  if (!el) return;

  if (v9EndReportClassId !== 'all' && !state.classes.some((c) => c.id === v9EndReportClassId)) {
    v9EndReportClassId = 'all';
  }
  const data = v9CollectEndReportData(v9EndReportPeriod, v9EndReportClassId);

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'تقارير النهاية والإحصاءات',
      'تقارير نهاية الفصل ونهاية العام للطباعة والواتساب',
      `<button type="button" class="btn btn-xs btn-secondary" onclick="if(typeof openTerm1ShareModal==='function') openTerm1ShareModal()">📤 كشف ف1</button>`
    )}

    <!-- End-of-Term / Year Reports Hero Studio -->
    <div class="v9-end-report-hero">
      <h3>📊 ${escapeHTML(data.periodTitle)}</h3>
      <p>${escapeHTML(state.settings.schoolName || '')} • ${escapeHTML(data.scopeLabel)} • ${escapeHTML(state.settings.academicYear || '')}</p>
      <div class="v9-end-controls">
        <select class="select" onchange="v9EndReportPeriod=this.value; renderReportsViewV9()">
          <option value="overall" ${v9EndReportPeriod === 'overall' ? 'selected' : ''}>🏆 نهاية العام الشامل</option>
          <option value="term1" ${v9EndReportPeriod === 'term1' ? 'selected' : ''}>📘 نهاية الفصل الأول</option>
          <option value="midyear" ${v9EndReportPeriod === 'midyear' ? 'selected' : ''}>📙 امتحانات نصف السنة</option>
          <option value="term2" ${v9EndReportPeriod === 'term2' ? 'selected' : ''}>📗 نهاية الفصل الثاني</option>
        </select>
        <select class="select" onchange="v9EndReportClassId=this.value; renderReportsViewV9()">
          <option value="all" ${v9EndReportClassId === 'all' ? 'selected' : ''}>كل الصفوف معاً</option>
          ${state.classes.map((c) => `<option value="${c.id}" ${v9EndReportClassId === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="v9-end-actions">
        <button type="button" class="btn btn-sm" style="background:#ffffff; color:#163052;" onclick="printEndReportOfficialSheet('${data.period}', '${v9EndReportClassId}')">🖨 طباعة A4</button>
        <button type="button" class="btn btn-sm btn-emerald" onclick="shareEndReportWhatsApp('${data.period}', '${v9EndReportClassId}')">💬 واتساب</button>
        <button type="button" class="btn btn-sm btn-gold" onclick="shareEndReportPngNative('${data.period}', '${v9EndReportClassId}')">📲 صورة PNG</button>
        <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.16); color:#ffffff; border:1px solid rgba(255,255,255,0.3);" onclick="exportEndReportCsv('${data.period}', '${v9EndReportClassId}')">📥 Excel CSV</button>
      </div>
    </div>

    <!-- KPI Strip -->
    <div class="v8-kpi-strip" style="margin-bottom:12px;">
      <div class="v8-kpi-box">
        <div class="v8-kpi-val">${data.total}</div>
        <div class="v8-kpi-lbl">الطلاب</div>
      </div>
      <div class="v8-kpi-box">
        <div class="v8-kpi-val" style="color:var(--emerald-text);">${data.passRate}%</div>
        <div class="v8-kpi-lbl">نسبة النجاح (${data.pass})</div>
      </div>
      <div class="v8-kpi-box">
        <div class="v8-kpi-val" style="color:var(--gold);">${data.exempt}</div>
        <div class="v8-kpi-lbl">الإعفاء / الامتياز</div>
      </div>
      <div class="v8-kpi-box">
        <div class="v8-kpi-val" style="color:${data.fail > 0 ? '#dc2626' : 'var(--text)'};">${data.fail}</div>
        <div class="v8-kpi-lbl">الراسبون (معدل ${formatScore(data.avgScore)})</div>
      </div>
    </div>

    <!-- Stage-by-Stage Progression Table -->
    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title">📈 تطور المستوى عبر مراحل العام الدراسي</h4>
        <span class="item-meta">مقارنة النجاح والمعدل العام</span>
      </div>
      <div style="overflow-x:auto;">
        <table class="sheet-table" style="margin-bottom:0;">
          <thead>
            <tr>
              <th>المرحلة</th>
              <th>المرصودون</th>
              <th>ناجح</th>
              <th>راسب</th>
              <th>إعفاء/امتياز</th>
              <th>نسبة النجاح</th>
              <th>المتوسط</th>
            </tr>
          </thead>
          <tbody>
            ${data.progressionList
              .map(
                (p) => `
              <tr>
                <td class="name-col">${escapeHTML(p.label)}</td>
                <td>${p.graded}</td>
                <td style="color:#15803d; font-weight:800;">${p.pass}</td>
                <td style="color:#b91c1c; font-weight:800;">${p.fail}</td>
                <td style="color:#b45309; font-weight:800;">${p.exempt}</td>
                <td style="font-weight:800;">${p.graded > 0 ? `${p.passRate}%` : '—'}</td>
                <td style="font-weight:800;">${p.graded > 0 ? formatScore(p.avgScore) : '—'}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Per-Class & Section Breakdown -->
    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title">🏫 تفصيل النتائج حسب الصفوف والشعب</h4>
      </div>
      ${
        data.classBreakdowns.length === 0
          ? '<div class="empty-state">لا توجد صفوف مسجلة بعد.</div>'
          : data.classBreakdowns
              .map(
                (cb) => `
              <div style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border);">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:6px; flex-wrap:wrap;">
                  <strong style="font-size:0.86rem; color:var(--text);">${escapeHTML(cb.cls.name)} — ${escapeHTML(cb.cls.subject || state.settings.subject)}</strong>
                  <span class="badge ${cb.stats.passRate >= 70 ? 'badge-pass' : 'badge-exempt'}">نجاح ${cb.stats.passRate}% • معدل ${formatScore(cb.stats.avgScore)}</span>
                </div>
                <div style="overflow-x:auto;">
                  <table class="sheet-table" style="margin-bottom:0;">
                    <thead>
                      <tr>
                        <th>الشعبة</th>
                        <th>الطلاب</th>
                        <th>ناجح</th>
                        <th>راسب</th>
                        <th>إعفاء</th>
                        <th>النسبة</th>
                        <th>المعدل</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${cb.sections
                        .map(
                          (sc) => `
                        <tr>
                          <td class="name-col">${escapeHTML(sc.section.name)}</td>
                          <td>${sc.stats.total}</td>
                          <td style="color:#15803d; font-weight:700;">${sc.stats.pass}</td>
                          <td style="color:#b91c1c; font-weight:700;">${sc.stats.fail}</td>
                          <td style="color:#b45309; font-weight:700;">${sc.stats.exempt}</td>
                          <td style="font-weight:800;">${sc.stats.passRate}%</td>
                          <td style="font-weight:800;">${formatScore(sc.stats.avgScore)}</td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>

    <!-- Top 10 Honor Roll -->
    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title">🏅 لوحة الشرف — الأوائل العشرة</h4>
        <span class="item-meta">${data.topTen.length} طلاب</span>
      </div>
      ${
        data.topTen.length === 0
          ? '<div class="item-meta">لم تُرصد درجات بعد.</div>'
          : data.topTen
              .map(
                (r, idx) => `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid var(--border);">
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="width:24px; height:24px; border-radius:50%; background:${idx < 3 ? '#fef3c7' : 'var(--surface-muted)'}; color:${idx < 3 ? '#92400e' : 'var(--text-secondary)'}; display:grid; place-items:center; font-size:0.74rem; font-weight:800;">${idx + 1}</span>
                  <div>
                    <div style="font-weight:800; font-size:0.83rem;">${escapeHTML(r.student.name)}</div>
                    <div class="item-meta">${escapeHTML(r.className)} • ${escapeHTML(r.sectionName)}</div>
                  </div>
                </div>
                <div style="text-align:left;">
                  <span class="badge ${r.calc.isExempt ? 'badge-exempt' : 'badge-pass'}">${formatScore(r.calc.finalScore)} (${r.calc.gradeLabel})</span>
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>

    <!-- Near-Pass Watchlist (45-49) -->
    ${
      data.nearPassRows.length > 0
        ? `
      <div class="v9-report-box" style="border-color:var(--gold-border);">
        <div class="v9-report-box-head">
          <h4 class="v9-report-box-title" style="color:#92400e;">✨ طلاب الدرجات الحرجة (45–49) — قرار المساعدة</h4>
          <button type="button" class="btn btn-xs btn-gold" onclick="openGradeRoundingModal('${data.nearPassRows[0].classId}', '${data.period === 'overall' ? 'term1' : data.period}')">تطبيق القرار</button>
        </div>
        ${data.nearPassRows
          .map(
            (r) => `
          <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 0; border-bottom:1px solid var(--border);">
            <div>
              <div style="font-weight:800; font-size:0.82rem;">${escapeHTML(r.student.name)}</div>
              <div class="item-meta">${escapeHTML(r.className)} • ${escapeHTML(r.sectionName)}</div>
            </div>
            <span class="badge badge-exempt">${formatScore(r.calc.finalScore)} / ${r.calc.finalMax}</span>
          </div>
        `
          )
          .join('')}
      </div>
    `
        : ''
    }

    <!-- Exempt List & Second-Round / Fail List -->
    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title">🏆 قائمة الإعفاء / الامتياز (${data.exemptRows.length})</h4>
      </div>
      ${
        data.exemptRows.length === 0
          ? '<div class="item-meta">لا يوجد طلاب ضمن فئة الإعفاء (90% فأكثر) حالياً.</div>'
          : `<div style="display:flex; flex-wrap:wrap; gap:6px;">
              ${data.exemptRows
                .map(
                  (r) => `<span class="badge badge-exempt" style="padding:5px 10px;">🏆 ${escapeHTML(r.student.name)} (${formatScore(r.calc.finalScore)})</span>`
                )
                .join('')}
            </div>`
      }
    </div>

    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title" style="color:#b91c1c;">⚠️ قائمة المكملين / الراسبين (${data.failRows.length})</h4>
      </div>
      ${
        data.failRows.length === 0
          ? '<div class="item-meta" style="color:#15803d; font-weight:700;">لا يوجد طلاب راسبون في هذا التقرير — ممتاز! 🎉</div>'
          : data.failRows
              .map(
                (r) => `
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid var(--border);">
                    <div>
                      <div style="font-weight:800; font-size:0.83rem;">${escapeHTML(r.student.name)}</div>
                      <div class="item-meta">${escapeHTML(r.className)} • ${escapeHTML(r.sectionName)} • الدرجة: <strong style="color:#b91c1c;">${formatScore(r.calc.finalScore)}</strong></div>
                    </div>
                    <button type="button" class="btn btn-xs btn-emerald" onclick="v9SendEndReportGuardianWa('${r.student.id}', '${r.classId}', '${data.period}', 'fail')">💬 تواصل</button>
                  </div>
                `
              )
              .join('')
      }
    </div>

    <!-- High-Absence Warnings -->
    <div class="v9-report-box">
      <div class="v9-report-box-head">
        <h4 class="v9-report-box-title">🚨 تنبيهات الغياب المتكرر (${state.settings.absenceAlertLimit || 5}+ أيام)</h4>
      </div>
      ${
        data.highAbsenceRows.length === 0
          ? '<div class="item-meta">لا يوجد طلاب تجاوزوا حد الغياب المسموح حالياً.</div>'
          : data.highAbsenceRows
              .map(
                (r) => `
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid var(--border);">
                    <div>
                      <div style="font-weight:800; font-size:0.83rem;">${escapeHTML(r.student.name)}</div>
                      <div class="item-meta">${escapeHTML(r.className)} • ${escapeHTML(r.sectionName)} • غياب: <strong style="color:#dc2626;">${r.attStats.absentDays} أيام</strong></div>
                    </div>
                    <button type="button" class="btn btn-xs btn-danger" onclick="v9SendEndReportGuardianWa('${r.student.id}', '${r.classId}', '${data.period}', 'absence')">💬 تنبيه</button>
                  </div>
                `
              )
              .join('')
      }
    </div>
  `;
}

function v9SendEndReportGuardianWa(studentId, classId, period, kind) {
  const stu = state.students.find((s) => s.id === studentId);
  const cls = state.classes.find((c) => c.id === classId);
  if (!stu || !cls) return;
  const subj = cls.subject || state.settings.subject || 'اللغة العربية';
  const teacher = state.settings.teacherName || state.settings.appName || 'الأستاذ عامر عبدالله';
  let msg = '';
  if (kind === 'absence') {
    const att = getStudentDailyStats(stu.id);
    msg = `السلام عليكم ولي أمر الطالب (${stu.name}) المحترم، نلفت عنايتكم إلى أن عدد أيام غياب الطالب قد بلغ (${att.absentDays}) أيام في مادة ${subj}. يرجى المتابعة. مع التقدير — ${teacher}.`;
  } else {
    const calc = calcStudentTotals(stu, cls, period === 'overall' ? 'overall' : period);
    const title = V9_END_PERIOD_LABELS[period] || 'التقرير';
    msg = `السلام عليكم ولي أمر الطالب (${stu.name}) المحترم، نود إعلامكم بأن نتيجة الطالب في ${title} لمادة ${subj} هي (${formatScore(calc.finalScore)} / ${calc.finalMax}) وتحتاج إلى متابعة واهتمام أكبر. مع التقدير — ${teacher}.`;
  }
  openWhatsApp(stu.guardianPhone || '', msg);
}

function buildEndReportWhatsAppText(period = 'overall', classIdFilter = 'all') {
  const data = v9CollectEndReportData(period, classIdFilter);
  const s = state.settings || {};
  const lines = [
    `📊 *${data.periodTitle}*`,
    `🏫 *${s.schoolName || 'المدرسة'}*`,
    `📚 النطاق: *${data.scopeLabel}* | المادة: ${s.subject || 'اللغة العربية'}`,
    `📅 السنة الدراسية: ${s.academicYear || ''} | التاريخ: ${todayISO()}`,
    `👨‍🏫 المدرس: ${s.teacherName || s.appName}`,
    `────────────────`,
    `👥 مجموع الطلاب: *${data.total}* (المرصودون: ${data.graded})`,
    `✅ الناجحون: *${data.pass}* (نسبة النجاح: *${data.passRate}%*)`,
    `🏆 الإعفاء / الامتياز: *${data.exempt}*`,
    `❌ الراسبون / المكملون: *${data.fail}*`,
    `📈 المعدل العام: *${formatScore(data.avgScore)}*`
  ];

  if (data.classBreakdowns.length > 0) {
    lines.push(`────────────────`, `🏫 *تفصيل الصفوف:*`);
    data.classBreakdowns.forEach((cb) => {
      lines.push(`• ${cb.cls.name}: نجاح *${cb.stats.passRate}%* (ناجح ${cb.stats.pass} / راسب ${cb.stats.fail} / معدل ${formatScore(cb.stats.avgScore)})`);
    });
  }

  if (data.topTen.length > 0) {
    lines.push(`────────────────`, `🏅 *الأوائل:*`);
    data.topTen.slice(0, 5).forEach((r, i) => {
      lines.push(`${i + 1}. ${r.student.name} (${r.className}) — *${formatScore(r.calc.finalScore)}*`);
    });
  }

  return lines.join('\n');
}

function shareEndReportWhatsApp(period = 'overall', classIdFilter = 'all') {
  const text = buildEndReportWhatsAppText(period, classIdFilter);
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  showToast('جاري فتح واتساب لمشاركة تقرير النهاية ✓', 'success');
}

function renderEndReportCanvasDataUrl(period = 'overall', classIdFilter = 'all') {
  const data = v9CollectEndReportData(period, classIdFilter);
  const s = state.settings || {};
  const W = 1040;
  const clsRowsCount = Math.max(1, data.classBreakdowns.length);
  const topCount = Math.min(5, data.topTen.length);
  const H = 430 + clsRowsCount * 46 + (topCount > 0 ? 70 + topCount * 42 : 0) + 90;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);

  const grad = g.createLinearGradient(0, 0, W, 155);
  grad.addColorStop(0, '#163052');
  grad.addColorStop(1, '#265985');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 155);

  g.direction = 'rtl';
  g.textAlign = 'right';
  g.fillStyle = '#fde68a';
  g.font = 'bold 20px Cairo, sans-serif';
  g.fillText(`${s.schoolName || 'المدرسة'}  •  السنة الدراسية ${s.academicYear || ''}`, W - 34, 42);

  g.fillStyle = '#ffffff';
  g.font = 'bold 32px Cairo, sans-serif';
  g.fillText(`${data.periodTitle} — ${data.scopeLabel}`, W - 34, 92);

  g.fillStyle = '#dbeafe';
  g.font = '600 18px Cairo, sans-serif';
  g.fillText(`المادة: ${s.subject || 'اللغة العربية'}   •   المدرس: ${s.teacherName || s.appName}   •   التاريخ: ${todayISO()}`, W - 34, 130);

  // KPI strip
  const kpis = [
    { lbl: 'مجموع الطلاب', val: String(data.total), bg: '#f1f5f9', clr: '#1e3a5f' },
    { lbl: 'نسبة النجاح', val: `${data.passRate}% (${data.pass})`, bg: '#dcfce7', clr: '#15803d' },
    { lbl: 'الإعفاء والامتياز', val: String(data.exempt), bg: '#fef3c7', clr: '#b45309' },
    { lbl: 'الراسبون / المعدل', val: `${data.fail}  •  ${formatScore(data.avgScore)}`, bg: '#fee2e2', clr: '#b91c1c' }
  ];
  const gap = 14;
  const boxW = Math.floor((W - 68 - gap * 3) / 4);
  kpis.forEach((k, i) => {
    const x = W - 34 - boxW * (i + 1) - gap * i;
    const y = 178;
    g.fillStyle = k.bg;
    g.fillRect(x, y, boxW, 88);
    g.strokeStyle = '#cbd5e1';
    g.strokeRect(x, y, boxW, 88);
    g.textAlign = 'center';
    g.fillStyle = k.clr;
    g.font = 'bold 26px Cairo, sans-serif';
    g.fillText(k.val, x + boxW / 2, y + 40);
    g.fillStyle = '#475569';
    g.font = 'bold 16px Cairo, sans-serif';
    g.fillText(k.lbl, x + boxW / 2, y + 72);
  });

  // Class Breakdown Table
  let curY = 306;
  g.textAlign = 'right';
  g.fillStyle = '#1e3a5f';
  g.font = 'bold 22px Cairo, sans-serif';
  g.fillText('ملخص النتائج حسب الصفوف:', W - 34, curY);
  curY += 16;

  // Table header
  g.fillStyle = '#eef3f9';
  g.fillRect(34, curY, W - 68, 42);
  g.strokeStyle = '#cbd5e1';
  g.strokeRect(34, curY, W - 68, 42);
  g.fillStyle = '#1e3a5f';
  g.font = 'bold 17px Cairo, sans-serif';
  g.textAlign = 'right';
  g.fillText('الصف الدراسي', W - 50, curY + 27);
  g.textAlign = 'center';
  g.fillText('الطلاب', W - 380, curY + 27);
  g.fillText('ناجح', W - 490, curY + 27);
  g.fillText('راسب', W - 600, curY + 27);
  g.fillText('إعفاء', W - 710, curY + 27);
  g.fillText('نسبة النجاح', W - 835, curY + 27);
  g.fillText('المعدل', 95, curY + 27);
  curY += 42;

  data.classBreakdowns.forEach((cb, idx) => {
    g.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    g.fillRect(34, curY, W - 68, 44);
    g.strokeStyle = '#e2e8f0';
    g.strokeRect(34, curY, W - 68, 44);
    g.fillStyle = '#0f172a';
    g.font = 'bold 17px Cairo, sans-serif';
    g.textAlign = 'right';
    g.fillText(cb.cls.name, W - 50, curY + 28);
    g.textAlign = 'center';
    g.fillText(String(cb.stats.total), W - 380, curY + 28);
    g.fillStyle = '#15803d';
    g.fillText(String(cb.stats.pass), W - 490, curY + 28);
    g.fillStyle = '#b91c1c';
    g.fillText(String(cb.stats.fail), W - 600, curY + 28);
    g.fillStyle = '#b45309';
    g.fillText(String(cb.stats.exempt), W - 710, curY + 28);
    g.fillStyle = '#1e3a5f';
    g.fillText(`${cb.stats.passRate}%`, W - 835, curY + 28);
    g.fillText(formatScore(cb.stats.avgScore), 95, curY + 28);
    curY += 44;
  });

  if (topCount > 0) {
    curY += 28;
    g.textAlign = 'right';
    g.fillStyle = '#b45309';
    g.font = 'bold 21px Cairo, sans-serif';
    g.fillText('أوائل الطلبة (لوحة الشرف):', W - 34, curY);
    curY += 16;
    data.topTen.slice(0, 5).forEach((r, idx) => {
      g.fillStyle = idx === 0 ? '#fffbeb' : '#f8fafc';
      g.fillRect(34, curY, W - 68, 38);
      g.strokeStyle = '#e2e8f0';
      g.strokeRect(34, curY, W - 68, 38);
      g.textAlign = 'right';
      g.fillStyle = '#0f172a';
      g.font = 'bold 17px Cairo, sans-serif';
      g.fillText(`${idx + 1}. ${r.student.name}  (${r.className} - ${r.sectionName})`, W - 50, curY + 25);
      g.textAlign = 'left';
      g.fillStyle = '#15803d';
      g.font = 'bold 18px Cairo, sans-serif';
      g.fillText(`${formatScore(r.calc.finalScore)} • ${r.calc.gradeLabel}`, 50, curY + 25);
      curY += 42;
    });
  }

  g.textAlign = 'center';
  g.fillStyle = '#64748b';
  g.font = '600 15px Cairo, sans-serif';
  g.fillText(`تم الإنشاء عبر تطبيق ${s.teacherName || s.appName} لإدارة الصفوف والدرجات`, W / 2, H - 24);

  return canvas.toDataURL('image/png');
}

function shareEndReportPngNative(period = 'overall', classIdFilter = 'all') {
  const data = v9CollectEndReportData(period, classIdFilter);
  const dataUrl = renderEndReportCanvasDataUrl(period, classIdFilter);
  const text = buildEndReportWhatsAppText(period, classIdFilter);
  const fname = `تقرير_النهاية_${data.scopeLabel}_${todayISO()}.png`;
  v9SharePngDataUrl(dataUrl, fname, `${data.periodTitle} — ${data.scopeLabel}`, text);
}

function printEndReportOfficialSheet(period = 'overall', classIdFilter = 'all') {
  const data = v9CollectEndReportData(period, classIdFilter);
  const s = state.settings || {};

  const classRowsHtml = data.classBreakdowns
    .map(
      (cb) => `
      <tr>
        <td class="name-col">${escapeHTML(cb.cls.name)}</td>
        <td>${cb.stats.total}</td>
        <td>${cb.stats.graded}</td>
        <td style="color:#15803d; font-weight:800;">${cb.stats.pass}</td>
        <td style="color:#b91c1c; font-weight:800;">${cb.stats.fail}</td>
        <td style="color:#b45309; font-weight:800;">${cb.stats.exempt}</td>
        <td style="font-weight:800;">${cb.stats.passRate}%</td>
        <td style="font-weight:800;">${formatScore(cb.stats.avgScore)}</td>
      </tr>
    `
    )
    .join('');

  const studentsRowsHtml = data.ranked
    .map(
      (r, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td class="name-col">${escapeHTML(r.student.name)}</td>
        <td>${escapeHTML(r.className)} (${escapeHTML(r.sectionName)})</td>
        <td>${r.calc.term1Pct !== null ? formatScore(r.calc.term1Pct) : '-'}</td>
        <td>${r.calc.midyearPct !== null ? formatScore(r.calc.midyearPct) : '-'}</td>
        <td>${r.calc.term2Pct !== null ? formatScore(r.calc.term2Pct) : '-'}</td>
        <td>${r.calc.saiScore !== null ? formatScore(r.calc.saiScore) : '-'}</td>
        <td style="font-weight:800; color:#1e3a5f;">${formatScore(r.calc.finalScore)}</td>
        <td style="font-weight:800; color:${r.calc.isExempt ? '#b45309' : r.calc.status === 'pass' ? '#15803d' : '#b91c1c'};">${escapeHTML(r.calc.gradeLabel)}</td>
      </tr>
    `
    )
    .join('');

  triggerOfficialPrint(`
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-weight:800; font-size:0.9rem; color:#1e3a5f;">جمهورية العراق — وزارة التربية</div>
          <div style="font-size:0.8rem; font-weight:700;">${escapeHTML(s.schoolName || '')}</div>
        </div>
        <div style="text-align:center;">
          <div style="font-weight:800; font-size:1.08rem; color:#1e3a5f;">${escapeHTML(data.periodTitle)}</div>
          <div style="font-size:0.8rem; font-weight:700;">${escapeHTML(data.scopeLabel)} • ${escapeHTML(s.subject || 'اللغة العربية')}</div>
        </div>
        <div style="text-align:left; font-size:0.76rem;">
          <div>السنة الدراسية: ${escapeHTML(s.academicYear || '')}</div>
          <div>التاريخ: ${todayISO()}</div>
        </div>
      </div>

      <div class="sheet-summary-grid">
        <div class="sheet-summary-box"><strong>مجموع الطلاب</strong><div>${data.total}</div></div>
        <div class="sheet-summary-box"><strong>نسبة النجاح</strong><div style="color:#15803d; font-weight:800;">${data.passRate}% (${data.pass})</div></div>
        <div class="sheet-summary-box"><strong>الإعفاء والامتياز</strong><div style="color:#b45309; font-weight:800;">${data.exempt}</div></div>
        <div class="sheet-summary-box"><strong>الراسبون / المعدل</strong><div style="color:#b91c1c; font-weight:800;">${data.fail} • ${formatScore(data.avgScore)}</div></div>
      </div>

      <div style="font-weight:800; font-size:0.85rem; color:#1e3a5f; margin-bottom:6px;">أولاً: إحصائية الصفوف الدراسية</div>
      <table class="sheet-table">
        <thead>
          <tr>
            <th>الصف</th>
            <th>العدد</th>
            <th>المرصود</th>
            <th>ناجح</th>
            <th>راسب</th>
            <th>إعفاء</th>
            <th>النسبة</th>
            <th>المعدل</th>
          </tr>
        </thead>
        <tbody>${classRowsHtml}</tbody>
      </table>

      <div style="font-weight:800; font-size:0.85rem; color:#1e3a5f; margin:10px 0 6px;">ثانياً: كشف الدرجات التفصيلي المرتب حسب النتيجة</div>
      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:34px;">ت</th>
            <th>اسم الطالب</th>
            <th>الصف والشعبة</th>
            <th>ف1</th>
            <th>نصف السنة</th>
            <th>ف2</th>
            <th>السعي</th>
            <th>النتيجة</th>
            <th>التقدير</th>
          </tr>
        </thead>
        <tbody>${studentsRowsHtml || '<tr><td colspan="9">لا توجد درجات مرصودة بعد</td></tr>'}</tbody>
      </table>

      <div class="sheet-signatures">
        <div>مدرس المادة<div class="sig-line">${escapeHTML(s.teacherName || s.appName)}</div></div>
        <div>مدير المدرسة<div class="sig-line">الختم والتوقيع</div></div>
      </div>
    </div>
  `);
}

function exportEndReportCsv(period = 'overall', classIdFilter = 'all') {
  const data = v9CollectEndReportData(period, classIdFilter);
  const headers = ['ت', 'اسم الطالب', 'الصف', 'الشعبة', 'الفصل الأول', 'نصف السنة', 'الفصل الثاني', 'السعي السنوي', 'الدرجة النهائية', 'التقدير', 'أيام الغياب'];
  const csvRows = [headers];
  data.allRows.forEach((r, idx) => {
    csvRows.push([
      idx + 1,
      r.student.name,
      r.className,
      r.sectionName,
      r.calc.term1Pct ?? '',
      r.calc.midyearPct ?? '',
      r.calc.term2Pct ?? '',
      r.calc.saiScore ?? '',
      r.calc.finalScore ?? '',
      r.calc.gradeLabel,
      r.attStats.absentDays
    ]);
  });
  const csvContent = '\uFEFF' + csvRows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `تقرير_النهاية_${data.scopeLabel}_${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('تم تصدير تقرير النهاية بصيغة Excel CSV ✓', 'success');
}

/* ==========================================================================
   4. استوديو كتابة وتصميم الأسئلة الامتحانية (الخطوط + الألوان + الصور + الطباعة)
   ========================================================================== */
let v9ActiveExamId = '';
let v9ExamTab = 'questions'; // 'questions' | 'style' | 'preview'

const V9_EXAM_FONTS = [
  { id: 'Amiri', label: 'الأميري الكلاسيكي (مثالي للعربي والشعر)', css: "'Amiri', serif" },
  { id: 'Cairo', label: 'القاهرة الحديث الواضح', css: "'Cairo', sans-serif" },
  { id: 'Tajawal', label: 'تجوّل الأنيق المرتب', css: "'Tajawal', sans-serif" },
  { id: 'serif', label: 'النسخ الرسمي التقليدي', css: "Georgia, 'Times New Roman', serif" }
];

const V9_ACCENT_SWATCHES = [
  { hex: '#1e3a5f', name: 'كحلي رسمي' },
  { hex: '#065f46', name: 'زمردي' },
  { hex: '#7c2d12', name: 'عنابي تراثي' },
  { hex: '#4c1d95', name: 'بنفسجي ملكي' },
  { hex: '#0f172a', name: 'أسود طباعة' },
  { hex: '#b45309', name: 'ذهبي برونزي' }
];

const V9_TEXT_SWATCHES = [
  { hex: '#0f172a', name: 'أسود داكن' },
  { hex: '#1e293b', name: 'رمادي فحمي' },
  { hex: '#1e3a5f', name: 'أزرق داكن' },
  { hex: '#3b0764', name: 'بنفسجي داكن' }
];

const V9_EXAM_FRAMES = [
  { id: 'double', label: 'إطار مزدوج رسمي' },
  { id: 'ornate', label: 'إطار فاخر مزدوج' },
  { id: 'simple', label: 'إطار خط واحد نظيف' },
  { id: 'none', label: 'بدون إطار' }
];

function v9EnsureExams() {
  if (!Array.isArray(state.exams)) state.exams = [];
  if (state.exams.length === 0) {
    state.exams.push(v9MakeBlankExam());
    saveState();
  }
  if (!v9ActiveExamId || !state.exams.some((ex) => ex.id === v9ActiveExamId)) {
    v9ActiveExamId = state.exams[0].id;
  }
  return state.exams.find((ex) => ex.id === v9ActiveExamId) || state.exams[0];
}

function v9MakeBlankExam(title = 'ورقة أسئلة امتحانية جديدة') {
  const s = state.settings || {};
  const cls = getSelectedClass() || state.classes[0];
  return {
    id: uid('ex'),
    title,
    ministryLine: 'جمهورية العراق — وزارة التربية',
    schoolName: s.schoolName || 'الإعدادية المركزية للبنين',
    className: cls?.name || 'الرابع العلمي',
    subject: cls?.subject || s.subject || 'اللغة العربية',
    examDate: todayISO(),
    duration: 'ساعة واحدة',
    note: 'ملاحظة: أجب عن جميع الأسئلة بخط واضح ومنظم.',
    teacherName: s.teacherName || s.appName || 'الأستاذ عامر عبدالله',
    logoDataUrl: '',
    fontFamily: 'Amiri',
    fontSize: 16,
    lineHeight: 1.85,
    accentColor: '#1e3a5f',
    textColor: '#0f172a',
    frameStyle: 'double',
    watermark: true,
    questions: [
      {
        id: uid('q'),
        type: 'normal',
        title: 'اكتب منطوق السؤال الأول هنا...',
        body: '',
        marks: 10,
        imageDataUrl: '',
        imageWidth: 60
      }
    ]
  };
}

function v9GetExamTotalMarks(exam) {
  return (exam?.questions || []).reduce((acc, q) => acc + (Number(q.marks) || 0), 0);
}

function v9GetFontCss(fontId) {
  return V9_EXAM_FONTS.find((f) => f.id === fontId)?.css || "'Amiri', serif";
}

function renderExamPaperHtml(exam, isCompact = false) {
  if (!exam) return '';
  const accent = exam.accentColor || '#1e3a5f';
  const textClr = exam.textColor || '#0f172a';
  const softBg = v9HexToSoftRgba(accent, 0.08);
  const fontCss = v9GetFontCss(exam.fontFamily);
  const fSize = Math.max(11, (Number(exam.fontSize) || 16) - (isCompact ? 2 : 0));
  const lHeight = Number(exam.lineHeight) || 1.85;
  const totalMarks = v9GetExamTotalMarks(exam);
  const frameCls = `frame-${exam.frameStyle || 'double'}`;

  const qHtml = (exam.questions || [])
    .map((q, idx) => {
      const bodyLines = String(q.body || '').split('\n');
      const renderedBody = bodyLines
        .map((line) => {
          if (line.includes('||')) {
            const [sadr, ajuz] = line.split('||');
            return `
              <div class="v9-poetry-line">
                <div class="v9-poetry-hemistich">${escapeHTML((sadr || '').trim())}</div>
                <div class="v9-poetry-hemistich">${escapeHTML((ajuz || '').trim())}</div>
              </div>
            `;
          }
          if (!line.trim()) return '<div style="height:4px;"></div>';
          return `<div>${escapeHTML(line)}</div>`;
        })
        .join('');

      const imgHtml = q.imageDataUrl
        ? `<img src="${q.imageDataUrl}" alt="صورة السؤال ${idx + 1}" class="v9-exam-q-img" style="width:${Math.min(100, Math.max(20, Number(q.imageWidth) || 60))}%;" />`
        : '';

      return `
        <div class="v9-exam-q-block" style="${isCompact ? 'margin-bottom:8px;' : ''}">
          <div class="v9-exam-q-title-line">
            <div>
              <span class="v9-exam-q-num">س${idx + 1}/</span>
              <span style="font-weight:800;">${escapeHTML(q.title || '')}</span>
            </div>
            ${Number(q.marks) > 0 ? `<span class="v9-exam-q-mark">(${q.marks} درجة)</span>` : ''}
          </div>
          ${q.body ? `<div class="v9-exam-q-body">${renderedBody}</div>` : ''}
          ${imgHtml}
        </div>
      `;
    })
    .join('');

  return `
    <div class="v9-exam-paper ${frameCls}" style="--exam-accent:${escapeHTML(accent)}; --exam-accent-soft:${softBg}; font-family:${fontCss}; font-size:${fSize}px; line-height:${lHeight}; color:${escapeHTML(textClr)}; ${isCompact ? 'padding:12px 14px;' : ''}">
      ${exam.watermark ? `<div class="v9-exam-watermark">${escapeHTML(exam.schoolName || exam.teacherName || 'الأستاذ عامر عبدالله')}</div>` : ''}

      <div class="v9-exam-header" style="${isCompact ? 'padding-bottom:6px; margin-bottom:8px;' : ''}">
        <div style="font-size:0.86em; font-weight:800; line-height:1.5;">
          <div style="color:${escapeHTML(accent)};">${escapeHTML(exam.ministryLine || 'جمهورية العراق — وزارة التربية')}</div>
          <div>${escapeHTML(exam.schoolName || '')}</div>
          <div>المادة: ${escapeHTML(exam.subject || '')}</div>
        </div>
        <div style="text-align:center;">
          ${exam.logoDataUrl ? `<img src="${exam.logoDataUrl}" alt="شعار" class="v9-exam-logo" />` : `<div style="font-size:0.95em; font-weight:800; color:${escapeHTML(accent)};">بسم الله الرحمن الرحيم</div>`}
          <div style="font-size:1.02em; font-weight:800; color:${escapeHTML(accent)}; margin-top:2px;">${escapeHTML(exam.title || '')}</div>
        </div>
        <div style="text-align:left; font-size:0.84em; font-weight:700; line-height:1.5;">
          <div>الصف: ${escapeHTML(exam.className || '')}</div>
          <div>الوقت: ${escapeHTML(exam.duration || '')}</div>
          <div>التاريخ: ${escapeHTML(exam.examDate || '')}</div>
        </div>
      </div>

      ${exam.note ? `<div class="v9-exam-note-strip">${escapeHTML(exam.note)}</div>` : ''}

      <div style="position:relative; z-index:1;">
        ${qHtml || '<div style="text-align:center; opacity:0.6; padding:16px;">أضف أسئلة لتظهر هنا...</div>'}
      </div>

      <div class="v9-exam-footer" style="${isCompact ? 'margin-top:8px; padding-top:5px;' : ''}">
        <span>مع تمنياتنا لكم بالنجاح والتوفيق</span>
        <span>المجموع الكلي: (${totalMarks}) درجة</span>
        <span>مدرس المادة: ${escapeHTML(exam.teacherName || '')}</span>
      </div>
    </div>
  `;
}

function v9RefreshExamLivePreview() {
  const exam = v9EnsureExams();
  const prev = document.getElementById('v9-exam-live-preview');
  if (prev) prev.innerHTML = renderExamPaperHtml(exam, false);
  const totalEl = document.getElementById('v9-exam-total-marks');
  if (totalEl) totalEl.textContent = `المجموع الكلي: ${v9GetExamTotalMarks(exam)} درجة`;
}

function renderExamsViewV9() {
  const el = document.getElementById('view-exams');
  if (!el) return;
  const exam = v9EnsureExams();
  const totalMarks = v9GetExamTotalMarks(exam);

  el.innerHTML = `
    ${renderModuleHeaderHtml(
      'الأسئلة الامتحانية',
      'كتابة وتصميم وتصدير وطباعة الأسئلة بالخطوط والألوان والصور',
      `<span class="v8-year-pill" id="v9-exam-total-marks">المجموع الكلي: ${totalMarks} درجة</span>`
    )}

    <!-- Saved Exams Selector & Management -->
    <div class="selector-bar" style="margin-bottom:10px;">
      <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; margin-bottom:8px;">
        <select class="select" style="flex:1; min-width:170px; height:36px;" onchange="v9ActiveExamId=this.value; renderExamsViewV9()">
          ${state.exams.map((ex) => `<option value="${ex.id}" ${ex.id === exam.id ? 'selected' : ''}>📝 ${escapeHTML(ex.title || 'ورقة بدون عنوان')}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-xs btn-primary" onclick="createNewExam()">+ ورقة جديدة</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="duplicateCurrentExam()">📋 نسخ</button>
        ${state.exams.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" onclick="deleteCurrentExam()">🗑</button>` : ''}
      </div>

      <!-- Export & Print Quick Bar -->
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:6px;">
        <button type="button" class="btn btn-xs btn-primary" onclick="printExamPaper(false)">🖨 طباعة A4 كاملة</button>
        <button type="button" class="btn btn-xs btn-gold" onclick="printExamPaper(true)">✂️ طباعة اقتصادية (نسختان بصفحة)</button>
        <button type="button" class="btn btn-xs btn-emerald" onclick="exportExamPng()">🖼 تصدير صورة PNG</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="exportExamWordDoc()">📄 تصدير Word (.doc)</button>
      </div>
      <button type="button" class="btn btn-xs btn-secondary btn-block" style="margin-top:6px;" onclick="shareExamWhatsApp()">💬 مشاركة نص الأسئلة عبر واتساب</button>
    </div>

    <!-- 3-Tab Sub-Navigation inside Exam Studio -->
    <div class="v8-filter-chips" style="margin-bottom:10px;">
      <button type="button" class="v8-chip ${v9ExamTab === 'questions' ? 'active' : ''}" onclick="v9ExamTab='questions'; renderExamsViewV9()">✏️ الترويسة والأسئلة (${exam.questions.length})</button>
      <button type="button" class="v8-chip ${v9ExamTab === 'style' ? 'active' : ''}" onclick="v9ExamTab='style'; renderExamsViewV9()">🎨 الخطوط والألوان والإطار</button>
      <button type="button" class="v8-chip ${v9ExamTab === 'preview' ? 'active' : ''}" onclick="v9ExamTab='preview'; renderExamsViewV9()">👁 معاينة الورقة كاملة</button>
    </div>

    ${
      v9ExamTab === 'questions'
        ? `
      <!-- Header Info Editor -->
      <div class="v8-settings-group">
        <h3 class="v8-settings-group-title">🏛 ترويسة ورقة الامتحان الرسمية</h3>
        <div class="form-group">
          <label class="form-label">عنوان الامتحان</label>
          <input class="input" value="${escapeHTML(exam.title)}" oninput="updateExamField('title', this.value)" placeholder="مثال: أسئلة الشهر الأول — الفصل الأول" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">الوزارة / المديرية</label>
            <input class="input" value="${escapeHTML(exam.ministryLine)}" oninput="updateExamField('ministryLine', this.value)" />
          </div>
          <div class="form-group">
            <label class="form-label">اسم المدرسة</label>
            <input class="input" value="${escapeHTML(exam.schoolName)}" oninput="updateExamField('schoolName', this.value)" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">الصف الدراسي</label>
            <input class="input" value="${escapeHTML(exam.className)}" oninput="updateExamField('className', this.value)" />
          </div>
          <div class="form-group">
            <label class="form-label">المادة</label>
            <input class="input" value="${escapeHTML(exam.subject)}" oninput="updateExamField('subject', this.value)" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">الوقت المخصص</label>
            <input class="input" value="${escapeHTML(exam.duration)}" oninput="updateExamField('duration', this.value)" />
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ</label>
            <input type="date" class="input" value="${escapeHTML(exam.examDate)}" onchange="updateExamField('examDate', this.value)" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">مدرس المادة</label>
            <input class="input" value="${escapeHTML(exam.teacherName)}" oninput="updateExamField('teacherName', this.value)" />
          </div>
          <div class="form-group">
            <label class="form-label">شعار المدرسة / الترويسة (صورة)</label>
            <div style="display:flex; gap:6px; align-items:center;">
              <label class="btn btn-xs btn-secondary" style="cursor:pointer;">
                🖼 ${exam.logoDataUrl ? 'تغيير الشعار' : 'رفع شعار'}
                <input type="file" accept="image/*" hidden onchange="handleExamLogoUpload(event)" />
              </label>
              ${exam.logoDataUrl ? `<button type="button" class="btn btn-xs btn-danger" onclick="updateExamField('logoDataUrl', '', true)">حذف</button>` : ''}
            </div>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">ملاحظة أعلى الأسئلة</label>
          <input class="input" value="${escapeHTML(exam.note)}" oninput="updateExamField('note', this.value)" />
        </div>
      </div>

      <!-- Questions Editor List -->
      <div style="display:flex; align-items:center; justify-content:space-between; margin:12px 2px 8px; flex-wrap:wrap; gap:6px;">
        <h3 style="margin:0; font-size:0.92rem; font-weight:800; color:var(--primary);">📝 الأسئلة (${exam.questions.length})</h3>
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-primary" onclick="addExamQuestion('normal')">+ سؤال عادي</button>
          <button type="button" class="btn btn-xs btn-gold" onclick="addExamQuestion('poetry')">+ بيت شعري (صدر || عجز)</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="addExamQuestion('mcq')">+ اختيارات</button>
        </div>
      </div>

      ${exam.questions
        .map(
          (q, idx) => `
        <div class="v9-exam-q-editor">
          <div class="v9-exam-q-head">
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="badge badge-pass">س${idx + 1}</span>
              <input
                type="number"
                min="0"
                max="100"
                class="input"
                style="width:74px; height:30px; padding:2px 6px; text-align:center;"
                value="${Number(q.marks) || 0}"
                oninput="updateExamQuestion('${q.id}', 'marks', Number(this.value) || 0)"
                aria-label="درجة السؤال"
              />
              <span class="item-meta">درجة</span>
            </div>
            <div style="display:flex; gap:4px;">
              <button type="button" class="btn btn-xs btn-secondary" onclick="moveExamQuestion('${q.id}', -1)" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="moveExamQuestion('${q.id}', 1)" ${idx === exam.questions.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="btn btn-xs btn-danger" onclick="deleteExamQuestion('${q.id}')">🗑</button>
            </div>
          </div>

          <div class="form-group" style="margin-bottom:7px;">
            <input
              class="input"
              placeholder="رأس السؤال (مثال: استخرج الفاعل وبيّن علامة رفعه...)"
              value="${escapeHTML(q.title)}"
              oninput="updateExamQuestion('${q.id}', 'title', this.value)"
            />
          </div>
          <div class="form-group" style="margin-bottom:7px;">
            <textarea
              id="exq-body-${q.id}"
              class="textarea"
              rows="3"
              placeholder="تفاصيل الفروع أو الأبيات الشعرية — لكتابة بيت شعري بعمودين افصل بين الشطرين بـ ||"
              oninput="updateExamQuestion('${q.id}', 'body', this.value)"
            >${escapeHTML(q.body)}</textarea>
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:5px;">
              <button type="button" class="btn btn-xs btn-secondary" onclick="v9InsertSnippet('${q.id}', ' || ')">+ شطر شعر ||</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="v9InsertSnippet('${q.id}', '﴿ ﴾')">﴿ آية ﴾</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="v9InsertSnippet('${q.id}', '\\nأ) ')">أ)</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="v9InsertSnippet('${q.id}', '\\nب) ')">ب)</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="v9InsertSnippet('${q.id}', ' ________ ')">فراغ ___</button>
            </div>
          </div>

          <!-- Per-question Image Attachment -->
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding-top:6px; border-top:1px dashed var(--border);">
            <div style="display:flex; align-items:center; gap:6px;">
              <label class="btn btn-xs btn-secondary" style="cursor:pointer;">
                🖼 ${q.imageDataUrl ? 'تغيير صورة السؤال' : 'إضافة صورة للسؤال'}
                <input type="file" accept="image/*" hidden onchange="handleQuestionImageUpload('${q.id}', event)" />
              </label>
              ${q.imageDataUrl ? `<button type="button" class="btn btn-xs btn-danger" onclick="updateExamQuestion('${q.id}', 'imageDataUrl', '', true)">حذف الصورة</button>` : ''}
            </div>
            ${
              q.imageDataUrl
                ? `
              <div style="display:flex; align-items:center; gap:6px; font-size:0.74rem;">
                <span>عرض الصورة:</span>
                <input type="range" min="25" max="100" value="${Number(q.imageWidth) || 60}" oninput="updateExamQuestion('${q.id}', 'imageWidth', Number(this.value))" />
                <span>${Number(q.imageWidth) || 60}%</span>
              </div>
            `
                : ''
            }
          </div>
          ${q.imageDataUrl ? `<img src="${q.imageDataUrl}" alt="معاينة" style="max-height:90px; border-radius:8px; margin-top:7px; border:1px solid var(--border);" />` : ''}
        </div>
      `
        )
        .join('')}
    `
        : v9ExamTab === 'style'
          ? `
      <!-- Styling Controls: Fonts, Colors, Sizes, Frame, Watermark -->
      <div class="v8-settings-group">
        <h3 class="v8-settings-group-title">🖋 الخط العربي والحجم</h3>
        <div class="form-group">
          <label class="form-label">نوع الخط</label>
          <select class="select" onchange="updateExamField('fontFamily', this.value, true)">
            ${V9_EXAM_FONTS.map((f) => `<option value="${f.id}" ${exam.fontFamily === f.id ? 'selected' : ''}>${escapeHTML(f.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">حجم الخط: <strong id="v9-fsize-lbl">${exam.fontSize || 16}px</strong></label>
            <input type="range" min="12" max="22" step="1" value="${exam.fontSize || 16}" style="width:100%;" oninput="document.getElementById('v9-fsize-lbl').textContent=this.value+'px'; updateExamField('fontSize', Number(this.value))" />
          </div>
          <div class="form-group">
            <label class="form-label">تباعد الأسطر: <strong id="v9-lheight-lbl">${exam.lineHeight || 1.85}</strong></label>
            <input type="range" min="1.4" max="2.3" step="0.05" value="${exam.lineHeight || 1.85}" style="width:100%;" oninput="document.getElementById('v9-lheight-lbl').textContent=this.value; updateExamField('lineHeight', Number(this.value))" />
          </div>
        </div>
      </div>

      <div class="v8-settings-group">
        <h3 class="v8-settings-group-title">🎨 الألوان والإطار والعلامة المائية</h3>
        <div class="form-group">
          <label class="form-label">لون الإطار والعناوين والأرقام</label>
          <div class="v9-swatch-row">
            ${V9_ACCENT_SWATCHES.map(
              (sw) => `<button type="button" class="v9-swatch ${exam.accentColor === sw.hex ? 'active' : ''}" style="background:${sw.hex};" title="${sw.name}" onclick="updateExamField('accentColor', '${sw.hex}', true)"></button>`
            ).join('')}
            <input type="color" value="${escapeHTML(exam.accentColor || '#1e3a5f')}" onchange="updateExamField('accentColor', this.value, true)" style="width:34px; height:30px; border:none; background:none; cursor:pointer;" title="اختيار لون مخصص" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">لون نص الأسئلة</label>
          <div class="v9-swatch-row">
            ${V9_TEXT_SWATCHES.map(
              (sw) => `<button type="button" class="v9-swatch ${exam.textColor === sw.hex ? 'active' : ''}" style="background:${sw.hex};" title="${sw.name}" onclick="updateExamField('textColor', '${sw.hex}', true)"></button>`
            ).join('')}
            <input type="color" value="${escapeHTML(exam.textColor || '#0f172a')}" onchange="updateExamField('textColor', this.value, true)" style="width:34px; height:30px; border:none; background:none; cursor:pointer;" title="لون نص مخصص" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">شكل إطار الورقة</label>
          <div class="v9-round-grid" style="margin-bottom:0;">
            ${V9_EXAM_FRAMES.map(
              (fr) => `
              <button type="button" class="v9-round-card ${exam.frameStyle === fr.id ? 'active' : ''}" onclick="updateExamField('frameStyle', '${fr.id}', true)">
                <div class="v9-round-title">${escapeHTML(fr.label)}</div>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="v8-toggle-row" style="margin-top:8px;">
          <div>
            <div style="font-weight:800; font-size:0.84rem;">العلامة المائية الخلفية</div>
            <div class="item-meta">إظهار اسم المدرسة بشفافية خفيفة خلف الأسئلة</div>
          </div>
          <button type="button" class="btn btn-xs ${exam.watermark ? 'btn-emerald' : 'btn-secondary'}" onclick="updateExamField('watermark', ${!exam.watermark}, true)">
            ${exam.watermark ? '✓ مفعّلة' : 'مطفأة'}
          </button>
        </div>
      </div>
    `
          : ''
    }

    <!-- Live WYSIWYG Exam Paper Preview -->
    <div style="margin-top:12px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin:0 2px 7px;">
        <strong style="font-size:0.86rem; color:var(--primary);">👁 معاينة ورقة الأسئلة المباشرة (A4)</strong>
        <button type="button" class="btn btn-xs btn-primary" onclick="printExamPaper(false)">🖨 طباعة الآن</button>
      </div>
      <div id="v9-exam-live-preview">
        ${renderExamPaperHtml(exam, false)}
      </div>
    </div>
  `;
}

function createNewExam() {
  const num = (state.exams?.length || 0) + 1;
  const fresh = v9MakeBlankExam(`أسئلة امتحان جديدة (${num})`);
  state.exams.unshift(fresh);
  v9ActiveExamId = fresh.id;
  v9ExamTab = 'questions';
  saveState();
  showToast('تم إنشاء ورقة أسئلة جديدة ✓', 'success');
  renderExamsViewV9();
}

function duplicateCurrentExam() {
  const cur = v9EnsureExams();
  const clone = JSON.parse(JSON.stringify(cur));
  clone.id = uid('ex');
  clone.title = `${cur.title || 'ورقة أسئلة'} (نسخة)`;
  clone.questions = (clone.questions || []).map((q) => ({ ...q, id: uid('q') }));
  state.exams.unshift(clone);
  v9ActiveExamId = clone.id;
  saveState();
  showToast('تم استنساخ ورقة الأسئلة ✓', 'success');
  renderExamsViewV9();
}

function deleteCurrentExam() {
  if ((state.exams || []).length <= 1) return;
  const cur = v9EnsureExams();
  if (!confirm(`هل تريد حذف "${cur.title}" نهائياً؟`)) return;
  state.exams = state.exams.filter((ex) => ex.id !== cur.id);
  v9ActiveExamId = state.exams[0]?.id || '';
  saveState();
  showToast('تم حذف ورقة الأسئلة', 'default');
  renderExamsViewV9();
}

function updateExamField(field, value, rerenderAll = false) {
  const exam = v9EnsureExams();
  exam[field] = value;
  saveState();
  if (rerenderAll) renderExamsViewV9();
  else v9RefreshExamLivePreview();
}

async function handleExamLogoUpload(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await v9ResizeImageFile(file, 240, 0.85, true);
    updateExamField('logoDataUrl', dataUrl, true);
    showToast('تم رفع شعار الترويسة بنجاح ✓', 'success');
  } catch (err) {
    showToast(err?.message || 'تعذر رفع الشعار', 'error');
  }
}

function addExamQuestion(type = 'normal') {
  const exam = v9EnsureExams();
  let newQ = {
    id: uid('q'),
    type,
    title: 'اكتب منطوق السؤال هنا...',
    body: '',
    marks: 10,
    imageDataUrl: '',
    imageWidth: 60
  };
  if (type === 'poetry') {
    newQ.title = 'اقرأ البيت الشعري الآتي ثم أجب عما يليه:';
    newQ.body = 'صدر البيت الشعري هنا || عجز البيت الشعري هنا\nأ) من قائل البيت؟ وما مناسبته؟\nب) أعرب ما تحته خط.';
    newQ.marks = 15;
  } else if (type === 'mcq') {
    newQ.title = 'اختر الإجابة الصحيحة من بين الأقواس لما يأتي:';
    newQ.body = '1. .......................... ( أ / ب / ج )\n2. .......................... ( أ / ب / ج )';
    newQ.marks = 10;
  }
  exam.questions.push(newQ);
  saveState();
  renderExamsViewV9();
}

function updateExamQuestion(qId, field, value, rerenderAll = false) {
  const exam = v9EnsureExams();
  const q = exam.questions.find((x) => x.id === qId);
  if (!q) return;
  q[field] = value;
  saveState();
  if (rerenderAll) renderExamsViewV9();
  else v9RefreshExamLivePreview();
}

function v9InsertSnippet(qId, snippet) {
  const ta = document.getElementById(`exq-body-${qId}`);
  const exam = v9EnsureExams();
  const q = exam.questions.find((x) => x.id === qId);
  if (!q) return;
  if (ta) {
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const nextVal = ta.value.slice(0, start) + snippet + ta.value.slice(end);
    ta.value = nextVal;
    q.body = nextVal;
    ta.focus();
    const pos = start + snippet.length;
    try { ta.setSelectionRange(pos, pos); } catch {}
  } else {
    q.body = (q.body || '') + snippet;
  }
  saveState();
  v9RefreshExamLivePreview();
}

function moveExamQuestion(qId, dir) {
  const exam = v9EnsureExams();
  const idx = exam.questions.findIndex((x) => x.id === qId);
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= exam.questions.length) return;
  const [item] = exam.questions.splice(idx, 1);
  exam.questions.splice(target, 0, item);
  saveState();
  renderExamsViewV9();
}

function deleteExamQuestion(qId) {
  const exam = v9EnsureExams();
  exam.questions = exam.questions.filter((x) => x.id !== qId);
  saveState();
  renderExamsViewV9();
}

async function handleQuestionImageUpload(qId, event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await v9ResizeImageFile(file, 880, 0.82, false);
    updateExamQuestion(qId, 'imageDataUrl', dataUrl, true);
    showToast('تمت إضافة الصورة إلى السؤال بنجاح ✓', 'success');
  } catch (err) {
    showToast(err?.message || 'تعذر معالجة الصورة', 'error');
  }
}

function printExamPaper(twoUp = false) {
  const exam = v9EnsureExams();
  if (twoUp) {
    const single = renderExamPaperHtml(exam, true);
    triggerOfficialPrint(`
      <div class="v9-exam-two-up">
        ${single}
        <div class="v9-exam-cut-line"><span>✂️ قص من هنا ✂️</span></div>
        ${single}
      </div>
    `);
  } else {
    triggerOfficialPrint(renderExamPaperHtml(exam, false));
  }
}

function exportExamWordDoc() {
  const exam = v9EnsureExams();
  const accent = exam.accentColor || '#1e3a5f';
  const textClr = exam.textColor || '#0f172a';
  const fontCss = v9GetFontCss(exam.fontFamily);
  const totalMarks = v9GetExamTotalMarks(exam);

  const qBlocks = (exam.questions || [])
    .map((q, idx) => {
      const linesHtml = String(q.body || '')
        .split('\n')
        .map((line) => {
          if (line.includes('||')) {
            const [sadr, ajuz] = line.split('||');
            return `<table style="width:100%; border-collapse:collapse; margin:4px 0;"><tr><td style="width:50%; text-align:center; font-weight:bold; padding:3px;">${escapeHTML((sadr || '').trim())}</td><td style="width:50%; text-align:center; font-weight:bold; padding:3px;">${escapeHTML((ajuz || '').trim())}</td></tr></table>`;
          }
          return line.trim() ? `<div style="margin:2px 0;">${escapeHTML(line)}</div>` : '<br/>';
        })
        .join('');
      const imgTag = q.imageDataUrl
        ? `<div style="text-align:center; margin:8px 0;"><img src="${q.imageDataUrl}" style="max-width:${Number(q.imageWidth) || 60}%; height:auto;" /></div>`
        : '';
      return `
        <div style="margin-bottom:14px;">
          <table style="width:100%; border-collapse:collapse;">
            <tr>
              <td style="font-weight:bold; color:${escapeHTML(textClr)};"><span style="color:${escapeHTML(accent)};">س${idx + 1}/</span> ${escapeHTML(q.title || '')}</td>
              <td style="text-align:left; font-weight:bold; color:${escapeHTML(accent)}; white-space:nowrap;">${Number(q.marks) > 0 ? `(${q.marks} درجة)` : ''}</td>
            </tr>
          </table>
          <div style="padding-right:12px;">${linesHtml}</div>
          ${imgTag}
        </div>
      `;
    })
    .join('');

  const borderCss = exam.frameStyle === 'none' ? 'none' : exam.frameStyle === 'simple' ? `2px solid ${accent}` : `4px double ${accent}`;

  const docHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="ar" dir="rtl">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHTML(exam.title || 'أسئلة امتحانية')}</title>
      <style>
        body { font-family: ${fontCss}; font-size: ${exam.fontSize || 16}px; line-height: ${exam.lineHeight || 1.85}; color: ${escapeHTML(textClr)}; direction: rtl; text-align: right; }
      </style>
    </head>
    <body>
      <div style="border:${borderCss}; padding:18px;">
        <table style="width:100%; border-bottom:2px solid ${escapeHTML(accent)}; padding-bottom:8px; margin-bottom:12px;">
          <tr>
            <td style="width:35%; font-weight:bold; vertical-align:top;">
              <div style="color:${escapeHTML(accent)};">${escapeHTML(exam.ministryLine)}</div>
              <div>${escapeHTML(exam.schoolName)}</div>
              <div>المادة: ${escapeHTML(exam.subject)}</div>
            </td>
            <td style="width:30%; text-align:center; vertical-align:middle;">
              ${exam.logoDataUrl ? `<img src="${exam.logoDataUrl}" width="56" /><br/>` : ''}
              <strong style="color:${escapeHTML(accent)};">${escapeHTML(exam.title)}</strong>
            </td>
            <td style="width:35%; text-align:left; font-weight:bold; vertical-align:top;">
              <div>الصف: ${escapeHTML(exam.className)}</div>
              <div>الوقت: ${escapeHTML(exam.duration)}</div>
              <div>التاريخ: ${escapeHTML(exam.examDate)}</div>
            </td>
          </tr>
        </table>
        ${exam.note ? `<div style="background:#f1f5f9; border-right:4px solid ${escapeHTML(accent)}; padding:6px 10px; font-weight:bold; margin-bottom:12px;">${escapeHTML(exam.note)}</div>` : ''}
        ${qBlocks}
        <table style="width:100%; border-top:1px dashed ${escapeHTML(accent)}; margin-top:16px; padding-top:8px; font-weight:bold;">
          <tr>
            <td>مع تمنياتنا لكم بالنجاح والتوفيق</td>
            <td style="text-align:center;">المجموع الكلي: (${totalMarks}) درجة</td>
            <td style="text-align:left;">مدرس المادة: ${escapeHTML(exam.teacherName)}</td>
          </tr>
        </table>
      </div>
    </body>
    </html>
  `;

  const blob = new Blob(['\uFEFF', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(exam.title || 'أسئلة_امتحانية').replace(/[^\u0600-\u06FF\w\s-]/g, '')}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('تم تصدير ملف Word (.doc) للأسئلة بنجاح ✓', 'success');
}

async function renderExamPaperCanvasDataUrl(exam) {
  const W = 1240;
  const pad = 74;
  const contentW = W - pad * 2;
  const accent = exam.accentColor || '#1e3a5f';
  const textClr = exam.textColor || '#0f172a';
  const fontName = exam.fontFamily === 'serif' ? 'Georgia, serif' : `${exam.fontFamily || 'Amiri'}, Cairo, sans-serif`;
  const scale = 1.65;
  const baseFontPx = Math.round((Number(exam.fontSize) || 16) * scale);
  const lineStep = Math.round(baseFontPx * (Number(exam.lineHeight) || 1.8));

  // Preload logo + question images
  const logoImg = await v9LoadImage(exam.logoDataUrl);
  const qImages = await Promise.all((exam.questions || []).map((q) => v9LoadImage(q.imageDataUrl)));

  // Measure height using an offscreen context
  const mCanvas = document.createElement('canvas');
  const mg = mCanvas.getContext('2d');
  mg.direction = 'rtl';

  let estY = pad + 170; // header
  if (exam.note) {
    mg.font = `bold ${Math.round(baseFontPx * 0.9)}px ${fontName}`;
    const noteLines = v9WrapCanvasLines(mg, exam.note, contentW - 36);
    estY += noteLines.length * Math.round(lineStep * 0.88) + 36;
  }

  const layoutItems = (exam.questions || []).map((q, idx) => {
    mg.font = `bold ${baseFontPx}px ${fontName}`;
    const titleLines = v9WrapCanvasLines(mg, `س${idx + 1}/ ${q.title || ''}`, contentW - 170);
    mg.font = `600 ${Math.round(baseFontPx * 0.95)}px ${fontName}`;
    const parsedBody = [];
    String(q.body || '').split('\n').forEach((rawLine) => {
      if (rawLine.includes('||')) {
        const [sadr, ajuz] = rawLine.split('||');
        parsedBody.push({ type: 'poetry', sadr: (sadr || '').trim(), ajuz: (ajuz || '').trim() });
      } else if (!rawLine.trim()) {
        parsedBody.push({ type: 'spacer' });
      } else {
        v9WrapCanvasLines(mg, rawLine, contentW - 36).forEach((wl) => parsedBody.push({ type: 'line', text: wl }));
      }
    });

    let imgDrawW = 0;
    let imgDrawH = 0;
    const imgObj = qImages[idx];
    if (imgObj && imgObj.width > 0) {
      const pct = Math.min(100, Math.max(20, Number(q.imageWidth) || 60)) / 100;
      imgDrawW = Math.round(contentW * pct);
      imgDrawH = Math.min(460, Math.round((imgObj.height / imgObj.width) * imgDrawW));
      imgDrawW = Math.round((imgObj.width / imgObj.height) * imgDrawH);
    }

    estY += titleLines.length * lineStep + 10;
    parsedBody.forEach((b) => {
      estY += b.type === 'spacer' ? 14 : lineStep;
    });
    if (imgDrawH > 0) estY += imgDrawH + 26;
    estY += 22;

    return { q, idx, titleLines, parsedBody, imgObj, imgDrawW, imgDrawH };
  });

  const H = Math.max(1754, estY + 130); // At least full A4 ratio at 150 DPI
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);

  // Frame border
  if (exam.frameStyle !== 'none') {
    g.strokeStyle = accent;
    if (exam.frameStyle === 'simple') {
      g.lineWidth = 4;
      g.strokeRect(28, 28, W - 56, H - 56);
    } else if (exam.frameStyle === 'ornate') {
      g.lineWidth = 8;
      g.strokeRect(24, 24, W - 48, H - 48);
      g.lineWidth = 2.5;
      g.strokeRect(38, 38, W - 76, H - 76);
    } else {
      // double
      g.lineWidth = 5;
      g.strokeRect(26, 26, W - 52, H - 52);
      g.lineWidth = 2;
      g.strokeRect(38, 38, W - 76, H - 76);
    }
  }

  // Subtle watermark
  if (exam.watermark) {
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate((-26 * Math.PI) / 180);
    g.fillStyle = v9HexToSoftRgba(accent, 0.06);
    g.font = `bold 86px ${fontName}`;
    g.textAlign = 'center';
    g.fillText(exam.schoolName || exam.teacherName || 'الأستاذ عامر عبدالله', 0, 0);
    g.restore();
  }

  // Header
  g.direction = 'rtl';
  g.textBaseline = 'top';
  let curY = pad;
  g.fillStyle = accent;
  g.font = `bold 24px ${fontName}`;
  g.textAlign = 'right';
  g.fillText(exam.ministryLine || 'جمهورية العراق — وزارة التربية', W - pad, curY);
  g.fillStyle = textClr;
  g.fillText(exam.schoolName || '', W - pad, curY + 34);
  g.fillText(`المادة: ${exam.subject || ''}`, W - pad, curY + 68);

  g.textAlign = 'left';
  g.fillText(`الصف: ${exam.className || ''}`, pad, curY);
  g.fillText(`الوقت: ${exam.duration || ''}`, pad, curY + 34);
  g.fillText(`التاريخ: ${exam.examDate || ''}`, pad, curY + 68);

  // Center logo & title
  g.textAlign = 'center';
  if (logoImg) {
    const lSize = 74;
    g.drawImage(logoImg, W / 2 - lSize / 2, curY - 6, lSize, lSize);
    g.fillStyle = accent;
    g.font = `bold 27px ${fontName}`;
    g.fillText(exam.title || '', W / 2, curY + 76);
  } else {
    g.fillStyle = accent;
    g.font = `bold 25px ${fontName}`;
    g.fillText('بسم الله الرحمن الرحيم', W / 2, curY + 8);
    g.font = `bold 29px ${fontName}`;
    g.fillText(exam.title || '', W / 2, curY + 54);
  }

  curY += 122;
  g.strokeStyle = accent;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(pad, curY);
  g.lineTo(W - pad, curY);
  g.stroke();
  curY += 22;

  // Note banner
  if (exam.note) {
    g.font = `bold ${Math.round(baseFontPx * 0.9)}px ${fontName}`;
    const noteLines = v9WrapCanvasLines(g, exam.note, contentW - 36);
    const boxH = noteLines.length * Math.round(lineStep * 0.88) + 22;
    g.fillStyle = v9HexToSoftRgba(accent, 0.09);
    g.fillRect(pad, curY, contentW, boxH);
    g.fillStyle = accent;
    g.fillRect(W - pad - 7, curY, 7, boxH);
    g.fillStyle = textClr;
    g.textAlign = 'right';
    noteLines.forEach((nl, i) => {
      g.fillText(nl, W - pad - 20, curY + 11 + i * Math.round(lineStep * 0.88));
    });
    curY += boxH + 22;
  }

  // Questions
  layoutItems.forEach((item) => {
    const { q, titleLines, parsedBody, imgObj, imgDrawW, imgDrawH } = item;
    g.font = `bold ${baseFontPx}px ${fontName}`;
    g.fillStyle = textClr;
    g.textAlign = 'right';
    titleLines.forEach((tl, li) => {
      g.fillText(tl, W - pad, curY);
      if (li === 0 && Number(q.marks) > 0) {
        g.textAlign = 'left';
        g.fillStyle = accent;
        g.font = `bold ${Math.round(baseFontPx * 0.85)}px ${fontName}`;
        g.fillText(`(${q.marks} درجة)`, pad, curY + 3);
        g.textAlign = 'right';
        g.fillStyle = textClr;
        g.font = `bold ${baseFontPx}px ${fontName}`;
      }
      curY += lineStep;
    });

    curY += 4;
    g.font = `600 ${Math.round(baseFontPx * 0.95)}px ${fontName}`;
    parsedBody.forEach((b) => {
      if (b.type === 'spacer') {
        curY += 14;
      } else if (b.type === 'poetry') {
        g.font = `bold ${Math.round(baseFontPx * 0.98)}px ${fontName}`;
        g.textAlign = 'center';
        g.fillText(b.sadr, W - pad - contentW * 0.25, curY);
        g.fillText(b.ajuz, pad + contentW * 0.25, curY);
        g.font = `600 ${Math.round(baseFontPx * 0.95)}px ${fontName}`;
        curY += lineStep;
      } else {
        g.textAlign = 'right';
        g.fillText(b.text, W - pad - 20, curY);
        curY += lineStep;
      }
    });

    if (imgObj && imgDrawW > 0 && imgDrawH > 0) {
      curY += 8;
      g.drawImage(imgObj, Math.round((W - imgDrawW) / 2), curY, imgDrawW, imgDrawH);
      curY += imgDrawH + 18;
    }
    curY += 20;
  });

  // Footer
  const footY = H - pad - 48;
  g.strokeStyle = accent;
  g.lineWidth = 2;
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(pad, footY);
  g.lineTo(W - pad, footY);
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = textClr;
  g.font = `bold 23px ${fontName}`;
  g.textAlign = 'right';
  g.fillText('مع تمنياتنا لكم بالنجاح والتوفيق', W - pad, footY + 14);
  g.textAlign = 'center';
  g.fillStyle = accent;
  g.fillText(`المجموع الكلي: (${v9GetExamTotalMarks(exam)}) درجة`, W / 2, footY + 14);
  g.textAlign = 'left';
  g.fillStyle = textClr;
  g.fillText(`مدرس المادة: ${exam.teacherName || ''}`, pad, footY + 14);

  return canvas.toDataURL('image/png');
}

async function exportExamPng() {
  const exam = v9EnsureExams();
  showToast('جاري تجهيز صورة ورقة الأسئلة بدقة عالية...', 'default');
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const dataUrl = await renderExamPaperCanvasDataUrl(exam);
    const fname = `${(exam.title || 'أسئلة_امتحانية').replace(/[^\u0600-\u06FF\w\s-]/g, '')}.png`;
    await v9SharePngDataUrl(dataUrl, fname, exam.title || 'ورقة أسئلة امتحانية');
  } catch (err) {
    console.error(err);
    showToast('تعذر تصدير الصورة — جرب الطباعة A4', 'error');
  }
}

function shareExamWhatsApp() {
  const exam = v9EnsureExams();
  const lines = [
    `📝 *${exam.title || 'أسئلة امتحانية'}*`,
    `🏫 ${exam.schoolName || ''} • الصف: ${exam.className || ''}`,
    `📖 المادة: ${exam.subject || ''} • الوقت: ${exam.duration || ''}`,
    `────────────────`
  ];
  if (exam.note) lines.push(exam.note, `────────────────`);
  (exam.questions || []).forEach((q, i) => {
    lines.push(`*س${i + 1}/* ${q.title || ''} ${Number(q.marks) > 0 ? `*(${q.marks} درجة)*` : ''}`);
    if (q.body) {
      lines.push(q.body.replace(/\s*\|\|\s*/g, '   ***   '));
    }
    lines.push('');
  });
  lines.push(`المجموع الكلي: (${v9GetExamTotalMarks(exam)}) درجة`, `مدرس المادة: ${exam.teacherName || ''}`);
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
  showToast('جاري فتح واتساب لمشاركة الأسئلة ✓', 'success');
}
