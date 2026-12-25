/* ==========================================================================
   محرّك استيراد الأسماء وتوزيع الدرجات من الصور والنصوص — الأستاذ عامر عبدالله
   النسخة المحسّنة (v4) لقراءة السجلات والدفاتر المدرسية العراقية:
   1. معالجة متقدمة للصور: إزالة الظلال القوية (Integral Image ضيّق النطاق)،
      إزالة خطوط وتقاطعات الجداول دون المساس بحروف العربية، تكبير الأعمدة
      الضيقة الطويلة، وتقطيع القوائم الطويلة تلقائياً على فواصل الأسطر
   2. محرّك القصّ والتدوير باللمس المباشر + قوالب سريعة للسجل العراقي + معاينة التنظيف
   3. محرّك Tesseract.js v5 عربي صافي (ara LSTM) مع إعادة محاولة ذكية (PSM 4 / 6)
   4. دعم الذكاء الاصطناعي (Gemini 2.5 / 2.0 Vision) بدقة عالية + لصق سريع من عدسة Google
   ========================================================================== */

let ocrScriptPromise = null;
let ocrCropDragState = null;
let ocrModalState = {
  tab: 'names', // 'names' | 'grades'
  classId: '',
  sectionId: '',
  columnId: '',
  gradeMode: 'auto', // 'auto' | 'name_grade' | 'sequential'
  scoreColIndex: 0,
  maxScoreCols: 1,
  images: [], // [{ id, name, origDataUrl, displayDataUrl, aiDataUrl, cleanedPreviewUrl, processedDataUrl, processedChunks, origWidth, origHeight, rotateDeg, crop, status, rawText }]
  editingImageIdx: null,
  cropDraft: { top: 0, right: 0, bottom: 0, left: 0, rotateDeg: 0, previewUrl: '', cleanedUrl: '', showCleaned: false },
  showQuickAddCol: false,
  quickColName: '',
  quickColMax: 10,
  quickColInclude: true,
  rawText: '',
  lastQualityWarning: '',
  busy: false,
  progressPct: 0,
  progressMsg: '',
  extractedNames: [], // [{ text, checked, isDup }]
  extractedGrades: [] // [{ rawName, scores: [], selectedScore, studentId, confidence, checked }]
};

const OCR_FALLBACK_COL_PRESETS = [
  { name: 'الشهر الأول', max: 60 },
  { name: 'الشهر الثاني', max: 60 },
  { name: 'امتحان يومي', max: 10 },
  { name: 'الشفهي', max: 10 },
  { name: 'التحضير اليومي', max: 20 },
  { name: 'نصف السنة', max: 100 },
  { name: 'السعي السنوي', max: 100 }
];

// Genuine Arabic/Iraqi letters only (excludes Arabic punctuation, digits, tatweel, Quranic symbols)
const ARABIC_LETTER_CLASS = '\\u0621-\\u063A\\u0641-\\u064A\\u0671\\u067E\\u0686\\u0698\\u06A4\\u06A9\\u06AF\\u06CC';
const ARABIC_LETTER_GLOBAL_RE = new RegExp(`[${ARABIC_LETTER_CLASS}]`, 'g');
const NON_LETTER_SPACE_RE = new RegExp(`[^${ARABIC_LETTER_CLASS}a-zA-Z\\s]`, 'g');
const LEADING_SERIAL_BEFORE_ARABIC_RE = new RegExp(`^\\s*\\d{1,3}\\s+(?=[${ARABIC_LETTER_CLASS}])`);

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
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ک/g, 'ك')
    .replace(/ی/g, 'ي')
    .replace(NON_LETTER_SPACE_RE, ' ')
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
        const hit = sTokens.some(
          (stk) => stk === tk || (tk.length >= 3 && stk.length >= 3 && levenshteinDist(tk, stk) <= 1)
        );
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

const OCR_HEADER_STOPWORDS = new Set(
  [
    'ت', 'الاسم', 'اسم', 'اسم الطالب', 'اسم الطالب الثلاثي', 'اسم الطالبه', 'اسم الطالبه الثلاثي',
    'الاسم الثلاثي', 'الاسم الرباعي', 'الاسم الكامل', 'اسم التلميذ', 'اسم التلميذه',
    'اسماء الطلاب', 'اسماء الطالبات', 'اسماء', 'التسلسل', 'تسلسل',
    'الصف', 'الشعبه', 'الشعبة', 'الدرجه', 'الدرجة', 'الدرجات', 'المجموع', 'المجموع الكلي',
    'المجموع النهائي', 'المعدل', 'السعي', 'السعي السنوي', 'النتيجه', 'النتيجة',
    'الملاحظات', 'ملاحظات', 'السلوك', 'الشهر الاول', 'الشهر الثاني', 'نصف السنه', 'نصف السنة',
    'الفصل الاول', 'الفصل الثاني', 'اخر السنه', 'الامتحان النهائي', 'الدرجه النهائيه',
    'اليومي', 'التحضير', 'التحضير اليومي', 'الشفهي', 'الغياب', 'الحضور',
    'المدرسه', 'المدرسة', 'الماده', 'المادة', 'السنه الدراسيه', 'العام الدراسي',
    'التوقيع', 'توقيع', 'الختم', 'الاداره', 'اداره المدرسه', 'مدير المدرسه', 'مدرس الماده',
    'الاستاذ', 'ناجح', 'راسب', 'اعفاء', 'معفي', 'اليه', 'الله', 'تاريخ', 'التاريخ',
    'الشهر', 'شهر', 'الفصل', 'فصل', 'الاول', 'الثاني', 'الثالث', 'الثلاثي', 'الرباعي',
    'العلمي', 'الادبي', 'الرابع', 'الخامس', 'السادس', 'السنوي', 'الالتزام', 'الطالب', 'الطالبه'
  ].map((x) => normalizeArabicName(x))
);

const OCR_HEADER_PHRASE_PATTERNS = [
  /جمهوريه\s+العراق/,
  /وزاره\s+التربيه/,
  /المديريه\s+العامه/,
  /اسم\s+الطالب|اسم\s+الطالبه|الاسم\s+الثلاث|الاسم\s+الرباع|اسم\s+التلميذ/,
  /الشهر\s+الاول|الشهر\s+الثاني|نصف\s+السنه|الفصل\s+الاول|الفصل\s+الثاني/,
  /(?:^|\s)(?:اعداديه|ثانويه|متوسطه|مدرسه)\s+/,
  /الرابع\s+العلمي|الخامس\s+العلمي|السادس\s+العلمي|الرابع\s+الادبي|الخامس\s+الادبي|السادس\s+الادبي/,
  /الاول\s+المتوسط|الثاني\s+المتوسط|الثالث\s+المتوسط|السادس\s+الابتدائي|الخامس\s+الابتدائي/,
  /مدير\s+المدرس|اداره\s+المدرس|مدرس\s+الماد|العام\s+الدراس|السنه\s+الدراسي/,
  /المجموع\s+الملاحظ|اليومي\s+السلوك|الدرجه\s+النهائي|السعي\s+السنوي|قائمه\s+اسماء|كشف\s+درجات/
];

function isOcrHeaderOrFooterLine(normText) {
  if (!normText) return true;
  if (OCR_HEADER_STOPWORDS.has(normText)) return true;
  for (let i = 0; i < OCR_HEADER_PHRASE_PATTERNS.length; i++) {
    if (OCR_HEADER_PHRASE_PATTERNS[i].test(normText)) return true;
  }
  // Reject lines whose tokens are almost all table header keywords (e.g. "الشهر الاول اليومي السلوك المجموع")
  const tokens = normText.split(' ').filter(Boolean);
  if (tokens.length >= 2) {
    let headerTokenHits = 0;
    tokens.forEach((tk) => {
      if (OCR_HEADER_STOPWORDS.has(tk)) headerTokenHits++;
    });
    if (headerTokenHits / tokens.length >= 0.6) return true;
  }
  return false;
}

