/* ==========================================================================
   محرّك استيراد الأسماء وتوزيع الدرجات من الصور والنصوص — الأستاذ عامر عبدالله
   يدعم:
   1. القراءة التلقائية المجانية داخل المتصفح (Tesseract.js عربي + إنجليزي)
   2. تحسين تباين الصورة تلقائياً عبر Canvas قبل القراءة
   3. القراءة بالذكاء الاصطناعي الاختياري (Gemini Vision) لخط اليد
   4. اللصق الذكي السريع من Google Lens / Live Text / واتساب / Excel
   ========================================================================== */

let ocrScriptPromise = null;
let ocrModalState = {
  tab: 'names', // 'names' | 'grades'
  classId: '',
  sectionId: '',
  columnId: '',
  gradeMode: 'auto', // 'auto' | 'name_grade' | 'sequential'
  scoreColIndex: 0,
  maxScoreCols: 1,
  images: [], // [{ id, name, origDataUrl, processedDataUrl, status: 'pending'|'reading'|'done'|'error', rawText: '' }]
  showQuickAddCol: false,
  quickColName: '',
  quickColMax: 10,
  quickColInclude: true,
  rawText: '',
  busy: false,
  progressPct: 0,
  progressMsg: '',
  extractedNames: [], // [{ text, checked, isDup }]
  extractedGrades: [] // [{ rawName, scores: [], selectedScore, studentId, confidence, checked }]
};

const OCR_FALLBACK_COL_PRESETS = [
  { name: 'الشهر الأول', max: 30 },
  { name: 'الشهر الثاني', max: 30 },
  { name: 'امتحان يومي', max: 10 },
  { name: 'الشفهي', max: 10 },
  { name: 'التحضير اليومي', max: 20 },
  { name: 'نصف السنة', max: 100 },
  { name: 'السعي السنوي', max: 100 }
];

function arabicDigitsToWestern(str) {
  const ar = '٠١٢٣٤٥٦٧٨٩';
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  return String(str || '').replace(/[٠-٩۰-۹]/g, (ch) => {
    const i1 = ar.indexOf(ch);
    if (i1 !== -1) return String(i1);
    const i2 = fa.indexOf(ch);
    return i2 !== -1 ? String(i2) : ch;
  });
}