function cleanExtractedStudentName(line) {
  let s = arabicDigitsToWestern(line || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .trim();
  if (!s) return '';

  // Remove leading serial numbers like "1-", "1.", "(1)", "1/", "01 ", "| 1 "
  s = s.replace(/^[\s\(\[\{\|\-]*\d{1,3}[\s\)\]\}\-\.\:\/،,|]+/, '').trim();
  s = s.replace(LEADING_SERIAL_BEFORE_ARABIC_RE, '').trim();
  // Remove trailing numbers / scores / punctuation
  s = s.replace(/[\s\-\|\/،,:;=_]+\d+(?:\.\d+)?(?:\s*[\-\|\/،,:;=_]*\s*\d+(?:\.\d+)?)*\s*$/, '').trim();
  // Strip all remaining digits and non-letter symbols (keeps only genuine Arabic/Latin letters & spaces)
  s = s.replace(/\d+/g, ' ').replace(NON_LETTER_SPACE_RE, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';

  const arMatches = s.match(ARABIC_LETTER_GLOBAL_RE) || [];
  const latMatches = s.match(/[a-zA-Z]/g) || [];

  if (arMatches.length > 0) {
    // Reject lines dominated by Latin OCR gibberish (e.g. "EfrTer pel CHE EEE RA اي اذ انا")
    if (latMatches.length > 0) {
      if ((latMatches.length >= 4 && latMatches.length >= arMatches.length) || (arMatches.length < 3 && latMatches.length >= arMatches.length * 2)) {
        return '';
      }
      s = s.replace(/[a-zA-Z]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
  } else {
    // Pure non-Arabic line: only keep if it looks like a real Latin full name (2+ clean words, not OCR gibberish like "lI aJ")
    const latWords = s.split(' ').filter(Boolean);
    if (latWords.length < 2) return '';
    const badLatin = latWords.some((w) => w.length < 2 || /[a-z][A-Z]/.test(w) || /(.)\1{2,}/.test(w));
    if (badLatin || s.replace(/\s+/g, '').length < 5) return '';
  }

  let tokens = s.split(' ').filter(Boolean);
  if (!tokens.length) return '';

  // Detect gibberish lines made mostly of isolated 1-letter fragments (e.g. "بإسسى ه ل" or "ا ر ل و ت")
  const oneLetterCount = tokens.filter((t) => t.length === 1).length;
  const multiLetterCount = tokens.length - oneLetterCount;
  if (multiLetterCount === 0 || (oneLetterCount >= 2 && oneLetterCount >= multiLetterCount)) {
    return '';
  }

  // Strip stray 1-letter border/artifact tokens from edges (e.g. "ت مصطفى أحمد كريم" or "... جاسم و")
  while (tokens.length > 1 && tokens[0].length === 1) tokens.shift();
  while (tokens.length > 1 && tokens[tokens.length - 1].length === 1) tokens.pop();
  // Also drop stray isolated 1-letter tokens inside if at least 2 multi-letter words remain
  if (multiLetterCount >= 2) {
    tokens = tokens.filter((t) => t.length >= 2);
  }

  // Reject lines containing only tiny 2-letter fragments, unknown short tokens, or Arabic particles (e.g. "اي اذ انا", "ب رن")
  const maxTokenLen = Math.max(...tokens.map((t) => t.length));
  if (maxTokenLen < 3) return '';
  const validTwoLetterParts = new Set(['بن', 'ام', 'أم', 'اب', 'أب', 'بو', 'طه', 'مي', 'ال']);
  const tinyNoiseTokens = tokens.filter((t) => t.length <= 2 && !validTwoLetterParts.has(t)).length;
  if (tinyNoiseTokens >= 2 && tinyNoiseTokens >= tokens.length / 2) return '';
  const ocrNoiseParticles = new Set(['اي', 'اذ', 'انا', 'الي', 'الى', 'من', 'في', 'عن', 'هو', 'هي', 'لا', 'ما', 'ان', 'او', 'قد', 'لم', 'لن', 'كل', 'هذا', 'هذه', 'التي', 'الذي', 'رن']);
  if (tokens.every((t) => ocrNoiseParticles.has(normalizeArabicName(t)))) return '';

  // Fix common OCR dotless-yaa variants on frequent Arabic given names (never alters مصطفى/مرتضى/هدى/يحيى)
  const dotlessYaaFix = { 'على': 'علي', 'مهدى': 'مهدي', 'هادى': 'هادي', 'سامى': 'سامي', 'رامى': 'رامي', 'فادى': 'فادي' };
  tokens = tokens.map((t) => dotlessYaaFix[t] || t);

  s = tokens.join(' ').trim();
  if (s.length < 3) return '';
  // Reject unnatural repeated-character gibberish (e.g. "سسسس", "اااا")
  if (/(.)\1{3,}/.test(s.replace(/\s+/g, ''))) return '';
  // Reject very short single-word Arabic noise fragments (< 4 chars unless clearly multi-word)
  if (tokens.length === 1 && s.length < 4) return '';

  const norm = normalizeArabicName(s);
  if (isOcrHeaderOrFooterLine(norm)) return '';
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
    .map((l) => arabicDigitsToWestern(l).replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim())
    .filter(Boolean);

  const parsedLines = lines
    .map((line) => {
      // Strip leading serial index like "1-", "1.", "1)" or "1 مصطفى..." before extracting scores
      let work = line;
      const hadPunctSerial = /^\s*[\(\[\{\|]*\d{1,3}\s*[\-\.\)\]\}\/،:|]\s*/.test(work);
      if (hadPunctSerial) {
        work = work.replace(/^\s*[\(\[\{\|]*\d{1,3}\s*[\-\.\)\]\}\/،:|]\s*/, '');
      } else if (LEADING_SERIAL_BEFORE_ARABIC_RE.test(work)) {
        work = work.replace(LEADING_SERIAL_BEFORE_ARABIC_RE, '');
      }
      const hadSerialPrefix = hadPunctSerial || work !== line;

      const numMatches = work.match(/\d+(?:\.\d+)?/g) || [];
      let nums = numMatches.map((x) => Number(x)).filter((n) => !Number.isNaN(n));

      // Extract clean Arabic/letter name portion without stray Latin/symbol noise
      const rawNamePart = work.replace(/\d+(?:\.\d+)?/g, ' ');
      const cleanedName = cleanExtractedStudentName(rawNamePart);
      const rawNorm = normalizeArabicName(rawNamePart);

      // Skip table header/title lines even if they contain an academic year (e.g. "العام الدراسي 2026 - 2027")
      if (rawNorm && isOcrHeaderOrFooterLine(rawNorm)) {
        return null;
      }
      // Skip lines whose only numbers look like 4-digit calendar years
      if (nums.length > 0 && nums.every((n) => Number.isInteger(n) && n >= 1990 && n <= 2099)) {
        return null;
      }

      const hasName = Boolean(cleanedName);

      // If no name & 2 numbers and first looks like serial (1..60) without punctuation (e.g. "1  85")
      if (
        !hasName &&
        !hadSerialPrefix &&
        nums.length === 2 &&
        Number.isInteger(nums[0]) &&
        nums[0] >= 1 &&
        nums[0] <= sectionStudents.length + 5
      ) {
        nums = [nums[1]];
      }
      return { line, namePart: hasName ? cleanedName : '', nums };
    })
    .filter(Boolean);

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

/* ==========================================================================
   معالجة صور الوثائق والجداول قبل القراءة (إزالة الظلال + إزالة خطوط الجدول)
   ========================================================================== */
function clampCropRect(crop) {
  const c = crop || {};
  let top = Math.max(0, Math.min(0.85, Number(c.top) || 0));
  let bottom = Math.max(0, Math.min(0.85, Number(c.bottom) || 0));
  let left = Math.max(0, Math.min(0.85, Number(c.left) || 0));
  let right = Math.max(0, Math.min(0.85, Number(c.right) || 0));
  if (top + bottom > 0.88) bottom = Math.max(0, 0.88 - top);
  if (left + right > 0.88) right = Math.max(0, 0.88 - left);
  return { top, right, bottom, left };
}

function hasCustomOcrCrop(crop) {
  if (!crop) return false;
  return crop.top > 0.01 || crop.right > 0.01 || crop.bottom > 0.01 || crop.left > 0.01;
}

function drawRotatedToCanvas(img, rotateDeg) {
  const deg = ((Number(rotateDeg) || 0) % 360 + 360) % 360;
  const swap = deg === 90 || deg === 270;
  const cw = Math.max(1, swap ? img.height : img.width);
  const ch = Math.max(1, swap ? img.width : img.height);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
  return canvas;
}

function renderRotatedPreviewDataUrl(origDataUrl, rotateDeg = 0) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(origDataUrl);
    img.onload = () => {
      try {
        const rot = drawRotatedToCanvas(img, rotateDeg);
        const maxPreview = 720;
        const scale = Math.min(1, maxPreview / Math.max(rot.width, rot.height, 1));
        const pw = Math.max(1, Math.round(rot.width * scale));
        const ph = Math.max(1, Math.round(rot.height * scale));
        const prev = document.createElement('canvas');
        prev.width = pw;
        prev.height = ph;
        prev.getContext('2d').drawImage(rot, 0, 0, pw, ph);
        resolve(prev.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(origDataUrl);
      }
    };
    img.src = origDataUrl;
  });
}

function buildOcrStripsFromCanvas(workCanvas, grayOut, W, H, pad = 28) {
  const renderSlice = (y0, y1) => {
    const sh = Math.max(1, y1 - y0);
    const c = document.createElement('canvas');
    c.width = W + pad * 2;
    c.height = sh + pad * 2;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(workCanvas, 0, y0, W, sh, pad, pad, W, sh);
    return c.toDataURL('image/png');
  };

  if (H <= 1650 || H / Math.max(1, W) < 1.75) {
    return [renderSlice(0, H)];
  }

  // Compute smoothed per-row ink density so cuts always land on blank gaps between student names
  const rowInk = new Uint32Array(H);
  for (let y = 0; y < H; y++) {
    const off = y * W;
    let cnt = 0;
    for (let x = 0; x < W; x++) {
      if (grayOut[off + x] < 200) cnt++;
    }
    rowInk[y] = cnt;
  }

  const strips = [];
  const targetH = 1200;
  let yStart = 0;

  while (yStart < H && strips.length < 5) {
    const rem = H - yStart;
    if (rem <= Math.round(targetH * 1.32) || strips.length === 4) {
      strips.push(renderSlice(Math.max(0, yStart - 6), H));
      break;
    }

    const ideal = yStart + targetH;
    const lo = Math.max(yStart + 500, ideal - 160);
    const hi = Math.min(H - 220, ideal + 160);
    let bestY = ideal;
    let bestCost = Infinity;

    for (let y = lo; y <= hi; y++) {
      const bandInk =
        (y > 0 ? rowInk[y - 1] : 0) +
        rowInk[y] * 2 +
        (y + 1 < H ? rowInk[y + 1] : 0);
      // Slight preference for staying close to ideal when multiple rows are completely blank
      const cost = bandInk * 1000 + Math.abs(y - ideal);
      if (cost < bestCost) {
        bestCost = cost;
        bestY = y;
      }
    }

    strips.push(renderSlice(Math.max(0, yStart - 6), Math.min(H, bestY + 6)));
    yStart = bestY;
  }

  return strips.length ? strips : [renderSlice(0, H)];
}

function processOcrImageCanvas(origDataUrl, rotateDeg = 0, crop = null) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () =>
      resolve({
        origDataUrl,
        displayDataUrl: origDataUrl,
        aiDataUrl: origDataUrl,
        cleanedPreviewUrl: origDataUrl,
        processedDataUrl: origDataUrl,
        processedChunks: [origDataUrl],
        origWidth: 0,
        origHeight: 0,
        width: 0,
        height: 0
      });
    img.onload = () => {
      try {
        const safeCrop = clampCropRect(crop);
        const isCropped = hasCustomOcrCrop(safeCrop);
        const rotCanvas = drawRotatedToCanvas(img, rotateDeg);
        const rotW = rotCanvas.width;
        const rotH = rotCanvas.height;

        const sx = Math.round(rotW * safeCrop.left);
        const sy = Math.round(rotH * safeCrop.top);
        const sw = Math.max(12, Math.round(rotW * (1 - safeCrop.left - safeCrop.right)));
        const sh = Math.max(12, Math.round(rotH * (1 - safeCrop.top - safeCrop.bottom)));

        // Fast thumbnail for gallery card
        const thumbMax = 640;
        const tScale = Math.min(1, thumbMax / Math.max(sw, sh, 1));
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = Math.max(1, Math.round(sw * tScale));
        thumbCanvas.height = Math.max(1, Math.round(sh * tScale));
        thumbCanvas.getContext('2d').drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, thumbCanvas.width, thumbCanvas.height);
        const displayDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.88);

        // High-clarity color cropped image for Gemini Vision AI (up to 1600px)
        const aiMax = 1600;
        const aiScale = Math.min(1, aiMax / Math.max(sw, sh, 1));
        const aiCanvas = document.createElement('canvas');
        aiCanvas.width = Math.max(1, Math.round(sw * aiScale));
        aiCanvas.height = Math.max(1, Math.round(sh * aiScale));
        aiCanvas.getContext('2d').drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, aiCanvas.width, aiCanvas.height);
        const aiDataUrl = aiCanvas.toDataURL('image/jpeg', 0.92);

        // Tiny placeholder images (e.g. unit-test 64x48 fixtures) bypass heavy morphology
        if (Math.max(sw, sh) <= 100) {
          resolve({
            origDataUrl,
            displayDataUrl,
            aiDataUrl,
            cleanedPreviewUrl: displayDataUrl,
            processedDataUrl: displayDataUrl,
            processedChunks: [displayDataUrl],
            origWidth: rotW,
            origHeight: rotH,
            width: sw,
            height: sh
          });
          return;
        }

        // Smart resolution scaling for Arabic LSTM:
        // Never shrink a narrow cropped names column (e.g. 350x2600); upscale it to ~1150px wide so letters stay crisp!
        const aspect = sh / Math.max(1, sw);
        let scale = 1;
        if (isCropped || aspect >= 1.55) {
          if (sw < 1150) scale = Math.min(3.5, 1150 / Math.max(1, sw));
          else if (sw > 1800) scale = 1800 / sw;
          if (sh * scale > 4800) scale = 4800 / sh;
        } else {
          const maxDim = Math.max(sw, sh);
          if (maxDim < 1800) scale = Math.min(2.8, 1800 / maxDim);
          else if (maxDim > 2400) scale = 2400 / maxDim;
        }

        const W = Math.max(1, Math.round(sw * scale));
        const H = Math.max(1, Math.round(sh * scale));

        const workCanvas = document.createElement('canvas');
        workCanvas.width = W;
        workCanvas.height = H;
        const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
        wCtx.fillStyle = '#ffffff';
        wCtx.fillRect(0, 0, W, H);
        wCtx.imageSmoothingEnabled = true;
        wCtx.imageSmoothingQuality = 'high';
        wCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, W, H);

        const imgData = wCtx.getImageData(0, 0, W, H);
        const rgba = imgData.data;
        const N = W * H;
        const gray = new Float32Array(N);
        const hist = new Uint32Array(256);

        for (let i = 0, p = 0; i < N; i++, p += 4) {
          const lum = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
          gray[i] = lum;
          hist[Math.min(255, Math.max(0, lum | 0))]++;
        }

        // Detect dark-mode screenshots (e.g. WhatsApp dark theme: dark background + white text) and invert safely
        let acc = 0;
        let p5 = 0;
        let p50 = 128;
        let p95 = 255;
        const t5 = N * 0.05;
        const t50 = N * 0.5;
        const t95 = N * 0.95;
        for (let b = 0; b < 256; b++) {
          const prevAcc = acc;
          acc += hist[b];
          if (prevAcc < t5 && acc >= t5) p5 = b;
          if (prevAcc < t50 && acc >= t50) p50 = b;
          if (prevAcc < t95 && acc >= t95) p95 = b;
        }
        if (p50 < 80 && p95 - p50 > 90 && p50 - p5 < 40) {
          for (let i = 0; i < N; i++) gray[i] = 255 - gray[i];
        }

        // 1) Tight-radius 2D Integral Image illumination normalization (eliminates harsh diagonal phone shadows cleanly)
        const stride = W + 1;
        const integ = new Float64Array((H + 1) * stride);
        for (let y = 0; y < H; y++) {
          let rowSum = 0;
          const rowOff = y * W;
          const curInt = (y + 1) * stride;
          const prevInt = y * stride;
          for (let x = 0; x < W; x++) {
            rowSum += gray[rowOff + x];
            integ[curInt + x + 1] = integ[prevInt + x + 1] + rowSum;
          }
        }

        const rad = Math.max(16, Math.min(34, Math.round(Math.min(W, H) * 0.032)));
        const out = new Uint8Array(N);
        const dark = new Uint8Array(N);
        const contrastScale = 255 / (228 - 102);

        for (let y = 0; y < H; y++) {
          const y0 = y > rad ? y - rad : 0;
          const y1 = y + rad + 1 < H ? y + rad + 1 : H;
          const dy = y1 - y0;
          const iy0 = y0 * stride;
          const iy1 = y1 * stride;
          const rowOff = y * W;

          for (let x = 0; x < W; x++) {
            const x0 = x > rad ? x - rad : 0;
            const x1 = x + rad + 1 < W ? x + rad + 1 : W;
            const sum = integ[iy1 + x1] - integ[iy0 + x1] - integ[iy1 + x0] + integ[iy0 + x0];
            const localBg = sum / (dy * (x1 - x0));
            const denom = localBg > 36 ? localBg : 36;
            let norm = (gray[rowOff + x] / denom) * 255;
            if (norm > 255) norm = 255;
            let val = (norm - 102) * contrastScale;
            if (val < 0) val = 0;
            else if (val > 255) val = 255;
            const u = val | 0;
            out[rowOff + x] = u;
            if (u < 208) dark[rowOff + x] = 1;
          }
        }

        // 2) Two-pass table gridline & intersection suppression (safer horizontal threshold on cropped single columns!)
        const minHLen = isCropped ? Math.max(85, Math.round(W * 0.42)) : Math.max(55, Math.round(W * 0.13));
        const minVLen = isCropped ? Math.max(65, Math.round(H * 0.08)) : Math.max(45, Math.round(H * 0.09));
        const horizMask = new Uint8Array(N);
        const vertMask = new Uint8Array(N);

        for (let y = 0; y < H; y++) {
          const rowOff = y * W;
          let run = 0;
          for (let x = 0; x <= W; x++) {
            if (x < W && dark[rowOff + x]) {
              run++;
            } else {
              if (run >= minHLen) {
                for (let k = x - run; k < x; k++) horizMask[rowOff + k] = 1;
              }
              run = 0;
            }
          }
        }

        for (let x = 0; x < W; x++) {
          let run = 0;
          for (let y = 0; y <= H; y++) {
            if (y < H && dark[y * W + x]) {
              run++;
            } else {
              if (run >= minVLen) {
                for (let k = y - run; k < y; k++) vertMask[k * W + x] = 1;
              }
              run = 0;
            }
          }
        }

        // Dilate horizontal gridlines vertically (+-2px) and vertical gridlines horizontally (+-2px)
        const gridHHalo = new Uint8Array(N);
        const gridVHalo = new Uint8Array(N);
        for (let y = 0; y < H; y++) {
          const rowOff = y * W;
          for (let x = 0; x < W; x++) {
            const idx = rowOff + x;
            if (horizMask[idx]) {
              const yA = y > 2 ? y - 2 : 0;
              const yB = y + 2 < H ? y + 2 : H - 1;
              for (let yy = yA; yy <= yB; yy++) gridHHalo[yy * W + x] = 1;
            }
            if (vertMask[idx]) {
              const xA = x > 2 ? x - 2 : 0;
              const xB = x + 2 < W ? x + 2 : W - 1;
              for (let xx = xA; xx <= xB; xx++) gridVHalo[rowOff + xx] = 1;
            }
          }
        }

        const nonGridInk = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          if (dark[i] && !gridHHalo[i] && !gridVHalo[i]) nonGridInk[i] = 1;
        }

        // Erase gridlines where they don't collide with non-grid text ink, AND always erase intersections
        for (let y = 0; y < H; y++) {
          const rowOff = y * W;
          for (let x = 0; x < W; x++) {
            const idx = rowOff + x;
            let erase = false;

            if (gridHHalo[idx]) {
              if (gridVHalo[idx]) {
                erase = true;
              } else {
                let touchesText = false;
                for (let d = 3; d <= 6; d++) {
                  if ((y >= d && nonGridInk[(y - d) * W + x]) || (y + d < H && nonGridInk[(y + d) * W + x])) {
                    touchesText = true;
                    break;
                  }
                }
                if (!touchesText) erase = true;
              }
            }

            if (!erase && gridVHalo[idx]) {
              if (gridHHalo[idx]) {
                erase = true;
              } else {
                let touchesText = false;
                for (let d = 3; d <= 6; d++) {
                  if ((x >= d && nonGridInk[rowOff + x - d]) || (x + d < W && nonGridInk[rowOff + x + d])) {
                    touchesText = true;
                    break;
                  }
                }
                if (!touchesText) erase = true;
              }
            }

            // Erase small intersection corners (+-3px around where horizontal & vertical grid halos meet)
            if (!erase && dark[idx]) {
              let nearH = false;
              let nearV = false;
              for (let d = -3; d <= 3; d++) {
                const xx = x + d;
                if (xx >= 0 && xx < W && gridHHalo[rowOff + xx]) nearH = true;
                const yy = y + d;
                if (yy >= 0 && yy < H && gridVHalo[yy * W + x]) nearV = true;
              }
              if (nearH && nearV) erase = true;
            }

            if (erase) out[idx] = 255;
          }
        }

        // Clean thin outer edge shadow frame on uncropped photos
        if (!isCropped) {
          const edge = 6;
          for (let y = 0; y < H; y++) {
            const rowOff = y * W;
            const isBorderY = y < edge || y >= H - edge;
            for (let x = 0; x < W; x++) {
              if (isBorderY || x < edge || x >= W - edge) {
                out[rowOff + x] = 255;
              }
            }
          }
        }

        for (let i = 0, p = 0; i < N; i++, p += 4) {
          const u = out[i];
          rgba[p] = u;
          rgba[p + 1] = u;
          rgba[p + 2] = u;
          rgba[p + 3] = 255;
        }
        wCtx.putImageData(imgData, 0, 0);

        // Fast preview of cleaned B&W image for the crop editor
        const prevMax = 840;
        const pScale = Math.min(1, prevMax / Math.max(W, H, 1));
        const prevCanvas = document.createElement('canvas');
        prevCanvas.width = Math.max(1, Math.round(W * pScale));
        prevCanvas.height = Math.max(1, Math.round(H * pScale));
        prevCanvas.getContext('2d').drawImage(workCanvas, 0, 0, prevCanvas.width, prevCanvas.height);
        const cleanedPreviewUrl = prevCanvas.toDataURL('image/jpeg', 0.86);

        // 3) Build high-DPI padded PNG strips (automatically slices tall narrow columns along row gaps!)
        const pad = 28;
        const processedChunks = buildOcrStripsFromCanvas(workCanvas, out, W, H, pad);
        const processedDataUrl = processedChunks[0];

        resolve({
          origDataUrl,
          displayDataUrl,
          aiDataUrl,
          cleanedPreviewUrl,
          processedDataUrl,
          processedChunks,
          origWidth: rotW,
          origHeight: rotH,
          width: W + pad * 2,
          height: H + pad * 2
        });
      } catch {
        resolve({
          origDataUrl,
          displayDataUrl: origDataUrl,
          aiDataUrl: origDataUrl,
          cleanedPreviewUrl: origDataUrl,
          processedDataUrl: origDataUrl,
          processedChunks: [origDataUrl],
          origWidth: img.width || 0,
          origHeight: img.height || 0,
          width: img.width || 0,
          height: img.height || 0
        });
      }
    };
    img.src = origDataUrl;
  });
}