function normalizeArabicName(str) {
  return arabicDigitsToWestern(str)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/[^\u0600-\u06FFa-zA-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function levenshteinDist(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function fuzzyMatchStudent(rawName, students) {
  const norm = normalizeArabicName(rawName);
  if (!norm || !Array.isArray(students) || students.length === 0) {
    return { student: null, confidence: 0 };
  }
  const tokens = norm.split(' ').filter((w) => w.length >= 2);
  let best = null;
  let bestScore = 0;

  students.forEach((s) => {
    const sNorm = normalizeArabicName(s.name);
    if (!sNorm) return;
    if (sNorm === norm) {
      best = s;
      bestScore = 100;
      return;
    }
    if (bestScore === 100) return;

    let score = 0;
    if (sNorm.includes(norm) || norm.includes(sNorm)) {
      score = Math.max(score, 86);
    }
    const sTokens = sNorm.split(' ').filter((w) => w.length >= 2);
    if (tokens.length && sTokens.length) {
      let matchedTokens = 0;
      tokens.forEach((tk) => {
        const hit = sTokens.some((stk) => stk === tk || (tk.length >= 3 && stk.length >= 3 && levenshteinDist(tk, stk) <= 1));
        if (hit) matchedTokens++;
      });
      const tokenRatio = matchedTokens / Math.max(tokens.length, sTokens.length);
      score = Math.max(score, Math.round(tokenRatio * 94));
    }
    const maxLen = Math.max(norm.length, sNorm.length);
    const levSim = Math.round(((maxLen - levenshteinDist(norm, sNorm)) / maxLen) * 100);
    score = Math.max(score, levSim);

    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  });

  if (bestScore >= 46) {
    return { student: best, confidence: bestScore };
  }
  return { student: null, confidence: bestScore };
}

const OCR_HEADER_STOPWORDS = new Set([
  'ت', 'الاسم', 'اسم', 'اسم الطالب', 'اسماء الطلاب', 'اسماء', 'التسلسل',
  'الصف', 'الشعبه', 'الشعبة', 'الدرجه', 'الدرجة', 'الدرجات', 'المجموع',
  'المعدل', 'النتيجه', 'النتيجة', 'الملاحظات', 'ملاحظات', 'السلوك',
  'الشهر الاول', 'الشهر الثاني', 'نصف السنه', 'نصف السنة', 'اليومي',
  'الغياب', 'المدرسه', 'المدرسة', 'الماده', 'المادة', 'السنه الدراسيه'
]);

function cleanExtractedStudentName(line) {
  let s = arabicDigitsToWestern(line || '').trim();
  if (!s) return '';
  // Remove leading serial numbers like "1-", "1.", "(1)", "1/", "01 "
  s = s.replace(/^[\s\(\[\{]*\d{1,3}[\s\)\]\}\-\.\:\/،,]+/, '').trim();
  // Remove trailing numbers / scores / punctuation
  s = s.replace(/[\s\-\|\/،,:;]+\d+(\.\d+)?(\s*[\-\|\/،,:;]\s*\d+(\.\d+)?)*\s*$/, '').trim();
  // Remove leftover symbols while preserving Arabic & Latin letters & spaces
  s = s.replace(/[^\u0600-\u06FFa-zA-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 3) return '';
  const norm = normalizeArabicName(s);
  if (OCR_HEADER_STOPWORDS.has(norm)) return '';
  return s;
}

function parseStudentNamesFromText(rawText, existingStudents = []) {
  const lines = String(rawText || '').split(/\r?\n/);
  const existingSet = new Set((existingStudents || []).map((s) => normalizeArabicName(s.name)));
  const seen = new Set();
  const out = [];

  lines.forEach((rawLine) => {
    const cleaned = cleanExtractedStudentName(rawLine);
    if (!cleaned) return;
    const norm = normalizeArabicName(cleaned);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    const isDup = existingSet.has(norm);
    out.push({
      text: cleaned,
      checked: !isDup,
      isDup
    });
  });

  return out;
}

function parseGradesFromText(rawText, sectionStudents = [], preferredMode = 'auto', scoreColIndex = 0) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => arabicDigitsToWestern(l).trim())
    .filter(Boolean);

  const parsedLines = lines.map((line) => {
    // Strip leading serial index like "1-" or "1." or "1)" when followed by name or another number
    let work = line;
    const hadSerialPrefix = /^\s*\d{1,3}\s*[\-\.\)\/،:]\s*/.test(work);
    if (hadSerialPrefix) {
      work = work.replace(/^\s*\d{1,3}\s*[\-\.\)\/،:]\s*/, '');
    }
    const numMatches = work.match(/\d+(?:\.\d+)?/g) || [];
    let nums = numMatches.map((x) => Number(x)).filter((n) => !Number.isNaN(n));
    // Extract Arabic/letter name portion
    const namePart = work
      .replace(/\d+(?:\.\d+)?/g, ' ')
      .replace(/[^\u0600-\u06FFa-zA-Z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const normName = normalizeArabicName(namePart);
    const hasName = namePart.length >= 3 && !OCR_HEADER_STOPWORDS.has(normName);

    // If no name & 2+ numbers and first looks like serial (1..60) without explicit punctuation (e.g. "1  85")
    if (!hasName && !hadSerialPrefix && nums.length === 2 && Number.isInteger(nums[0]) && nums[0] >= 1 && nums[0] <= sectionStudents.length + 5) {
      nums = [nums[1]];
    }
    return { line, namePart: hasName ? namePart : '', nums };
  });

  const rowsWithNums = parsedLines.filter((r) => r.nums.length > 0);
  const namedCount = rowsWithNums.filter((r) => r.namePart).length;
  const effectiveMode =
    preferredMode === 'sequential'
      ? 'sequential'
      : preferredMode === 'name_grade'
        ? 'name_grade'
        : namedCount >= Math.max(1, Math.ceil(rowsWithNums.length * 0.4))
          ? 'name_grade'
          : 'sequential';

  let maxCols = 1;
  rowsWithNums.forEach((r) => {
    if (r.nums.length > maxCols) maxCols = r.nums.length;
  });
  const colIdx = Math.min(Math.max(0, Number(scoreColIndex) || 0), Math.max(0, maxCols - 1));

  const usedStudentIds = new Set();
  const items = [];

  if (effectiveMode === 'sequential') {
    rowsWithNums.forEach((r, idx) => {
      const targetStu = sectionStudents[idx] || null;
      const val = r.nums[colIdx] !== undefined ? r.nums[colIdx] : r.nums[r.nums.length - 1];
      items.push({
        rawName: r.namePart || `التسلسل ${idx + 1}`,
        scores: r.nums,
        selectedScore: val,
        studentId: targetStu ? targetStu.id : '',
        confidence: targetStu ? 100 : 0,
        checked: Boolean(targetStu) && val !== undefined
      });
    });
  } else {
    rowsWithNums.forEach((r, idx) => {
      const val = r.nums[colIdx] !== undefined ? r.nums[colIdx] : r.nums[r.nums.length - 1];
      let match = r.namePart ? fuzzyMatchStudent(r.namePart, sectionStudents) : { student: null, confidence: 0 };
      // Avoid duplicate auto-assignment if another unmatched student exists
      if (match.student && usedStudentIds.has(match.student.id)) {
        const remaining = sectionStudents.filter((s) => !usedStudentIds.has(s.id));
        const alt = r.namePart ? fuzzyMatchStudent(r.namePart, remaining) : { student: null, confidence: 0 };
        if (alt.student && alt.confidence >= 55) match = alt;
      }
      if (!match.student && !r.namePart && sectionStudents[idx] && !usedStudentIds.has(sectionStudents[idx].id)) {
        match = { student: sectionStudents[idx], confidence: 65 };
      }
      if (match.student) usedStudentIds.add(match.student.id);

      items.push({
        rawName: r.namePart || `سطر ${idx + 1}`,
        scores: r.nums,
        selectedScore: val,
        studentId: match.student ? match.student.id : '',
        confidence: match.confidence || 0,
        checked: Boolean(match.student) && val !== undefined
      });
    });
  }

  return {
    effectiveMode,
    maxScoreCols: maxCols,
    items
  };
}

function preprocessImageForOcr(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const origDataUrl = reader.result;
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        try {
          // Upscale small photos, cap huge photos to keep mobile RAM fast
          const targetMaxW = 1900;
          const targetMinW = 1200;
          let scale = 1;
          if (img.width < targetMinW) scale = Math.min(2.2, targetMinW / Math.max(1, img.width));
          if (img.width * scale > targetMaxW) scale = targetMaxW / Math.max(1, img.width);

          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          // High-contrast grayscale stretch for crisp Arabic text & digits
          const imgData = ctx.getImageData(0, 0, w, h);
          const d = imgData.data;
          let minL = 255;
          let maxL = 0;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum < minL) minL = lum;
            if (lum > maxL) maxL = lum;
          }
          const span = Math.max(20, maxL - minL);
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            let stretched = ((lum - minL) / span) * 255;
            // Gentle contrast curve preserving Arabic dots/curves cleanly
            stretched = Math.min(255, Math.max(0, (stretched - 128) * 1.28 + 132));
            d[i] = d[i + 1] = d[i + 2] = stretched;
          }
          ctx.putImageData(imgData, 0, 0);

          const processedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
          resolve({ origDataUrl, processedDataUrl });
        } catch {
          resolve({ origDataUrl, processedDataUrl: origDataUrl });
        }
      };
      img.src = origDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function ensureTesseractSdk() {
  if (window.Tesseract && typeof window.Tesseract.recognize === 'function') {
    return Promise.resolve();
  }
  if (!ocrScriptPromise) {
    ocrScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        ocrScriptPromise = null;
        reject(new Error('تعذر تحميل محرّك القراءة من الإنترنت — يمكنك استخدام خيار اللصق الذكي أدناه'));
      };
      document.head.appendChild(s);
    });
  }
  return ocrScriptPromise;
}