function preprocessImageForOcr(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      processOcrImageCanvas(reader.result, 0, null)
        .then(resolve)
        .catch(() =>
          resolve({
            origDataUrl: reader.result,
            displayDataUrl: reader.result,
            aiDataUrl: reader.result,
            cleanedPreviewUrl: reader.result,
            processedDataUrl: reader.result,
            processedChunks: [reader.result],
            origWidth: 0,
            origHeight: 0
          })
        );
    };
    reader.readAsDataURL(file);
  });
}

/* ==========================================================================
   محرّك القراءة: Tesseract.js v5 عربي صافي + Gemini Vision اختياري
   ========================================================================== */
function ensureTesseractSdk() {
  if (
    window.Tesseract &&
    (typeof window.Tesseract.createWorker === 'function' || typeof window.Tesseract.recognize === 'function')
  ) {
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
        reject(new Error('تعذر تحميل محرّك القراءة من الإنترنت — يمكنك استخدام زر "لصق من عدسة Google" أدناه'));
      };
      document.head.appendChild(s);
    });
  }
  return ocrScriptPromise;
}

function extractTextFromTesseractResult(result, tab = 'names') {
  const lines = result?.data?.lines;
  if (Array.isArray(lines) && lines.length > 0) {
    const kept = [];
    lines.forEach((ln) => {
      const txt = String(ln?.text || '').trim();
      if (!txt) return;
      const conf = Number(ln?.confidence);
      const arWords = (txt.match(new RegExp(`[${ARABIC_LETTER_CLASS}]{3,}`, 'g')) || []).length;
      const hasDigits = /\d/.test(arabicDigitsToWestern(txt));
      // Filter catastrophic low-confidence noise lines with no recognizable Arabic word
      if (!Number.isNaN(conf) && conf < 22 && arWords === 0 && (tab === 'names' || !hasDigits)) {
        return;
      }
      kept.push(txt);
    });
    if (kept.length > 0) return kept.join('\n');
  }
  return String(result?.data?.text || '').trim();
}

function mapTesseractProgressLabel(status) {
  if (status === 'loading tesseract core') return 'جاري تهيئة محرّك القراءة...';
  if (status === 'loading language traineddata' || status === 'initializing api') {
    return 'جاري تحميل نموذج اللغة العربية الصافية (لأول مرة فقط)...';
  }
  if (status === 'recognizing text') return 'جاري قراءة الأسماء العربية بدقة عالية...';
  return 'جاري معالجة الصورة...';
}

async function runGeminiVisionOcr(base64DataUrl, mode, apiKey) {
  const parts = String(base64DataUrl || '').split(',');
  const header = parts[0] || '';
  const cleanB64 = parts[1] || '';
  if (!cleanB64) throw new Error('لم يتم تحميل الصورة بعد');
  const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const prompt =
    mode === 'grades'
      ? 'اقرأ هذه الصورة لسجل درجات مدرسي عراقي (مطبوع أو بخط اليد، حتى لو كانت الصورة مائلة أو فيها ظلال). أخرج كل طالب في سطر مستقل بصيغة: الاسم الكامل - الدرجة (أو الدرجات مفصولة بمسافة). استخدم أرقاماً إنجليزية 0-9 فقط، وبدون أي شرح أو نص إضافي أو علامات markdown.'
      : 'اقرأ أسماء الطلاب فقط من هذه الصورة لسجل مدرسي عراقي (مطبوع أو بخط اليد، حتى لو كانت الصورة مائلة أو فيها ظلال أو أعمدة كثيرة). أخرج كل اسم طالب ثلاثي أو رباعي في سطر مستقل بالترتيب، بدون أرقام تسلسلية وبدون عناوين الجدول وبدون أي شرح إضافي.';

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastStatus = 0;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: cleanB64 } }
            ]
          }
        ]
      })
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
      if (!text.trim()) throw new Error('لم يتمكن الذكاء الاصطناعي من قراءة نص واضح في الصورة');
      return text.trim();
    }
    lastStatus = res.status;
    // Retry fallback model only on 404 / 400 (model availability); stop immediately on 401/403 key errors
    if (res.status !== 404 && res.status !== 400) break;
  }

  throw new Error(`تعذر الاتصال بـ Gemini Vision (رمز ${lastStatus}) — تحقق من مفتاح API في الإعدادات`);
}