async function runGeminiVisionOcr(base64DataUrl, mode, apiKey) {
  const cleanB64 = String(base64DataUrl || '').split(',')[1] || '';
  if (!cleanB64) throw new Error('لم يتم تحميل الصورة بعد');

  const prompt =
    mode === 'grades'
      ? 'اقرأ هذه الصورة التي تحتوي على درجات طلاب (ورقة مطبوعة أو بخط اليد). أخرج كل سطر بصيغة: الاسم الكامل - الدرجة (أو الدرجات مفصولة بمسافة). استخدم أرقاماً إنجليزية 0-9 فقط، وبدون أي شرح أو نص إضافي أو علامات markdown.'
      : 'اقرأ أسماء الطلاب فقط من هذه الصورة (ورقة مطبوعة أو بخط اليد). أخرج كل اسم طالب في سطر مستقل بدون أرقام تسلسلية وبدون عناوين الجدول وبدون أي شرح إضافي.';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: 'image/jpeg', data: cleanB64 } }
          ]
        }
      ]
    })
  });
  if (!res.ok) {
    throw new Error(`تعذر الاتصال بـ Gemini Vision (رمز ${res.status}) — تحقق من مفتاح API في الإعدادات`);
  }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
  if (!text.trim()) throw new Error('لم يتمكن الذكاء الاصطناعي من قراءة نص واضح في الصورة');
  return text.trim();
}

async function runBrowserTesseractOcr(imageDataUrl, onProgress) {
  await ensureTesseractSdk();
  const result = await window.Tesseract.recognize(imageDataUrl, 'ara+eng', {
    logger: (m) => {
      if (typeof onProgress !== 'function') return;
      const pct = Math.round((Number(m.progress) || 0) * 100);
      let label = 'جاري معالجة الصورة...';
      if (m.status === 'loading tesseract core') label = 'جاري تهيئة محرّك القراءة...';
      else if (m.status === 'loading language traineddata') label = 'جاري تحميل نموذج اللغة العربية (لأول مرة فقط)...';
      else if (m.status === 'recognizing text') label = 'جاري استخراج الأسماء والدرجات من الصورة...';
      onProgress(pct, label);
    }
  });
  return result?.data?.text || '';
}

/* ==========================================================================
   واجهة استوديو الاستيراد من الصور والنصوص
   ========================================================================== */
function openPhotoImportModal(initialTab = 'names', presetColId = '') {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  const cols = cls?.columns || [];

  ocrModalState = {
    tab: initialTab === 'grades' ? 'grades' : 'names',
    classId: cls?.id || '',
    sectionId: sec?.id || '',
    columnId: presetColId || cols[0]?.id || '',
    gradeMode: 'auto',
    scoreColIndex: 0,
    maxScoreCols: 1,
    images: [],
    showQuickAddCol: false,
    quickColName: '',
    quickColMax: 10,
    quickColInclude: true,
    rawText: '',
    busy: false,
    progressPct: 0,
    progressMsg: '',
    extractedNames: [],
    extractedGrades: []
  };

  renderPhotoImportModal();
}

function getOcrColPresets() {
  return typeof GRADE_COLUMN_PRESETS !== 'undefined' && Array.isArray(GRADE_COLUMN_PRESETS)
    ? GRADE_COLUMN_PRESETS
    : OCR_FALLBACK_COL_PRESETS;
}