async function runBrowserTesseractOcr(imageDataUrl, onProgress, options = {}) {
  await ensureTesseractSdk();
  const psm = String(options.psm || '4');
  const tab = options.tab || 'names';
  const logger = (m) => {
    if (typeof onProgress !== 'function') return;
    const pct = Math.round((Number(m.progress) || 0) * 100);
    onProgress(pct, mapTesseractProgressLabel(m.status));
  };

  if (typeof window.Tesseract.createWorker === 'function') {
    const worker = await window.Tesseract.createWorker('ara', 1, { logger });
    try {
      await worker.setParameters({
        tessedit_pageseg_mode: psm,
        user_defined_dpi: '300'
      });
      const result = await worker.recognize(imageDataUrl);
      return extractTextFromTesseractResult(result, tab);
    } finally {
      if (typeof worker.terminate === 'function') {
        await worker.terminate();
      }
    }
  }

  const result = await window.Tesseract.recognize(imageDataUrl, 'ara', { logger });
  return extractTextFromTesseractResult(result, tab);
}

/* ==========================================================================
   واجهة استوديو الاستيراد من الصور والنصوص + القص والتدوير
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
    editingImageIdx: null,
    cropDraft: { top: 0, right: 0, bottom: 0, left: 0, rotateDeg: 0, previewUrl: '', cleanedUrl: '', showCleaned: false },
    showQuickAddCol: false,
    quickColName: '',
    quickColMax: 10,
    quickColInclude: true,
    rawText: '',
    lastQualityWarning: '',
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

function renderOcrCropEditorHtml() {
  const s = ocrModalState;
  const idx = s.editingImageIdx;
  const im = s.images[idx];
  if (!im) return '';
  const d = s.cropDraft;
  const tPct = Math.round(d.top * 100);
  const bPct = Math.round(d.bottom * 100);
  const rPct = Math.round(d.right * 100);
  const lPct = Math.round(d.left * 100);

  return `
    <div class="ocr-crop-editor" id="ocr-crop-editor">
      <div class="ocr-crop-head">
        <div>
          <strong style="font-size:0.86rem; color:var(--primary);">✂ قص وتدوير الصورة (${idx + 1})</strong>
          <div class="item-meta">اسحب بإصبعك فوق عمود الأسماء فقط أو اختر قالباً جاهزاً للحصول على قراءة دقيقة</div>
        </div>
        <button type="button" class="btn btn-xs btn-secondary" onclick="closeOcrCropEditor()">← رجوع</button>
      </div>

      <div class="col-preset-chips" style="margin-bottom:8px;">
        <button type="button" class="col-preset-chip" onclick="ocrCropSetPreset(0.08, 0.03, 0.04, 0.68)">📒 أسماء سجل المدرس (أقصى اليمين)</button>
        <button type="button" class="col-preset-chip" onclick="ocrCropSetPreset(0.10, 0.02, 0.04, 0.50)">📝 النصف الأيمن</button>
        <button type="button" class="col-preset-chip" onclick="ocrCropSetPreset(0.10, 0.02, 0.04, 0.04)">📊 الأسماء + الدرجات</button>
        <button type="button" class="col-preset-chip" onclick="ocrCropSetPreset(0, 0, 0, 0)">📄 الكل</button>
        <button type="button" class="col-preset-chip" onclick="ocrCropRotateDraft()">↻ تدوير 90° (${d.rotateDeg}°)</button>
        <button type="button" class="col-preset-chip ${d.showCleaned ? 'active-chip' : ''}" onclick="toggleOcrCropCleanedPreview()">
          ${d.showCleaned ? '🖼 إخفاء التنظيف' : '👁 معاينة التنظيف'}
        </button>
      </div>

      ${
        d.showCleaned && d.cleanedUrl
          ? `
        <div class="ocr-crop-stage-wrap" style="flex-direction:column; gap:6px;">
          <div style="font-size:0.7rem; color:#cbd5e1; font-weight:700;">معاينة الصورة بعد القص وإزالة الظلال وخطوط الجدول (ما سيقرأه المحرّك):</div>
          <img src="${d.cleanedUrl}" alt="معاينة التنظيف" class="ocr-crop-img" style="max-height:300px; background:#fff;" />
        </div>
      `
          : `
        <div class="ocr-crop-stage-wrap">
          <div class="ocr-crop-stage" id="ocr-crop-stage"
               onpointerdown="startOcrCropPointerDrag(event)"
               onpointermove="moveOcrCropPointerDrag(event)"
               onpointerup="endOcrCropPointerDrag(event)"
               onpointercancel="endOcrCropPointerDrag(event)">
            <img src="${d.previewUrl || im.origDataUrl}" alt="معاينة القص" class="ocr-crop-img" draggable="false" />
            <div id="ocr-mask-top" class="ocr-crop-mask" style="top:0; left:0; right:0; height:${tPct}%;"></div>
            <div id="ocr-mask-bottom" class="ocr-crop-mask" style="bottom:0; left:0; right:0; height:${bPct}%;"></div>
            <div id="ocr-mask-left" class="ocr-crop-mask" style="top:${tPct}%; bottom:${bPct}%; left:0; width:${lPct}%;"></div>
            <div id="ocr-mask-right" class="ocr-crop-mask" style="top:${tPct}%; bottom:${bPct}%; right:0; width:${rPct}%;"></div>
            <div id="ocr-crop-frame" class="ocr-crop-frame" style="top:${tPct}%; right:${rPct}%; bottom:${bPct}%; left:${lPct}%;"></div>
          </div>
        </div>
      `
      }

      <div class="ocr-crop-sliders">
        <label class="ocr-crop-slider-row">
          <span>قص الأعلى (<strong id="ocr-lbl-top">${tPct}%</strong>)</span>
          <input id="ocr-sl-top" type="range" min="0" max="84" value="${tPct}" oninput="ocrCropSliderInput('top', this.value)" />
        </label>
        <label class="ocr-crop-slider-row">
          <span>قص الأسفل (<strong id="ocr-lbl-bottom">${bPct}%</strong>)</span>
          <input id="ocr-sl-bottom" type="range" min="0" max="84" value="${bPct}" oninput="ocrCropSliderInput('bottom', this.value)" />
        </label>
        <label class="ocr-crop-slider-row">
          <span>قص اليمين (<strong id="ocr-lbl-right">${rPct}%</strong>)</span>
          <input id="ocr-sl-right" type="range" min="0" max="84" value="${rPct}" oninput="ocrCropSliderInput('right', this.value)" />
        </label>
        <label class="ocr-crop-slider-row">
          <span>قص اليسار (<strong id="ocr-lbl-left">${lPct}%</strong>)</span>
          <input id="ocr-sl-left" type="range" min="0" max="84" value="${lPct}" oninput="ocrCropSliderInput('left', this.value)" />
        </label>
      </div>

      <div style="display:flex; gap:8px; margin-top:10px;">
        <button type="button" id="btn-apply-ocr-crop" class="btn btn-emerald" style="flex:1;" onclick="applyOcrCropEditor()">✓ تطبيق القص ومعالجة الصورة</button>
        <button type="button" class="btn btn-secondary" onclick="closeOcrCropEditor()">إلغاء</button>
      </div>
    </div>
  `;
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

  if (s.editingImageIdx !== null && s.images[s.editingImageIdx]) {
    openModal('✂ قص وتدوير الصورة قبل القراءة', renderOcrCropEditorHtml());
    return;
  }

  const hasGeminiKey = Boolean(state.settings?.geminiApiKey?.trim());
  const imgCount = s.images.length;
  const quickPresets = getOcrColPresets().slice(0, 8);
  const hasUncroppedWide = s.tab === 'names' && s.images.some((im) => !hasCustomOcrCrop(im.crop) && im.origWidth > im.origHeight * 1.05);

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
    const readyCount = s.extractedGrades.filter(
      (x) => x.checked && x.studentId && x.selectedScore !== '' && !Number.isNaN(Number(x.selectedScore))
    ).length;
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
        <div class="item-meta">تنظيف تلقائي للظلال وخطوط الجداول + قص عمود الأسماء باللمس + قراءة عربية صافية</div>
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
              const isCropped = hasCustomOcrCrop(im.crop);
              const needsCropHint = s.tab === 'names' && !isCropped && im.origWidth > im.origHeight * 1.05;
              return `
                <div class="ocr-thumb-card ${im.status === 'reading' ? 'is-reading' : ''}">
                  <div class="ocr-thumb-head">
                    <span class="badge badge-navy" style="font-size:0.64rem; padding:1px 6px;">صورة ${idx + 1}${isCropped ? ' ✂' : ''}</span>
                    <span class="badge ${st.cls}" style="font-size:0.62rem; padding:1px 6px;">${st.txt}</span>
                  </div>
                  <img src="${im.displayDataUrl || im.origDataUrl}" alt="صورة ${idx + 1}" class="ocr-thumb-img" onclick="openOcrCropEditor(${idx})" style="cursor:pointer;" title="اضغط لقص وتدوير الصورة" />
                  ${needsCropHint ? '<div class="ocr-thumb-hint">⚠️ قص عمود الأسماء أو دوّر</div>' : ''}
                  <div class="ocr-thumb-tools">
                    <button type="button" class="btn btn-xs ${needsCropHint ? 'btn-gold' : 'btn-secondary'}" title="قص عمود الأسماء" onclick="openOcrCropEditor(${idx})" ${s.busy ? 'disabled' : ''}>✂ قص</button>
                    <button type="button" class="btn btn-xs btn-secondary" title="تدوير 90 درجة" onclick="ocrRotateImage(${idx})" ${s.busy ? 'disabled' : ''}>↻ تدوير</button>
                  </div>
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

      <div class="${hasUncroppedWide ? 'warn-banner' : 'info-banner'}" style="margin-bottom:8px; font-size:0.73rem;">
        ${
          hasUncroppedWide
            ? '⚠️ <strong>تنبيه مهم للسجلات العريضة:</strong> اضغط <strong>✂ قص</strong> على كل صورة وحدّد <strong>عمود الأسماء فقط</strong> (أو <strong>↻ تدوير</strong> إذا الصورة مائلة بالعرض) حتى تخرج الأسماء العربية صافية 100% بدون رموز.'
            : '💡 <strong>لأدق نتيجة:</strong> قصّ عمود الأسماء فقط بالزر <strong>✂ قص</strong> وتأكد أن الصورة عمودية غير مائلة. ولأسرع وأدق قراءة من <strong>السجل الورقي</strong> انسخ النص من <strong>عدسة Google</strong> أو المعرض واضغط <strong>📋 لصق سريع</strong> أدناه.'
        }
      </div>

      <div style="display:flex; gap:6px; margin-bottom:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="flex:1;" onclick="triggerOcrRecognition(false)" ${s.busy ? 'disabled' : ''}>
          ${s.busy ? '⏳ جاري قراءة الصور...' : imgCount > 1 ? `🔍 قراءة جميع الصور (${imgCount}) تلقائياً (مجاني)` : '🔍 قراءة الصورة تلقائياً (مجاني)'}
        </button>
        ${
          hasGeminiKey
            ? `<button type="button" class="btn btn-gold" onclick="triggerOcrRecognition(true)" ${s.busy ? 'disabled' : ''}>✨ قراءة AI ${imgCount > 1 ? `(${imgCount})` : '(دقة عالية)'}</button>`
            : ''
        }
      </div>
    `;

  openModal(
    '📷 الاستيراد الذكي من صور / نص (v6)',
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

      <button type="button" class="btn btn-gold btn-sm btn-block" style="margin-bottom:10px; white-space:normal; line-height:1.45; height:auto; padding:8px 12px; text-align:center;" onclick="ocrPasteFromClipboard()" ${s.busy ? 'disabled' : ''}>
        📋 لصق سريع من عدسة Google أو المعرض (الأدق للسجل الورقي)
      </button>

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

      ${
        s.lastQualityWarning && !s.busy
          ? `<div class="warn-banner" id="ocr-quality-warn">${escapeHTML(s.lastQualityWarning)}</div>`
          : ''
      }

      <details style="margin-bottom:10px;" ${imgCount === 0 || (s.tab === 'names' ? s.extractedNames.length === 0 : s.extractedGrades.length === 0) ? 'open' : ''}>
        <summary style="cursor:pointer; font-size:0.78rem; font-weight:800; color:var(--primary); margin-bottom:6px;">
          ✍️ تعديل النص المقروء أو اللصق اليدوي
        </summary>
        <textarea id="ocr-raw-textarea" class="textarea" rows="4" placeholder="${s.tab === 'names' ? 'مثال:\n1- مصطفى أحمد كريم\n2- زينب حيدر علي\n3- حسين عباس جاسم' : 'مثال (أسماء ودرجات):\nمصطفى أحمد كريم 88\nزينب حيدر علي 95\n\nأو درجات فقط بالتسلسل:\n88\n95\n74'}" oninput="ocrModalState.rawText = this.value">${escapeHTML(s.rawText)}</textarea>
        <div style="display:flex; gap:6px; margin-top:6px;">
          <button type="button" id="btn-ocr-paste-clip" class="btn btn-sm btn-gold" onclick="ocrPasteFromClipboard()">📋 لصق من الحافظة</button>
          <button type="button" class="btn btn-sm btn-secondary" style="flex:1;" onclick="ocrReParseCurrentText(true)">
            ⚡ استخراج وتحليل ${s.tab === 'names' ? 'الأسماء' : 'الدرجات'}
          </button>
        </div>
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
      const res = await preprocessImageForOcr(file);
      ocrModalState.images.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name || `صورة ${ocrModalState.images.length + 1}`,
        origDataUrl: res.origDataUrl,
        displayDataUrl: res.displayDataUrl || res.origDataUrl,
        aiDataUrl: res.aiDataUrl || res.origDataUrl,
        cleanedPreviewUrl: res.cleanedPreviewUrl || res.processedDataUrl,
        processedDataUrl: res.processedDataUrl,
        processedChunks: res.processedChunks || [res.processedDataUrl],
        origWidth: res.origWidth || 0,
        origHeight: res.origHeight || 0,
        rotateDeg: 0,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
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

  ocrModalState.lastQualityWarning = '';
  renderPhotoImportModal();
  const total = ocrModalState.images.length;
  showToast(
    added === 1
      ? `تم تحميل الصورة (الإجمالي: ${total}) — اضغط "✂ قص" لتحديد عمود الأسماء أو "قراءة"`
      : `تم تحميل (${added}) صور بنجاح (الإجمالي: ${total}) — قصّ عمود الأسماء ثم اضغط "قراءة"`,
    'success'
  );
}

async function ocrRotateImage(idx) {
  const im = ocrModalState.images[idx];
  if (!im || ocrModalState.busy) return;
  im.rotateDeg = ((Number(im.rotateDeg) || 0) + 90) % 360;
  const res = await processOcrImageCanvas(im.origDataUrl, im.rotateDeg, im.crop);
  im.displayDataUrl = res.displayDataUrl;
  im.aiDataUrl = res.aiDataUrl;
  im.cleanedPreviewUrl = res.cleanedPreviewUrl;
  im.processedDataUrl = res.processedDataUrl;
  im.processedChunks = res.processedChunks || [res.processedDataUrl];
  im.origWidth = res.origWidth || im.origWidth;
  im.origHeight = res.origHeight || im.origHeight;
  im.status = 'pending';
  im.rawText = '';
  ocrModalState.lastQualityWarning = '';
  renderPhotoImportModal();
  showToast(`تم تدوير الصورة (${idx + 1}) إلى ${im.rotateDeg}° وإعادة معالجتها ✓`, 'success');
}

async function openOcrCropEditor(idx) {
  const im = ocrModalState.images[idx];
  if (!im || ocrModalState.busy) return;
  const c = clampCropRect(im.crop);
  const rotateDeg = Number(im.rotateDeg) || 0;
  const previewUrl = await renderRotatedPreviewDataUrl(im.origDataUrl, rotateDeg);
  ocrModalState.editingImageIdx = idx;
  ocrModalState.cropDraft = { ...c, rotateDeg, previewUrl, cleanedUrl: '', showCleaned: false };
  renderPhotoImportModal();
}

function closeOcrCropEditor() {
  ocrCropDragState = null;
  ocrModalState.editingImageIdx = null;
  renderPhotoImportModal();
}

function startOcrCropPointerDrag(e) {
  const stage = document.getElementById('ocr-crop-stage');
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  ocrCropDragState = { pointerId: e.pointerId, startX: x, startY: y, rect };
  try {
    stage.setPointerCapture(e.pointerId);
  } catch {
    // Ignore pointer capture errors on unsupported browsers
  }
}

function moveOcrCropPointerDrag(e) {
  if (!ocrCropDragState || e.pointerId !== ocrCropDragState.pointerId) return;
  const { startX, startY, rect } = ocrCropDragState;
  const curX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const curY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  if (Math.abs(curX - startX) < 0.03 && Math.abs(curY - startY) < 0.03) return;
  const c = clampCropRect({
    top: Math.min(startY, curY),
    bottom: 1 - Math.max(startY, curY),
    left: Math.min(startX, curX),
    right: 1 - Math.max(startX, curX)
  });
  ocrModalState.cropDraft.top = c.top;
  ocrModalState.cropDraft.bottom = c.bottom;
  ocrModalState.cropDraft.left = c.left;
  ocrModalState.cropDraft.right = c.right;
  ocrModalState.cropDraft.cleanedUrl = '';
  syncOcrCropDom();
}

function endOcrCropPointerDrag(e) {
  if (!ocrCropDragState || e.pointerId !== ocrCropDragState.pointerId) return;
  const stage = document.getElementById('ocr-crop-stage');
  try {
    stage?.releasePointerCapture(e.pointerId);
  } catch {
    // Ignore
  }
  ocrCropDragState = null;
}

async function toggleOcrCropCleanedPreview() {
  const idx = ocrModalState.editingImageIdx;
  const im = ocrModalState.images[idx];
  if (!im) return;
  const d = ocrModalState.cropDraft;
  if (d.showCleaned) {
    d.showCleaned = false;
    renderPhotoImportModal();
    return;
  }
  const safeCrop = clampCropRect(d);
  const res = await processOcrImageCanvas(im.origDataUrl, d.rotateDeg, safeCrop);
  d.cleanedUrl = res.cleanedPreviewUrl || res.processedDataUrl;
  d.showCleaned = true;
  renderPhotoImportModal();
}

function syncOcrCropDom() {
  const d = ocrModalState.cropDraft;
  const t = Math.round(d.top * 100);
  const b = Math.round(d.bottom * 100);
  const r = Math.round(d.right * 100);
  const l = Math.round(d.left * 100);

  const mTop = document.getElementById('ocr-mask-top');
  const mBot = document.getElementById('ocr-mask-bottom');
  const mLeft = document.getElementById('ocr-mask-left');
  const mRight = document.getElementById('ocr-mask-right');
  const frame = document.getElementById('ocr-crop-frame');

  if (mTop) mTop.style.height = `${t}%`;
  if (mBot) mBot.style.height = `${b}%`;
  if (mLeft) {
    mLeft.style.top = `${t}%`;
    mLeft.style.bottom = `${b}%`;
    mLeft.style.width = `${l}%`;
  }
  if (mRight) {
    mRight.style.top = `${t}%`;
    mRight.style.bottom = `${b}%`;
    mRight.style.width = `${r}%`;
  }
  if (frame) {
    frame.style.top = `${t}%`;
    frame.style.right = `${r}%`;
    frame.style.bottom = `${b}%`;
    frame.style.left = `${l}%`;
  }

  const lt = document.getElementById('ocr-lbl-top');
  const lb = document.getElementById('ocr-lbl-bottom');
  const lr = document.getElementById('ocr-lbl-right');
  const ll = document.getElementById('ocr-lbl-left');
  if (lt) lt.textContent = `${t}%`;
  if (lb) lb.textContent = `${b}%`;
  if (lr) lr.textContent = `${r}%`;
  if (ll) ll.textContent = `${l}%`;

  const st = document.getElementById('ocr-sl-top');
  const sb = document.getElementById('ocr-sl-bottom');
  const sr = document.getElementById('ocr-sl-right');
  const sl = document.getElementById('ocr-sl-left');
  if (st) st.value = String(t);
  if (sb) sb.value = String(b);
  if (sr) sr.value = String(r);
  if (sl) sl.value = String(l);
}

function ocrCropSliderInput(edge, pctVal) {
  const d = ocrModalState.cropDraft;
  const v = Math.max(0, Math.min(0.85, (Number(pctVal) || 0) / 100));
  if (edge === 'top') {
    d.top = Math.min(v, Math.max(0, 0.88 - d.bottom));
  } else if (edge === 'bottom') {
    d.bottom = Math.min(v, Math.max(0, 0.88 - d.top));
  } else if (edge === 'right') {
    d.right = Math.min(v, Math.max(0, 0.88 - d.left));
  } else if (edge === 'left') {
    d.left = Math.min(v, Math.max(0, 0.88 - d.right));
  }
  d.cleanedUrl = '';
  if (d.showCleaned) {
    d.showCleaned = false;
    renderPhotoImportModal();
  } else {
    syncOcrCropDom();
  }
}

function ocrCropSetPreset(top, right, bottom, left) {
  const c = clampCropRect({ top, right, bottom, left });
  ocrModalState.cropDraft.top = c.top;
  ocrModalState.cropDraft.right = c.right;
  ocrModalState.cropDraft.bottom = c.bottom;
  ocrModalState.cropDraft.left = c.left;
  ocrModalState.cropDraft.cleanedUrl = '';
  if (ocrModalState.cropDraft.showCleaned) {
    ocrModalState.cropDraft.showCleaned = false;
    renderPhotoImportModal();
  } else {
    syncOcrCropDom();
  }
}

async function ocrCropRotateDraft() {
  const idx = ocrModalState.editingImageIdx;
  const im = ocrModalState.images[idx];
  if (!im) return;
  ocrModalState.cropDraft.rotateDeg = (ocrModalState.cropDraft.rotateDeg + 90) % 360;
  ocrModalState.cropDraft.previewUrl = await renderRotatedPreviewDataUrl(im.origDataUrl, ocrModalState.cropDraft.rotateDeg);
  ocrModalState.cropDraft.cleanedUrl = '';
  ocrModalState.cropDraft.showCleaned = false;
  renderPhotoImportModal();
}

async function applyOcrCropEditor() {
  const idx = ocrModalState.editingImageIdx;
  const im = ocrModalState.images[idx];
  if (!im) return;
  const d = ocrModalState.cropDraft;
  const safeCrop = clampCropRect(d);
  im.rotateDeg = d.rotateDeg;
  im.crop = safeCrop;
  const res = await processOcrImageCanvas(im.origDataUrl, im.rotateDeg, im.crop);
  im.displayDataUrl = res.displayDataUrl;
  im.aiDataUrl = res.aiDataUrl;
  im.cleanedPreviewUrl = res.cleanedPreviewUrl;
  im.processedDataUrl = res.processedDataUrl;
  im.processedChunks = res.processedChunks || [res.processedDataUrl];
  im.origWidth = res.origWidth || im.origWidth;
  im.origHeight = res.origHeight || im.origHeight;
  im.status = 'pending';
  im.rawText = '';
  ocrCropDragState = null;
  ocrModalState.editingImageIdx = null;
  ocrModalState.lastQualityWarning = '';
  renderPhotoImportModal();
  showToast('تم تطبيق القص وتنظيف الصورة — اضغط الآن "قراءة" ✓', 'success');
}

function ocrMoveImage(idx, dir) {
  const imgs = ocrModalState.images;
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= imgs.length) return;
  const [moved] = imgs.splice(idx, 1);
  imgs.splice(next, 0, moved);
  ocrModalState.editingImageIdx = null;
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
  ocrModalState.editingImageIdx = null;
  if (removed?.rawText) {
    ocrModalState.rawText = imgs.map((im) => im.rawText).filter(Boolean).join('\n');
    ocrReParseCurrentText(false);
  } else {
    renderPhotoImportModal();
  }
}

function ocrClearImages() {
  ocrModalState.images = [];
  ocrModalState.editingImageIdx = null;
  ocrModalState.lastQualityWarning = '';
  renderPhotoImportModal();
}

async function ocrPasteFromClipboard() {
  try {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      throw new Error('no-api');
    }
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      showToast('الحافظة فارغة — انسخ الأسماء أولاً من عدسة Google أو المعرض ثم اضغط لصق', 'error');
      return;
    }
    ocrModalState.rawText = text.trim();
    ocrModalState.lastQualityWarning = '';
    ocrReParseCurrentText(true);
    showToast('تم لصق النص وتحليله بنجاح ✓', 'success');
  } catch {
    const ta = document.getElementById('ocr-raw-textarea');
    if (ta) {
      const det = ta.closest('details');
      if (det) det.open = true;
      ta.focus();
      showToast('اضغط مطوّلاً داخل مربع النص واختر "لصق" ثم اضغط "استخراج وتحليل"', 'info');
    } else {
      showToast('تعذر الوصول التلقائي للحافظة — الصق النص داخل المربع يدوياً', 'info');
    }
  }
}

async function triggerOcrRecognition(useGemini = false) {
  const imgs = ocrModalState.images;
  if (!imgs.length || ocrModalState.busy) return;
  const total = imgs.length;
  const apiKey = state.settings?.geminiApiKey?.trim() || '';
  const runAi = Boolean(useGemini && apiKey);

  ocrModalState.busy = true;
  ocrModalState.editingImageIdx = null;
  ocrModalState.lastQualityWarning = '';
  ocrModalState.progressPct = 5;
  ocrModalState.progressMsg = runAi
    ? `جاري التحليل الذكي للصورة 1 من ${total}...`
    : `جاري تجهيز محرّك القراءة العربية الصافية (${total} ${total === 1 ? 'صورة' : 'صور'})...`;
  imgs.forEach((im) => {
    im.status = 'pending';
    im.rawText = '';
  });
  renderPhotoImportModal();

  let doneCount = 0;
  let lastError = '';
  let sharedWorker = null;
  let activeUnit = 0;
  const totalUnits = runAi
    ? total
    : imgs.reduce((sum, im) => sum + Math.max(1, Array.isArray(im.processedChunks) ? im.processedChunks.length : 1), 0);

  const updateProgressUi = (pct, msg, imgIdx = 0, chunkInfo = '') => {
    const overallPct = Math.max(2, Math.min(99, Math.round(((activeUnit + pct / 100) / Math.max(1, totalUnits)) * 100)));
    const prefix = total > 1 ? `صورة ${imgIdx + 1} من ${total}${chunkInfo}: ` : chunkInfo ? `${chunkInfo.trim()}: ` : '';
    const fullMsg = `${prefix}${msg}`;
    ocrModalState.progressPct = overallPct;
    ocrModalState.progressMsg = fullMsg;
    const fill = document.querySelector('.ocr-progress-fill');
    const lbl = document.querySelector('.ocr-progress-label');
    if (fill) fill.style.width = `${overallPct}%`;
    if (lbl) lbl.textContent = `${fullMsg} (${overallPct}%)`;
  };

  let curImgIdx = 0;
  let curChunkInfo = '';

  try {
    if (!runAi) {
      await ensureTesseractSdk();
      if (typeof window.Tesseract.createWorker === 'function') {
        sharedWorker = await window.Tesseract.createWorker('ara', 1, {
          logger: (m) => {
            const pct = Math.round((Number(m.progress) || 0) * 100);
            updateProgressUi(pct, mapTesseractProgressLabel(m.status), curImgIdx, curChunkInfo);
          }
        });
      }
    }

    for (let i = 0; i < total; i++) {
      curImgIdx = i;
      const im = imgs[i];
      im.status = 'reading';
      ocrModalState.progressPct = Math.max(5, Math.round((activeUnit / Math.max(1, totalUnits)) * 100));
      ocrModalState.progressMsg = runAi
        ? `جاري التحليل الذكي للصورة ${i + 1} من ${total}...`
        : `جاري قراءة الصورة ${i + 1} من ${total}...`;
      renderPhotoImportModal();

      try {
        let text = '';
        if (runAi) {
          text = await runGeminiVisionOcr(im.aiDataUrl || im.displayDataUrl || im.origDataUrl, ocrModalState.tab, apiKey);
          activeUnit++;
        } else {
          const chunks =
            Array.isArray(im.processedChunks) && im.processedChunks.length > 0
              ? im.processedChunks
              : [im.processedDataUrl || im.origDataUrl];

          const recognizeChunk = async (chunkUrl, psm) => {
            if (sharedWorker) {
              await sharedWorker.setParameters({
                tessedit_pageseg_mode: psm,
                user_defined_dpi: '300'
              });
              const result = await sharedWorker.recognize(chunkUrl);
              return extractTextFromTesseractResult(result, ocrModalState.tab);
            }
            return runBrowserTesseractOcr(
              chunkUrl,
              (pct, msg) => updateProgressUi(pct, msg, i, curChunkInfo),
              { psm, tab: ocrModalState.tab }
            );
          };

          const chunkTexts = [];
          for (let c = 0; c < chunks.length; c++) {
            curChunkInfo = chunks.length > 1 ? ` (جزء ${c + 1}/${chunks.length})` : '';
            let chunkOut = await recognizeChunk(chunks[c], '4');
            // Automatic fallback to PSM 6 (uniform text block) if PSM 4 found zero valid names on a cropped strip
            if (
              ocrModalState.tab === 'names' &&
              hasCustomOcrCrop(im.crop) &&
              parseStudentNamesFromText(chunkOut, []).length === 0
            ) {
              const altOut = await recognizeChunk(chunks[c], '6');
              if (parseStudentNamesFromText(altOut, []).length > 0) {
                chunkOut = altOut;
              }
            }
            if (chunkOut && chunkOut.trim()) chunkTexts.push(chunkOut.trim());
            activeUnit++;
          }
          text = chunkTexts.join('\n');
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
    ocrReParseCurrentText(false);

    const extractedCount =
      ocrModalState.tab === 'names' ? ocrModalState.extractedNames.length : ocrModalState.extractedGrades.length;
    const rawNonEmptyLines = combined.split(/\r?\n/).filter((l) => l.trim()).length;

    if (doneCount === 0 && lastError) {
      showToast(lastError, 'error');
    } else if (!combined || extractedCount === 0) {
      ocrModalState.lastQualityWarning =
        '⚠️ لم تظهر أسماء عربية واضحة (تأكد أن الصورة عمودية وليست مائلة بالعرض، واضغط ✂ قص لتحديد عمود الأسماء فقط). ولأسرع نتيجة 100% للسجل الورقي انسخ الأسماء من عدسة Google أو المعرض واضغط (📋 لصق سريع).';
      renderPhotoImportModal();
      showToast('لم يُعثر على أسماء واضحة — جرّب "✂ قص" و"↻ تدوير" أو "📋 لصق سريع"', 'error');
    } else {
      if (ocrModalState.tab === 'names' && extractedCount < 3 && rawNonEmptyLines >= 5) {
        ocrModalState.lastQualityWarning =
          '💡 تم استخراج عدد قليل من الأسماء مقارنة بحجم الصورة — اضغط (✂ قص) وحدّد عمود الأسماء فقط، أو استخدم (📋 لصق سريع) من عدسة Google.';
        renderPhotoImportModal();
      }
      showToast(
        total > 1
          ? `تمت قراءة (${doneCount}) من (${total}) صور واستخراج (${extractedCount}) سجل عربي صافي ✓`
          : `تمت قراءة الصورة واستخراج (${extractedCount}) سجل بنجاح — راجعها ثم اضغط اعتماد ✓`,
        'success'
      );
    }
  } catch (err) {
    ocrModalState.busy = false;
    renderPhotoImportModal();
    showToast(err?.message || 'تعذرت قراءة الصور', 'error');
  } finally {
    if (sharedWorker && typeof sharedWorker.terminate === 'function') {
      try {
        await sharedWorker.terminate();
      } catch {
        // Ignore terminate cleanup errors
      }
    }
  }
}

function ocrReParseCurrentText(showFeedback = false) {
  const s = ocrModalState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const secStudents = cls && s.sectionId ? getSectionStudents(cls.id, s.sectionId) : [];

  if (s.tab === 'names') {
    s.extractedNames = parseStudentNamesFromText(s.rawText, secStudents);
    if (s.extractedNames.length > 0) s.lastQualityWarning = '';
    if (showFeedback && s.rawText.trim() && s.extractedNames.length === 0) {
      showToast('لم يتم التعرف على أسماء عربية صالحة — تأكد أن كل اسم في سطر مستقل', 'error');
    }
  } else {
    const parsed = parseGradesFromText(s.rawText, secStudents, s.gradeMode, s.scoreColIndex);
    s.maxScoreCols = parsed.maxScoreCols;
    s.extractedGrades = parsed.items;
    if (s.extractedGrades.length > 0) s.lastQualityWarning = '';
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