function renderPhotoImportModal() {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId) || state.classes[0];
  if (cls && cls.id !== s.classId) {
    s.classId = cls.id;
    s.sectionId = cls.sections?.[0]?.id || '';
    s.columnId = cls.columns?.[0]?.id || '';
  }
  const sections = cls?.sections || [];
  const sec = sections.find((x) => x.id === s.sectionId) || sections[0];
  if (sec && sec.id !== s.sectionId) s.sectionId = sec.id;
  const cols = cls?.columns || [];
  if (cols.length && !cols.some((c) => c.id === s.columnId)) s.columnId = cols[0].id;
  const targetCol = cols.find((c) => c.id === s.columnId) || null;
  const secStudents = sec ? getSectionStudents(cls.id, sec.id) : [];

  const hasGeminiKey = Boolean(state.settings?.geminiApiKey?.trim());
  const imgCount = s.images.length;
  const quickPresets = getOcrColPresets().slice(0, 8);

  let reviewHtml = '';
  if (s.tab === 'names' && s.extractedNames.length > 0) {
    const selectedCount = s.extractedNames.filter((x) => x.checked && x.text.trim()).length;
    reviewHtml = `
      <div class="section-header" style="margin:10px 0 6px;">
        <strong style="font-size:0.82rem; color:var(--primary);">الأسماء المستخرجة للمراجعة (${s.extractedNames.length})</strong>
        <button type="button" class="btn btn-xs btn-secondary" onclick="ocrAddBlankNameRow()">+ إضافة سطر</button>
      </div>
      <div class="ocr-review-list">
        ${s.extractedNames
          .map(
            (item, idx) => `
          <div class="ocr-review-row">
            <input type="checkbox" ${item.checked ? 'checked' : ''} onchange="ocrModalState.extractedNames[${idx}].checked = this.checked; renderPhotoImportModal()" />
            <span class="gb-stu-num">${idx + 1}</span>
            <input type="text" class="input" style="height:32px; font-size:0.8rem;" value="${escapeHTML(item.text)}" oninput="ocrModalState.extractedNames[${idx}].text = this.value" />
            ${item.isDup ? '<span class="badge badge-gold">موجود</span>' : ''}
            <button type="button" class="btn btn-xs btn-danger" onclick="ocrModalState.extractedNames.splice(${idx}, 1); renderPhotoImportModal()">×</button>
          </div>
        `
          )
          .join('')}
      </div>
      <button type="button" class="btn btn-emerald btn-block" onclick="applyOcrImportedNames()" ${selectedCount === 0 ? 'disabled' : ''}>
        ✓ اعتماد وإضافة (${selectedCount}) طالب إلى ${escapeHTML(cls?.name || '')} - ${escapeHTML(sec?.name || '')}
      </button>
    `;
  } else if (s.tab === 'grades' && s.extractedGrades.length > 0) {
    const readyCount = s.extractedGrades.filter((x) => x.checked && x.studentId && x.selectedScore !== '' && !Number.isNaN(Number(x.selectedScore))).length;
    const colSelectorHtml =
      s.maxScoreCols > 1
        ? `
        <div class="form-group" style="margin-bottom:8px;">
          <label class="form-label">السطور تحتوي أكثر من درجة — اختر أي عمود رقمي تريد توزيعه:</label>
          <select class="select" onchange="ocrModalState.scoreColIndex = Number(this.value); ocrReParseCurrentText()">
            ${Array.from({ length: s.maxScoreCols }, (_, i) => `<option value="${i}" ${s.scoreColIndex === i ? 'selected' : ''}>عمود الدرجة رقم (${i + 1})</option>`).join('')}
          </select>
        </div>
      `
        : '';

    reviewHtml = `
      <div class="form-row" style="margin:8px 0;">
        <div>
          <label class="form-label">طريقة المطابقة</label>
          <select class="select" style="height:34px; font-size:0.78rem;" onchange="ocrModalState.gradeMode = this.value; ocrReParseCurrentText()">
            <option value="auto" ${s.gradeMode === 'auto' ? 'selected' : ''}>تلقائي ذكي</option>
            <option value="name_grade" ${s.gradeMode === 'name_grade' ? 'selected' : ''}>مطابقة بالاسم العربي</option>
            <option value="sequential" ${s.gradeMode === 'sequential' ? 'selected' : ''}>توزيع بالتسلسل (1، 2، 3...)</option>
          </select>
        </div>
        <div>
          <label class="form-label">الدرجة العظمى للخانة</label>
          <div class="input" style="height:34px; display:flex; align-items:center; background:var(--surface-muted);">${targetCol ? `${escapeHTML(targetCol.name)} (${targetCol.maxScore})` : 'غير محدد'}</div>
        </div>
      </div>
      ${colSelectorHtml}
      <div class="section-header" style="margin:6px 0;">
        <strong style="font-size:0.82rem; color:var(--primary);">مراجعة توزيع الدرجات (${s.extractedGrades.length})</strong>
      </div>
      <div class="ocr-review-list">
        ${s.extractedGrades
          .map((row, idx) => {
            const overMax = targetCol && Number(row.selectedScore) > Number(targetCol.maxScore);
            return `
              <div class="ocr-review-row" style="flex-wrap:wrap;">
                <input type="checkbox" ${row.checked ? 'checked' : ''} onchange="ocrModalState.extractedGrades[${idx}].checked = this.checked; renderPhotoImportModal()" />
                <div style="flex:1; min-width:140px;">
                  <div style="font-size:0.68rem; color:var(--text-muted); margin-bottom:2px;">المقروء: <strong>${escapeHTML(row.rawName)}</strong> ${row.confidence ? `(${row.confidence}%)` : ''}</div>
                  <select class="select" style="height:30px; font-size:0.76rem; padding:2px 6px;" onchange="ocrModalState.extractedGrades[${idx}].studentId = this.value; ocrModalState.extractedGrades[${idx}].checked = Boolean(this.value); renderPhotoImportModal()">
                    <option value="">-- اختر الطالب --</option>
                    ${secStudents.map((st) => `<option value="${st.id}" ${st.id === row.studentId ? 'selected' : ''}>${escapeHTML(st.name)}</option>`).join('')}
                  </select>
                </div>
                <input type="number" step="0.5" min="0" class="gb-score-input ${overMax ? 'over-max' : ''}" value="${row.selectedScore ?? ''}" oninput="ocrModalState.extractedGrades[${idx}].selectedScore = this.value" title="الدرجة" />
              </div>
            `;
          })
          .join('')}
      </div>
      <button type="button" class="btn btn-emerald btn-block" onclick="applyOcrDistributedGrades()" ${readyCount === 0 || !targetCol ? 'disabled' : ''}>
        ✓ توزيع (${readyCount}) درجة إلى خانة "${escapeHTML(targetCol?.name || '')}"
      </button>
    `;
  }

  const quickColBoxHtml =
    s.tab === 'grades' && s.showQuickAddCol
      ? `
      <div class="ocr-quick-col-box" id="ocr-quick-col-box">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
          <strong style="font-size:0.78rem; color:var(--primary);">+ إضافة خانة درجات جديدة دون فقدان الصور</strong>
          <button type="button" class="btn btn-xs btn-secondary" onclick="ocrToggleQuickAddCol()">إغلاق</button>
        </div>
        <div class="col-preset-chips" style="margin-bottom:8px;">
          ${quickPresets
            .map(
              (p) =>
                `<button type="button" class="col-preset-chip" onclick="ocrPickQuickColPreset('${escapeHTML(p.name)}', ${p.max})">${escapeHTML(p.name)} (${p.max})</button>`
            )
            .join('')}
        </div>
        <div class="form-row" style="margin-bottom:7px;">
          <div>
            <label class="form-label">اسم الخانة</label>
            <input id="ocr-qcol-name" type="text" class="input" style="height:34px; font-size:0.8rem;" placeholder="مثال: امتحان يومي 2" value="${escapeHTML(s.quickColName)}" oninput="ocrModalState.quickColName = this.value" />
          </div>
          <div>
            <label class="form-label">الدرجة العظمى</label>
            <input id="ocr-qcol-max" type="number" min="1" max="1000" class="input" style="height:34px; font-size:0.8rem;" value="${s.quickColMax}" oninput="ocrModalState.quickColMax = this.value" />
          </div>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:6px; font-size:0.76rem; font-weight:700; cursor:pointer;">
            <input id="ocr-qcol-incl" type="checkbox" ${s.quickColInclude ? 'checked' : ''} onchange="ocrModalState.quickColInclude = this.checked" />
            تدخل بالمجموع النهائي
          </label>
          <button type="button" class="btn btn-xs btn-emerald" onclick="ocrSaveQuickColumn()">✓ حفظ واختيار الخانة</button>
        </div>
      </div>
    `
      : '';

  const imagesSectionHtml =
    imgCount === 0
      ? `
      <label class="upload-dropzone">
        <input id="ocr-file-input" type="file" accept="image/*" multiple hidden onchange="handleOcrImageFileChange(event)" />
        <div style="font-size:1.55rem; margin-bottom:3px;">📸</div>
        <div style="font-weight:800; font-size:0.84rem; color:var(--primary);">
          ${s.tab === 'names' ? 'اختر صورة أو عدة صور لقائمة الأسماء (كاميرا أو معرض)' : 'اختر صورة أو عدة صور لأوراق الدرجات (كاميرا أو معرض)'}
        </div>
        <div class="item-meta">يمكنك اختيار أكثر من صورة دفعة واحدة لصفحات متعددة وسيتم دمجها بالترتيب</div>
      </label>
    `
      : `
      <div class="ocr-gallery-box">
        <div class="ocr-gallery-head">
          <strong style="font-size:0.8rem; color:var(--primary);">الصور المختارة (${imgCount} ${imgCount === 1 ? 'صورة' : imgCount === 2 ? 'صورتان' : 'صور'})</strong>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <label class="btn btn-xs btn-secondary" style="cursor:pointer;">
              <input id="ocr-file-input" type="file" accept="image/*" multiple hidden onchange="handleOcrImageFileChange(event)" ${s.busy ? 'disabled' : ''} />
              + إضافة صور أخرى
            </label>
            <button type="button" class="btn btn-xs btn-danger" onclick="ocrClearImages()" ${s.busy ? 'disabled' : ''}>مسح الصور</button>
          </div>
        </div>
        <div class="ocr-thumbs-grid">
          ${s.images
            .map((im, idx) => {
              const stMap = {
                pending: { txt: 'جاهزة', cls: 'badge-muted' },
                reading: { txt: 'جاري القراءة...', cls: 'badge-gold' },
                done: { txt: '✓ مقروءة', cls: 'badge-pass' },
                error: { txt: 'تعذرت', cls: 'badge-fail' }
              };
              const st = stMap[im.status] || stMap.pending;
              return `
                <div class="ocr-thumb-card ${im.status === 'reading' ? 'is-reading' : ''}">
                  <div class="ocr-thumb-head">
                    <span class="badge badge-navy" style="font-size:0.65rem; padding:1px 6px;">صورة ${idx + 1}</span>
                    <span class="badge ${st.cls}" style="font-size:0.63rem; padding:1px 6px;">${st.txt}</span>
                  </div>
                  <img src="${im.origDataUrl}" alt="صورة ${idx + 1}" class="ocr-thumb-img" />
                  <div class="ocr-thumb-actions">
                    <button type="button" class="btn btn-xs btn-secondary" title="تقديم" onclick="ocrMoveImage(${idx}, -1)" ${s.busy || idx === 0 ? 'disabled' : ''}>→</button>
                    <button type="button" class="btn btn-xs btn-secondary" title="تأخير" onclick="ocrMoveImage(${idx}, 1)" ${s.busy || idx === imgCount - 1 ? 'disabled' : ''}>←</button>
                    <button type="button" class="btn btn-xs btn-danger" title="حذف الصورة" onclick="ocrRemoveImage(${idx})" ${s.busy ? 'disabled' : ''}>×</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div style="display:flex; gap:6px; margin-bottom:10px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="flex:1;" onclick="triggerOcrRecognition(false)" ${s.busy ? 'disabled' : ''}>
          ${s.busy ? '⏳ جاري قراءة الصور...' : imgCount > 1 ? `🔍 قراءة جميع الصور (${imgCount}) تلقائياً (مجاني)` : '🔍 قراءة الصورة تلقائياً (مجاني)'}
        </button>
        ${
          hasGeminiKey
            ? `<button type="button" class="btn btn-gold" onclick="triggerOcrRecognition(true)" ${s.busy ? 'disabled' : ''}>✨ قراءة ذكية ${imgCount > 1 ? `(${imgCount})` : '(خط يد)'}</button>`
            : ''
        }
      </div>
    `;

  openModal(
    '📷 الاستيراد الذكي من صور / نص',
    `
    <div class="segmented" style="margin-bottom:10px;">
      <button type="button" class="seg-btn ${s.tab === 'names' ? 'active' : ''}" onclick="ocrModalState.tab='names'; ocrModalState.showQuickAddCol=false; ocrReParseCurrentText()">1. استيراد أسماء الطلاب</button>
      <button type="button" class="seg-btn ${s.tab === 'grades' ? 'active' : ''}" onclick="ocrModalState.tab='grades'; ocrReParseCurrentText()">2. توزيع الدرجات من صور</button>
    </div>

    ${
      state.classes.length === 0
        ? '<div class="warn-banner">أضف صفاً دراسياً وشعبة أولاً من تبويب <strong>الشعب</strong> قبل الاستيراد.</div>'
        : `
      <div class="form-row" style="margin-bottom:8px;">
        <div>
          <label class="form-label">الصف الدراسي</label>
          <select class="select" onchange="ocrChangeTargetClass(this.value)">
            ${state.classes.map((c) => `<option value="${c.id}" ${c.id === s.classId ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="form-label">الشعبة</label>
          <select class="select" onchange="ocrModalState.sectionId = this.value; ocrReParseCurrentText()">
            ${sections.map((sc) => `<option value="${sc.id}" ${sc.id === s.sectionId ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      ${
        s.tab === 'grades'
          ? `
        <div class="form-group">
          <label class="form-label">الخانة المستهدفة في سجل الدرجات</label>
          <div style="display:flex; gap:6px;">
            <select id="ocr-target-col-select" class="select" style="flex:1;" onchange="ocrModalState.columnId = this.value; renderPhotoImportModal()">
              ${cols.map((col) => `<option value="${col.id}" ${col.id === s.columnId ? 'selected' : ''}>${escapeHTML(col.name)} (العظمى: ${col.maxScore})</option>`).join('')}
            </select>
            <button type="button" id="btn-ocr-quick-add-col" class="btn btn-sm ${s.showQuickAddCol ? 'btn-primary' : 'btn-secondary'}" onclick="ocrToggleQuickAddCol()">+ خانة جديدة</button>
          </div>
          ${quickColBoxHtml}
        </div>
      `
          : ''
      }

      ${imagesSectionHtml}

      ${
        s.busy
          ? `
        <div class="ocr-progress-box">
          <div class="ocr-progress-label">${escapeHTML(s.progressMsg || 'جاري قراءة الصور...')} (${s.progressPct}%)</div>
          <div class="ocr-progress-track"><div class="ocr-progress-fill" style="width:${s.progressPct}%;"></div></div>
        </div>
      `
          : ''
      }

      <details style="margin-bottom:10px;" ${imgCount === 0 || s.rawText ? 'open' : ''}>
        <summary style="cursor:pointer; font-size:0.78rem; font-weight:800; color:var(--primary); margin-bottom:6px;">
          ✍️ أو الصق / عدّل النص مباشرة (من كاميرا الآيفون Live Text أو Google Lens أو واتساب)
        </summary>
        <textarea id="ocr-raw-textarea" class="textarea" rows="4" placeholder="${s.tab === 'names' ? 'مثال:\n1- مصطفى أحمد كريم\n2- زينب حيدر علي\n3- حسين عباس جاسم' : 'مثال (أسماء ودرجات):\nمصطفى أحمد كريم 88\nزينب حيدر علي 95\n\nأو درجات فقط بالتسلسل:\n88\n95\n74'}" oninput="ocrModalState.rawText = this.value">${escapeHTML(s.rawText)}</textarea>
        <button type="button" class="btn btn-sm btn-secondary btn-block" style="margin-top:6px;" onclick="ocrReParseCurrentText(true)">
          ⚡ استخراج وتحليل ${s.tab === 'names' ? 'الأسماء' : 'الدرجات'} من النص
        </button>
      </details>

      ${reviewHtml}
    `
    }
  `
  );
}

function ocrChangeTargetClass(classId) {
  const cls = state.classes.find((c) => c.id === classId);
  ocrModalState.classId = classId;
  ocrModalState.sectionId = cls?.sections?.[0]?.id || '';
  ocrModalState.columnId = cls?.columns?.[0]?.id || '';
  ocrReParseCurrentText();
}

function ocrToggleQuickAddCol() {
  ocrModalState.showQuickAddCol = !ocrModalState.showQuickAddCol;
  if (ocrModalState.showQuickAddCol) {
    ocrModalState.quickColName = '';
    ocrModalState.quickColMax = 10;
    ocrModalState.quickColInclude = true;
  }
  renderPhotoImportModal();
  if (ocrModalState.showQuickAddCol) {
    setTimeout(() => document.getElementById('ocr-qcol-name')?.focus(), 40);
  }
}

function ocrPickQuickColPreset(name, max) {
  ocrModalState.quickColName = name;
  ocrModalState.quickColMax = max;
  const nameEl = document.getElementById('ocr-qcol-name');
  const maxEl = document.getElementById('ocr-qcol-max');
  if (nameEl) nameEl.value = name;
  if (maxEl) maxEl.value = max;
  nameEl?.focus();
}

function ocrSaveQuickColumn() {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId);
  if (!cls) return;
  const nameInput = document.getElementById('ocr-qcol-name');
  const maxInput = document.getElementById('ocr-qcol-max');
  const inclInput = document.getElementById('ocr-qcol-incl');
  const name = String(nameInput ? nameInput.value : s.quickColName || '').trim();
  const maxScore = Math.max(1, Number(maxInput ? maxInput.value : s.quickColMax) || 10);
  const includeInTotal = inclInput ? inclInput.checked : Boolean(s.quickColInclude);

  if (!name) {
    showToast('اكتب اسم الخانة أو اختر إحدى الخانات الجاهزة أولاً', 'error');
    nameInput?.focus();
    return;
  }

  const stage =
    typeof gradesStageTab !== 'undefined' && gradesStageTab && gradesStageTab !== 'all'
      ? gradesStageTab
      : typeof getColumnStage === 'function'
        ? getColumnStage({ name })
        : 'term1';
  const newCol = { id: uid('col'), name, maxScore, includeInTotal, stage };
  cls.columns.push(newCol);
  s.columnId = newCol.id;
  s.showQuickAddCol = false;
  s.quickColName = '';
  saveState();
  renderCurrentView();
  renderPhotoImportModal();
  showToast(`تمت إضافة خانة "${name}" (من ${maxScore}) واختيارها للتوزيع ✓`, 'success');
}

async function handleOcrImageFileChange(e) {
  const files = Array.from(e.target.files || []).filter((f) => !f.type || f.type.startsWith('image/'));
  e.target.value = '';
  if (!files.length) return;

  let added = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const { origDataUrl, processedDataUrl } = await preprocessImageForOcr(file);
      ocrModalState.images.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name || `صورة ${ocrModalState.images.length + 1}`,
        origDataUrl,
        processedDataUrl,
        status: 'pending',
        rawText: ''
      });
      added++;
    } catch {
      // Skip invalid image file while continuing with remaining valid images
    }
  }

  if (added === 0) {
    showToast('تعذر قراءة ملفات الصور المختارة', 'error');
    return;
  }

  renderPhotoImportModal();
  const total = ocrModalState.images.length;
  showToast(
    added === 1
      ? `تم تحميل الصورة (الإجمالي: ${total}) — يمكنك إضافة صور أخرى أو اضغط "قراءة"`
      : `تم تحميل (${added}) صور بنجاح (الإجمالي: ${total}) — اضغط "قراءة جميع الصور"`,
    'success'
  );
}

function ocrMoveImage(idx, dir) {
  const imgs = ocrModalState.images;
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= imgs.length) return;
  const [moved] = imgs.splice(idx, 1);
  imgs.splice(next, 0, moved);
  if (imgs.some((im) => im.rawText)) {
    ocrModalState.rawText = imgs.map((im) => im.rawText).filter(Boolean).join('\n');
    ocrReParseCurrentText(false);
  } else {
    renderPhotoImportModal();
  }
}

function ocrRemoveImage(idx) {
  const imgs = ocrModalState.images;
  if (idx < 0 || idx >= imgs.length) return;
  const [removed] = imgs.splice(idx, 1);
  if (removed?.rawText) {
    ocrModalState.rawText = imgs.map((im) => im.rawText).filter(Boolean).join('\n');
    ocrReParseCurrentText(false);
  } else {
    renderPhotoImportModal();
  }
}

function ocrClearImages() {
  ocrModalState.images = [];
  renderPhotoImportModal();
}

async function triggerOcrRecognition(useGemini = false) {
  const imgs = ocrModalState.images;
  if (!imgs.length || ocrModalState.busy) return;
  const total = imgs.length;
  const apiKey = state.settings?.geminiApiKey?.trim() || '';
  const runAi = Boolean(useGemini && apiKey);

  ocrModalState.busy = true;
  ocrModalState.progressPct = 5;
  ocrModalState.progressMsg = runAi
    ? `جاري التحليل الذكي للصورة 1 من ${total}...`
    : `جاري تجهيز محرّك القراءة العربية (${total} ${total === 1 ? 'صورة' : 'صور'})...`;
  imgs.forEach((im) => {
    im.status = 'pending';
    im.rawText = '';
  });
  renderPhotoImportModal();

  let doneCount = 0;
  let lastError = '';

  try {
    for (let i = 0; i < total; i++) {
      const im = imgs[i];
      im.status = 'reading';
      ocrModalState.progressPct = Math.max(5, Math.round((i / total) * 100));
      ocrModalState.progressMsg = runAi
        ? `جاري التحليل الذكي للصورة ${i + 1} من ${total}...`
        : `جاري قراءة الصورة ${i + 1} من ${total}...`;
      renderPhotoImportModal();

      try {
        let text = '';
        if (runAi) {
          text = await runGeminiVisionOcr(im.origDataUrl, ocrModalState.tab, apiKey);
        } else {
          text = await runBrowserTesseractOcr(im.processedDataUrl || im.origDataUrl, (pct, msg) => {
            const overallPct = Math.max(2, Math.min(99, Math.round(((i + pct / 100) / total) * 100)));
            const fullMsg = total > 1 ? `صورة ${i + 1} من ${total}: ${msg}` : msg;
            ocrModalState.progressPct = overallPct;
            ocrModalState.progressMsg = fullMsg;
            const fill = document.querySelector('.ocr-progress-fill');
            const lbl = document.querySelector('.ocr-progress-label');
            if (fill) fill.style.width = `${overallPct}%`;
            if (lbl) lbl.textContent = `${fullMsg} (${overallPct}%)`;
          });
        }
        im.rawText = String(text || '').trim();
        im.status = 'done';
        doneCount++;
      } catch (err) {
        im.status = 'error';
        lastError = err?.message || 'تعذرت قراءة إحدى الصور';
      }
    }

    const combined = imgs.map((im) => im.rawText).filter(Boolean).join('\n');
    ocrModalState.rawText = combined;
    ocrModalState.busy = false;
    ocrModalState.progressPct = 100;
    ocrReParseCurrentText(true);

    if (doneCount === 0 && lastError) {
      showToast(lastError, 'error');
    } else if (!combined) {
      showToast('لم يُعثر على نص واضح في الصور — جرّب صوراً أوضح أو الصق النص يدوياً', 'error');
    } else {
      showToast(
        total > 1
          ? `تمت قراءة (${doneCount}) من (${total}) صور ودمج النتائج بالترتيب — راجعها ثم اضغط اعتماد ✓`
          : 'تمت قراءة الصورة بنجاح — راجع النتائج أدناه ثم اضغط اعتماد ✓',
        'success'
      );
    }
  } catch (err) {
    ocrModalState.busy = false;
    renderPhotoImportModal();
    showToast(err?.message || 'تعذرت قراءة الصور', 'error');
  }
}

function ocrReParseCurrentText(showFeedback = false) {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const secStudents = cls && s.sectionId ? getSectionStudents(cls.id, s.sectionId) : [];

  if (s.tab === 'names') {
    s.extractedNames = parseStudentNamesFromText(s.rawText, secStudents);
    if (showFeedback && s.rawText.trim() && s.extractedNames.length === 0) {
      showToast('لم يتم التعرف على أسماء صالحة — تأكد أن كل اسم في سطر مستقل', 'error');
    }
  } else {
    const parsed = parseGradesFromText(s.rawText, secStudents, s.gradeMode, s.scoreColIndex);
    s.maxScoreCols = parsed.maxScoreCols;
    s.extractedGrades = parsed.items;
    if (showFeedback && s.rawText.trim() && s.extractedGrades.length === 0) {
      showToast('لم يتم العثور على درجات رقمية في النص', 'error');
    }
  }
  renderPhotoImportModal();
}

function ocrAddBlankNameRow() {
  ocrModalState.extractedNames.push({ text: '', checked: true, isDup: false });
  renderPhotoImportModal();
}

function applyOcrImportedNames() {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  if (!cls || !sec) return;

  const toAdd = s.extractedNames
    .filter((item) => item.checked && item.text.trim().length >= 2)
    .map((item) => item.text.trim());

  if (toAdd.length === 0) {
    showToast('اختر اسماً واحداً على الأقل للإضافة', 'error');
    return;
  }

  toAdd.forEach((name) => {
    state.students.push({
      id: uid('stu'),
      classId: cls.id,
      sectionId: sec.id,
      name,
      guardianPhone: '',
      behaviorRating: 'ممتاز',
      behaviorPoints: 0,
      behaviorLogs: [],
      scores: {},
      notes: ''
    });
  });

  selectedClassId = cls.id;
  selectedSectionId = sec.id;
  saveState();
  closeModal();
  showToast(`تم استيراد وإضافة (${toAdd.length}) طالب إلى ${cls.name} - ${sec.name} ✓`, 'success');
  renderCurrentView();
}

function applyOcrDistributedGrades() {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const col = cls?.columns?.find((c) => c.id === s.columnId);
  if (!cls || !col) {
    showToast('يرجى اختيار الخانة المستهدفة أولاً', 'error');
    return;
  }

  let applied = 0;
  s.extractedGrades.forEach((row) => {
    if (!row.checked || !row.studentId) return;
    if (row.selectedScore === '' || row.selectedScore === null || row.selectedScore === undefined) return;
    const val = Number(row.selectedScore);
    if (Number.isNaN(val) || val < 0) return;
    const stu = state.students.find((x) => x.id === row.studentId);
    if (!stu) return;
    if (!stu.scores) stu.scores = {};
    stu.scores[col.id] = val;
    applied++;
  });

  if (applied === 0) {
    showToast('لم يتم تحديد أي درجة صالحة للتوزيع', 'error');
    return;
  }

  selectedClassId = cls.id;
  selectedSectionId = s.sectionId;
  saveState();
  closeModal();
  showToast(`تم توزيع (${applied}) درجة على خانة "${col.name}" وتحديث المجاميع ونسب النجاح ✓`, 'success');
  switchView('grades');
}
