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

const STAGE_LABELS = {
  term1: 'الفصل الأول',
  midyear: 'نصف السنة',
  term2: 'الفصل الثاني',
  final: 'آخر السنة',
  all: 'السجل الكامل'
};

const STAGE_SHORT_LABELS = {
  term1: 'ف1',
  midyear: 'نصف السنة',
  term2: 'ف2',
  final: 'آخر السنة'
};

function getColumnStage(col) {
  if (col?.stage && STAGE_SHORT_LABELS[col.stage]) return col.stage;
  const n = String(col?.name || '');
  if (/نصف\s*السنة|نصف\s*السنه/.test(n)) return 'midyear';
  if (/آخر\s*السنة|اخر\s*السنة|النهائي/.test(n)) return 'final';
  if (/ف2|الفصل\s*الثاني|فصل\s*ثاني/.test(n)) return 'term2';
  return 'term1';
}

function isMonthlyExamColumn(col) {
  if (!col) return false;
  if (col.isMonthlyExam === true) return true;
  if (col.isMonthlyExam === false) return false;
  const n = String(col.name || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
  return /الشهر\s*(الاول|الثاني|1|2)|شهر\s*(اول|ثاني|1|2)/.test(n);
}

function getCalcModeLabel(mode) {
  if (mode === 'average') return 'نظام المعدل';
  if (mode === 'sum') return 'نظام المجموع المباشر';
  return 'معدل الشهرين (÷2) + اليومي والسلوك';
}

function getDefaultColumns() {
  return [
    // الفصل الأول: (الشهر الأول 60 + الشهر الثاني 60) ÷ 2 = 60 + اليومي 20 + السلوك 20 = 100
    { id: uid('col'), name: 'الشهر الأول (ف1)', maxScore: 60, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: uid('col'), name: 'الشهر الثاني (ف1)', maxScore: 60, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: uid('col'), name: 'التحضير اليومي (ف1)', maxScore: 20, includeInTotal: true, stage: 'term1', isMonthlyExam: false },
    { id: uid('col'), name: 'السلوك والالتزام (ف1)', maxScore: 20, includeInTotal: true, stage: 'term1', isMonthlyExam: false },
    // نصف السنة
    { id: uid('col'), name: 'نصف السنة', maxScore: 100, includeInTotal: true, stage: 'midyear', isMonthlyExam: false },
    // الفصل الثاني (نفس تفاصيل الفصل الأول)
    { id: uid('col'), name: 'الشهر الأول (ف2)', maxScore: 60, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: uid('col'), name: 'الشهر الثاني (ف2)', maxScore: 60, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: uid('col'), name: 'التحضير اليومي (ف2)', maxScore: 20, includeInTotal: true, stage: 'term2', isMonthlyExam: false },
    { id: uid('col'), name: 'السلوك والالتزام (ف2)', maxScore: 20, includeInTotal: true, stage: 'term2', isMonthlyExam: false },
    // درجة آخر السنة
    { id: uid('col'), name: 'درجة آخر السنة', maxScore: 100, includeInTotal: true, stage: 'final', isMonthlyExam: false }
  ];
}

function getDefaultState() {
  const today = todayISO();
  const c1Cols = [
    { id: 'c1_m1', name: 'الشهر الأول (ف1)', maxScore: 60, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: 'c1_m2', name: 'الشهر الثاني (ف1)', maxScore: 60, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: 'c1_daily', name: 'التحضير اليومي (ف1)', maxScore: 20, includeInTotal: true, stage: 'term1', isMonthlyExam: false },
    { id: 'c1_beh', name: 'السلوك والالتزام (ف1)', maxScore: 20, includeInTotal: true, stage: 'term1', isMonthlyExam: false },
    { id: 'c1_mid', name: 'نصف السنة', maxScore: 100, includeInTotal: true, stage: 'midyear', isMonthlyExam: false },
    { id: 'c1_t2_m1', name: 'الشهر الأول (ف2)', maxScore: 60, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: 'c1_t2_m2', name: 'الشهر الثاني (ف2)', maxScore: 60, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: 'c1_t2_daily', name: 'التحضير اليومي (ف2)', maxScore: 20, includeInTotal: true, stage: 'term2', isMonthlyExam: false },
    { id: 'c1_t2_beh', name: 'السلوك والالتزام (ف2)', maxScore: 20, includeInTotal: true, stage: 'term2', isMonthlyExam: false },
    { id: 'c1_final', name: 'درجة آخر السنة', maxScore: 100, includeInTotal: true, stage: 'final', isMonthlyExam: false }
  ];
  const c2Cols = [
    { id: 'c2_m1', name: 'الشهر الأول (ف1)', maxScore: 100, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: 'c2_m2', name: 'الشهر الثاني (ف1)', maxScore: 100, includeInTotal: true, stage: 'term1', isMonthlyExam: true },
    { id: 'c2_mid', name: 'نصف السنة', maxScore: 100, includeInTotal: true, stage: 'midyear', isMonthlyExam: false },
    { id: 'c2_t2_m1', name: 'الشهر الأول (ف2)', maxScore: 100, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: 'c2_t2_m2', name: 'الشهر الثاني (ف2)', maxScore: 100, includeInTotal: true, stage: 'term2', isMonthlyExam: true },
    { id: 'c2_final', name: 'درجة آخر السنة', maxScore: 100, includeInTotal: true, stage: 'final', isMonthlyExam: false }
  ];

  return {
    settings: {
      appName: 'الأستاذ عامر عبدالله',
      teacherName: 'الأستاذ عامر عبدالله',
      subject: 'اللغة العربية',
      schoolName: 'الإعدادية المركزية للبنين',
      academicYear: '2026 - 2027',
      teacherPhone: '07816664566',
      absenceAlertLimit: 5,
      geminiApiKey: '',
      darkMode: false,
      pinCode: '',
      roundingMode: 'none',
      attendanceReportPhone: ''
    },
    classes: [
      {
        id: 'cls_4sci',
        name: 'الرابع العلمي',
        subject: 'اللغة العربية',
        calcMode: 'months_avg', // 'months_avg' | 'sum' | 'average'
        _v4MonthlyMigrated: true,
        passPercent: 50,
        exemptionPercent: 90,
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
        calcMode: 'months_avg',
        _v4MonthlyMigrated: true,
        passPercent: 50,
        exemptionPercent: 90,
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
        scores: { c1_m1: 54, c1_m2: 58, c1_daily: 19, c1_beh: 20, c1_mid: 94, c1_t2_m1: 56, c1_t2_m2: 58, c1_t2_daily: 19, c1_t2_beh: 20 },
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
        scores: { c1_m1: 44, c1_m2: 48, c1_daily: 16, c1_beh: 17, c1_mid: 78, c1_t2_m1: 46, c1_t2_m2: 48, c1_t2_daily: 17, c1_t2_beh: 18, c1_final: 82 },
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
        scores: { c1_m1: 22, c1_m2: 24, c1_daily: 10, c1_beh: 12, c1_mid: 42, c1_t2_m1: 24, c1_t2_m2: 26, c1_t2_daily: 10, c1_t2_beh: 11, c1_final: 44 },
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
        scores: { c1_m1: 50, c1_m2: 52, c1_daily: 18, c1_beh: 19, c1_mid: 86, c1_t2_m1: 52, c1_t2_m2: 54, c1_t2_daily: 18, c1_t2_beh: 19, c1_final: 88 },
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
        scores: { c1_m1: 56, c1_m2: 54, c1_daily: 19, c1_beh: 20, c1_mid: 92, c1_t2_m1: 56, c1_t2_m2: 56, c1_t2_daily: 19, c1_t2_beh: 20 },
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
        scores: { c1_m1: 20, c1_m2: 28, c1_daily: 9, c1_beh: 11, c1_mid: 45, c1_t2_m1: 22, c1_t2_m2: 24, c1_t2_daily: 10, c1_t2_beh: 11, c1_final: 46 },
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
        scores: { c2_m1: 92, c2_m2: 94, c2_mid: 91, c2_t2_m1: 93, c2_t2_m2: 95 },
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
        scores: { c2_m1: 42, c2_m2: 46, c2_mid: 45, c2_t2_m1: 44, c2_t2_m2: 48, c2_final: 47 },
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
    },
    resultLocks: {},
    lessonPlans: [
      {
        id: 'lp_1',
        classId: 'cls_4sci',
        date: today,
        branch: 'قواعد اللغة العربية',
        title: 'الفاعل — التعريف وصور الفاعل وعلامات الرفع',
        objectives: 'أن يميّز الطالب الفاعل وصوره ويضبط علامات رفعه وتأنيث الفعل معه.',
        homework: 'حل التمرين الأول والثاني في دفتر القواعد.',
        status: 'done'
      },
      {
        id: 'lp_2',
        classId: 'cls_5sci',
        date: today,
        branch: 'الأدب والنصوص',
        title: 'الشعر في العصر العباسي — السمات والروّاد',
        objectives: 'تعرّف خصائص الشعر العباسي وحفظ الأبيات المختارة مع تحليل المعاني.',
        homework: 'كتابة ملخص الخصائص الفنية وحفظ 5 أبيات.',
        status: 'planned'
      }
    ],
    timetable: {
      '0_0': { classId: 'cls_4sci', sectionId: 'sec_4a', subject: 'قواعد اللغة العربية', room: 'قاعة 4' },
      '0_2': { classId: 'cls_5sci', sectionId: 'sec_5a', subject: 'الأدب والنصوص', room: 'قاعة 7' },
      '1_1': { classId: 'cls_4sci', sectionId: 'sec_4b', subject: 'قواعد اللغة العربية', room: 'قاعة 5' },
      '2_0': { classId: 'cls_4sci', sectionId: 'sec_4a', subject: 'الإنشاء والإملاء', room: 'قاعة 4' },
      '3_1': { classId: 'cls_5sci', sectionId: 'sec_5b', subject: 'قواعد اللغة العربية', room: 'قاعة 8' }
    },
    staff: [
      {
        id: 'stf_1',
        name: 'الأستاذ عامر عبدالله',
        role: 'مدرس المادة',
        subject: 'اللغة العربية',
        phone: '07816664566',
        notes: 'الرابع العلمي / الخامس العلمي'
      }
    ],
    archives: [],
    exams: [
      {
        id: 'ex_demo_1',
        title: 'أسئلة الشهر الأول — الفصل الأول',
        ministryLine: 'جمهورية العراق — وزارة التربية',
        schoolName: 'الإعدادية المركزية للبنين',
        className: 'الرابع العلمي',
        subject: 'اللغة العربية',
        examDate: today,
        duration: 'ساعة واحدة',
        note: 'ملاحظة: أجب عن جميع الأسئلة بخط واضح ومنظم، ولكل سؤال درجته المبيّنة.',
        teacherName: 'الأستاذ عامر عبدالله',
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
            id: 'q1',
            type: 'normal',
            title: 'استخرج الفاعل في الجمل الآتية، وبيّن صورته وعلامة رفعه:',
            body: '1. قال تعالى: ﴿قَدْ أَفْلَحَ الْمُؤْمِنُونَ﴾.\n2. فاز الطالبانِ المتفوقانِ في المسابقة.\n3. يسرّني أنْ تجتهدَ في دروسك.',
            marks: 15,
            imageDataUrl: '',
            imageWidth: 60
          },
          {
            id: 'q2',
            type: 'poetry',
            title: 'اقرأ البيت الشعري الآتي، ثم أجب عما يليه:',
            body: 'أَلا لا يَجهَلَن أَحَدٌ عَلَينا || فَنَجهَلَ فَوقَ جَهلِ الجاهِلينا\nأ) من قائل البيت؟ وما الغرض الشعري للقصيدة؟\nب) أعرب ما تحته خط (أحدٌ) إعراباً مفصلاً.',
            marks: 15,
            imageDataUrl: '',
            imageWidth: 60
          },
          {
            id: 'q3',
            type: 'normal',
            title: 'متى يجب تأنيث الفعل مع فاعله؟ اذكر حالتين مع مثال لكل حالة.',
            body: '',
            marks: 10,
            imageDataUrl: '',
            imageWidth: 60
          }
        ]
      }
    ]
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const def = getDefaultState();
    const classes = Array.isArray(parsed.classes) ? parsed.classes : def.classes;
    const students = Array.isArray(parsed.students) ? parsed.students : def.students;
    const seedStuIds = new Set(['s1', 's2', 's3', 's4', 's5', 's6']);
    const seedMonthlyColIds = new Set(['c1_m1', 'c1_m2', 'c1_t2_m1', 'c1_t2_m2']);

    classes.forEach((cls) => {
      if (cls.exemptionPercent === undefined || cls.exemptionPercent === null) cls.exemptionPercent = 90;
      if (Array.isArray(cls.columns)) {
        cls.columns.forEach((col) => {
          if (!col.stage) col.stage = getColumnStage(col);
        });
      }
      // One-time v4 migration: adopt (Month 1 + Month 2) ÷ 2 + Daily (20) + Behavior (20) = 100
      if (!cls._v4MonthlyMigrated) {
        cls._v4MonthlyMigrated = true;
        const monthlyCols = (cls.columns || []).filter((c) => isMonthlyExamColumn(c));
        if ((cls.calcMode === 'sum' || !cls.calcMode) && monthlyCols.length >= 2) {
          cls.calcMode = 'months_avg';
          monthlyCols.forEach((col) => {
            col.isMonthlyExam = true;
            if (Number(col.maxScore) === 30) {
              col.maxScore = 60;
              if (seedMonthlyColIds.has(col.id)) {
                students.forEach((st) => {
                  if (seedStuIds.has(st.id) && st.scores && typeof st.scores[col.id] === 'number' && st.scores[col.id] <= 30) {
                    st.scores[col.id] = st.scores[col.id] * 2;
                  }
                });
              }
            }
          });
        }
      }
    });
    return {
      ...def,
      ...parsed,
      settings: { ...def.settings, ...(parsed.settings || {}) },
      classes,
      students,
      dailyRecords: parsed.dailyRecords && typeof parsed.dailyRecords === 'object' ? parsed.dailyRecords : {},
      resultLocks: parsed.resultLocks && typeof parsed.resultLocks === 'object' ? parsed.resultLocks : {},
      lessonPlans: Array.isArray(parsed.lessonPlans) ? parsed.lessonPlans : def.lessonPlans,
      timetable: parsed.timetable && typeof parsed.timetable === 'object' ? parsed.timetable : def.timetable,
      staff: Array.isArray(parsed.staff) ? parsed.staff : def.staff,
      archives: Array.isArray(parsed.archives) ? parsed.archives : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams : def.exams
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
let gradesStageTab = 'term1'; // 'term1' | 'midyear' | 'term2' | 'final' | 'all'
let selectedDailyDate = todayISO();
let studentSearchQuery = '';
let gradesSearchQuery = '';
let dailySearchQuery = '';
let homeSearchQuery = '';
let globalSearchQuery = '';
let reportClassFilter = 'all';

function compareArabicNames(a, b) {
  const na = normalizeSearchText(a?.name || '');
  const nb = normalizeSearchText(b?.name || '');
  return na.localeCompare(nb, 'ar');
}

function sortStudentsAlphabetically(classId, sectionId = 'all') {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const targetIds = new Set(
    state.students
      .filter((s) => s.classId === classId && (sectionId === 'all' || s.sectionId === sectionId))
      .map((s) => s.id)
  );
  if (targetIds.size < 2) {
    showToast('يحتاج الترتيب إلى طالبين على الأقل', 'default');
    return;
  }
  const matched = state.students.filter((s) => targetIds.has(s.id)).sort(compareArabicNames);
  let cursor = 0;
  state.students = state.students.map((s) => (targetIds.has(s.id) ? matched[cursor++] : s));
  saveState();
  const secLabel = sectionId === 'all' ? cls.name : `${cls.name} — ${cls.sections.find((x) => x.id === sectionId)?.name || ''}`;
  showToast(`تم ترتيب أسماء (${matched.length}) طالب أبجدياً (أ - ي) في ${secLabel} ✓`, 'success');
  renderCurrentView();
}

function normalizeSearchText(str) {
  const western = typeof arabicDigitsToWestern === 'function' ? arabicDigitsToWestern(str) : String(str || '');
  return western
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function matchesStudentSearch(student, rawQuery, className = '', sectionName = '') {
  const normQ = normalizeSearchText(rawQuery);
  if (!normQ) return true;
  const tokens = normQ.split(' ').filter(Boolean);
  const haystack = normalizeSearchText(`${student?.name || ''} ${student?.guardianPhone || ''} ${className} ${sectionName}`);
  return tokens.every((tk) => haystack.includes(tk));
}

function searchAllStudentsByQuery(rawQuery) {
  const q = normalizeSearchText(rawQuery);
  if (!q) return [];
  const results = [];
  (state.students || []).forEach((s) => {
    const cls = state.classes.find((c) => c.id === s.classId);
    const sec = cls?.sections?.find((sc) => sc.id === s.sectionId);
    if (matchesStudentSearch(s, q, cls?.name || '', sec?.name || '')) {
      results.push({ student: s, cls, sec });
    }
  });
  return results;
}

function renderGlobalSearchCardsHtml(rawQuery, emptyPrompt = '') {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) {
    return emptyPrompt ? `<div class="empty-state" style="padding:18px 12px;">${emptyPrompt}</div>` : '';
  }
  const matches = searchAllStudentsByQuery(trimmed);
  if (matches.length === 0) {
    return `<div class="empty-state" style="padding:16px 12px;">لا يوجد طالب مطابق للاسم "<strong>${escapeHTML(trimmed)}</strong>" في جميع الصفوف.</div>`;
  }
  return `
    <div class="search-results-meta">نتائج البحث: <strong>${matches.length}</strong> ${matches.length === 1 ? 'طالب' : matches.length === 2 ? 'طالبان' : 'طلاب'}</div>
    ${matches
      .slice(0, 40)
      .map(({ student: s, cls, sec }) => {
        const calc = cls ? calcStudentTotals(s, cls) : { status: 'pending', isExempt: false, finalScore: null, finalMax: 0 };
        const dSt = getStudentDailyStats(s.id);
        const sm = getStatusBadgeMeta(calc);
        const badgeHtml =
          calc.status === 'pending'
            ? '<span class="badge badge-muted">بدون درجات</span>'
            : `<span class="badge ${sm.badgeCls}">${sm.label} • ${formatScore(calc.finalScore)}/${calc.finalMax}</span>`;
        return `
          <div class="item-card search-result-card">
            <div class="item-top" style="margin-bottom:4px;">
              <div>
                <h3 class="item-title">${escapeHTML(s.name)}</h3>
                <div class="item-meta">
                  <span class="badge badge-navy" style="font-size:0.66rem; padding:1px 7px;">${escapeHTML(cls?.name || '')} • ${escapeHTML(sec?.name || '')}</span>
                  • الغياب: <strong>${dSt.absentDays}</strong> • السلوك: <strong>${escapeHTML(s.behaviorRating || 'ممتاز')}</strong>
                </div>
              </div>
              ${badgeHtml}
            </div>
            <div class="item-actions">
              <button type="button" class="btn btn-xs btn-primary" onclick="openStudentProfileModal('${s.id}')">ملف الطالب</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="jumpToStudentInGrades('${s.id}')">📊 الدرجات</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="jumpToStudentInDaily('${s.id}')">✓ اليومي</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="openQuickRenameModal('${s.id}')">✎ الاسم</button>
              <button type="button" class="btn btn-xs btn-emerald" onclick="printStudentCard('${s.id}')">🖨 بطاقة</button>
              ${s.guardianPhone ? `<button type="button" class="btn btn-xs btn-whatsapp" onclick="sendStudentReportWhatsApp('${s.id}')">واتساب</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('')}
    ${matches.length > 40 ? `<div class="item-meta" style="text-align:center;">تم عرض أول 40 نتيجة — اكتب الاسم الثلاثي لتضييق البحث.</div>` : ''}
  `;
}

function openGlobalSearchModal(initialQuery = '') {
  globalSearchQuery = String(initialQuery || '');
  openModal(
    '🔍 البحث السريع باسم الطالب',
    `
    <div class="search-box" style="margin-bottom:10px;">
      <span class="search-box-ico" aria-hidden="true">🔍</span>
      <input
        id="global-search-input"
        type="search"
        class="input search-box-input"
        placeholder="اكتب اسم الطالب (أول اسم أو الثلاثي أو رقم الهاتف)..."
        value="${escapeHTML(globalSearchQuery)}"
        oninput="handleGlobalSearchInput(this.value)"
        autocomplete="off"
      />
      <button type="button" id="global-search-clear" class="search-clear-btn" ${globalSearchQuery ? '' : 'hidden'} onclick="clearGlobalSearch()" aria-label="مسح البحث">×</button>
    </div>
    <div id="global-search-results">
      ${renderGlobalSearchCardsHtml(globalSearchQuery, 'اكتب أي جزء من اسم الطالب للبحث الفوري في جميع الصفوف والشعب.')}
    </div>
  `
  );
  const inp = document.getElementById('global-search-input');
  if (inp) {
    inp.focus();
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch {}
  }
}

function handleGlobalSearchInput(val) {
  globalSearchQuery = val;
  const clearBtn = document.getElementById('global-search-clear');
  if (clearBtn) clearBtn.hidden = !val.trim();
  const resEl = document.getElementById('global-search-results');
  if (resEl) {
    resEl.innerHTML = renderGlobalSearchCardsHtml(val, 'اكتب أي جزء من اسم الطالب للبحث الفوري في جميع الصفوف والشعب.');
  }
}

function clearGlobalSearch() {
  globalSearchQuery = '';
  const inp = document.getElementById('global-search-input');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  handleGlobalSearchInput('');
}

function jumpToStudentInGrades(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  selectedClassId = s.classId;
  selectedSectionId = s.sectionId;
  gradesSectionFilter = s.sectionId;
  gradesSearchQuery = s.name;
  closeModal();
  switchView('grades');
}

function jumpToStudentInDaily(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  selectedClassId = s.classId;
  selectedSectionId = s.sectionId;
  dailySearchQuery = s.name;
  closeModal();
  switchView('daily');
}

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
let toastHideTimer = null;
function showToast(msg, type = 'default') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  container.innerHTML = '';
  if (toastHideTimer) clearTimeout(toastHideTimer);
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  toastHideTimer = setTimeout(() => {
    el.remove();
    toastHideTimer = null;
  }, 2600);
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

const DEFAULT_APP_ICON_SVG = `
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <path d="M9 10l2 2 4-4" />
  </svg>
`;

let lastAppliedIconDataUrl = null;
let dynamicManifestBlobUrl = null;

function applyCustomAppIcon() {
  const avatar = String(state.settings?.avatarDataUrl || '').trim();
  const logoEl = document.getElementById('header-logo');
  if (logoEl) {
    if (avatar) {
      logoEl.classList.add('has-avatar');
      logoEl.innerHTML = `<img src="${avatar}" alt="أيقونة التطبيق" class="brand-avatar-img" />`;
    } else {
      logoEl.classList.remove('has-avatar');
      logoEl.innerHTML = DEFAULT_APP_ICON_SVG;
    }
  }

  if (avatar === lastAppliedIconDataUrl) return;
  lastAppliedIconDataUrl = avatar;

  const iconHref = avatar || './icon-192.png';
  const iconType = 'image/png';

  const favLink = document.querySelector('link[rel="icon"][type="image/png"]') || document.querySelector('link[rel="icon"]');
  if (favLink) {
    favLink.href = iconHref;
    favLink.type = iconType;
  }
  const appleLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleLink) {
    appleLink.href = iconHref;
  }
  // Never replace <link rel="manifest"> with a blob: URL — Android Chrome requires a real HTTPS manifest.json to install as a WebAPK app.
}

function processAppIconFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          // Center square crop biased slightly upward for portraits
          const side = Math.min(img.width, img.height);
          const sx = Math.max(0, (img.width - side) / 2);
          const sy = Math.max(0, (img.height - side) * 0.25);
          ctx.fillStyle = '#1e3a5f';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/png');
          resolve(dataUrl);
        } catch {
          reject(new Error('تعذر معالجة الصورة'));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleAppIconUpload(e, reopenMode = 'settings') {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await processAppIconFile(file);
    state.settings.avatarDataUrl = dataUrl;
    saveState();
    applyCustomAppIcon();
    renderCurrentView();
    if (reopenMode === 'iconModal') openAppIconModal();
    else if (reopenMode === 'settings') openSettingsModal();
    showToast('تم تعيين صورتك الشخصية كأيقونة للتطبيق بنجاح ✓', 'success');
  } catch (err) {
    showToast(err?.message || 'تعذر تحميل الصورة', 'error');
  }
}

function resetAppIcon(reopenMode = 'settings') {
  state.settings.avatarDataUrl = '';
  saveState();
  applyCustomAppIcon();
  renderCurrentView();
  if (reopenMode === 'iconModal') openAppIconModal();
  else if (reopenMode === 'settings') openSettingsModal();
  showToast('تمت استعادة أيقونة التطبيق الافتراضية ✓', 'success');
}

function renderAppIconPickerHtml(reopenMode = 'settings') {
  const avatar = String(state.settings?.avatarDataUrl || '').trim();
  const inputId = reopenMode === 'iconModal' ? 'app-icon-modal-input' : 'settings-avatar-input';
  return `
    <div class="app-icon-picker-card">
      <div class="app-icon-preview-box ${avatar ? 'has-avatar' : ''}">
        ${avatar ? `<img src="${avatar}" alt="أيقونة التطبيق" class="brand-avatar-img" />` : DEFAULT_APP_ICON_SVG}
      </div>
      <div style="flex:1; min-width:150px;">
        <div style="font-weight:800; font-size:0.84rem; color:var(--primary); margin-bottom:2px;">أيقونة التطبيق (صورتك الشخصية)</div>
        <div class="item-meta" style="margin-bottom:7px;">تظهر صورتك في أعلى التطبيق وفي بطاقات الواجهة وعند التثبيت على الشاشة الرئيسية.</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <label class="btn btn-xs btn-primary" style="cursor:pointer;">
            📷 ${avatar ? 'تغيير صورتي' : 'اختيار صورتي'}
            <input id="${inputId}" type="file" accept="image/*" hidden onchange="handleAppIconUpload(event, '${reopenMode}')" />
          </label>
          ${avatar ? `<button type="button" class="btn btn-xs btn-danger" onclick="resetAppIcon('${reopenMode}')">استعادة الافتراضية</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

function openAppIconModal() {
  openModal(
    '🖼️ تخصيص أيقونة التطبيق (صورتي)',
    `
    ${renderAppIconPickerHtml('iconModal')}
    <div class="info-banner" style="margin-top:10px; margin-bottom:0;">
      💡 بعد اختيار صورتك، سيتم قصّها تلقائياً كمربع متناسق لتظهر كأيقونة للتطبيق فوراً. إذا كنت قد ثبّت التطبيق مسبقاً على شاشة الهاتف، أعد إضافته للشاشة الرئيسية لتحديث أيقونة الشاشة.
    </div>
  `
  );
}

function renderHeader() {
  const s = state.settings;
  const titleEl = document.getElementById('header-app-name');
  const subEl = document.getElementById('header-app-sub');
  if (titleEl) titleEl.textContent = s.appName || 'الأستاذ عامر عبدالله';
  if (subEl) subEl.textContent = `${s.schoolName || 'إدارة الصفوف والدرجات'} • ${s.academicYear || '2026 - 2027'}`;
  document.title = `${s.appName || 'الأستاذ عامر عبدالله'} — إدارة الصفوف والدرجات`;
  applyCustomAppIcon();
}

function switchView(viewName) {
  if (viewName === 'menu') {
    if (typeof openAllSectionsDrawer === 'function') openAllSectionsDrawer();
    return;
  }
  currentView = viewName;
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');
  const primaryTabs = new Set(['home', 'students', 'grades', 'daily']);
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const isActive = primaryTabs.has(viewName)
      ? btn.dataset.view === viewName
      : btn.dataset.view === 'menu';
    btn.classList.toggle('active', isActive);
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderCurrentView();
}

function renderCurrentView() {
  ensureValidSelection();
  renderHeader();
  if (typeof applyThemeFromState === 'function') applyThemeFromState();
  if (currentView === 'home') {
    if (typeof renderHomeViewV8 === 'function') renderHomeViewV8();
    else renderHomeView();
  } else if (currentView === 'students' && typeof renderStudentsViewV8 === 'function') renderStudentsViewV8();
  else if (currentView === 'classes') renderClassesView();
  else if (currentView === 'grades') renderGradesView();
  else if (currentView === 'exams' && typeof renderExamsViewV9 === 'function') renderExamsViewV9();
  else if (currentView === 'daily') {
    if (typeof renderDailyViewV9 === 'function') renderDailyViewV9();
    else renderDailyView();
  } else if (currentView === 'lessons' && typeof renderLessonsViewV8 === 'function') renderLessonsViewV8();
  else if (currentView === 'timetable' && typeof renderTimetableViewV8 === 'function') renderTimetableViewV8();
  else if (currentView === 'staff' && typeof renderStaffViewV8 === 'function') renderStaffViewV8();
  else if (currentView === 'behavior' && typeof renderBehaviorViewV8 === 'function') renderBehaviorViewV8();
  else if (currentView === 'reports') {
    if (typeof renderReportsViewV9 === 'function') renderReportsViewV9();
    else renderReportsView();
  } else if (currentView === 'archive' && typeof renderArchiveViewV8 === 'function') renderArchiveViewV8();
  else if (currentView === 'qr' && typeof renderQrViewV10 === 'function') renderQrViewV10();
  else if (currentView === 'settings' && typeof renderSettingsViewV8 === 'function') renderSettingsViewV8();
}

/* ==========================================================================
   محرّك حساب المجموع النهائي ونسب النجاح والرسوب والسجل اليومي + تقريب الكسور
   ========================================================================== */
function applyGradeRounding(val, modeOverride = null) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return val;
  const n = Number(val);
  const m = modeOverride || state?.settings?.roundingMode || 'none';
  if (m === 'ceil') return Math.ceil(n - 1e-9);
  if (m === 'floor') return Math.floor(n + 1e-9);
  if (m === 'nearest') return Math.round(n);
  return +n.toFixed(1);
}

function applyPctRounding(val, modeOverride = null) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return val;
  const n = Number(val);
  const m = modeOverride || state?.settings?.roundingMode || 'none';
  if (m === 'ceil') return Math.ceil(n - 1e-9);
  if (m === 'floor') return Math.floor(n + 1e-9);
  return Math.round(n);
}

function getColsForStage(cls, stage) {
  const cols = cls?.columns || [];
  if (!stage || stage === 'all' || stage === 'overall') return cols;
  return cols.filter((c) => getColumnStage(c) === stage);
}

function classHasMultiTerms(cls) {
  const cols = cls?.columns || [];
  return cols.some((c) => {
    const st = getColumnStage(c);
    return st === 'midyear' || st === 'term2' || st === 'final';
  });
}

function getStageMonthlyAvgMeta(cls, stage) {
  if (!cls || (cls.calcMode || 'months_avg') !== 'months_avg') {
    return { active: false, monthsMax: 0, count: 0 };
  }
  if (stage !== 'term1' && stage !== 'term2') {
    return { active: false, monthsMax: 0, count: 0 };
  }
  const cols = getColsForStage(cls, stage).filter((c) => c.includeInTotal !== false);
  const monthlyCols = cols.filter((c) => isMonthlyExamColumn(c));
  if (monthlyCols.length < 2) return { active: false, monthsMax: 0, count: monthlyCols.length };
  const monthsMax = +(monthlyCols.reduce((a, c) => a + Math.max(1, Number(c.maxScore) || 60), 0) / monthlyCols.length).toFixed(1);
  return { active: true, monthsMax, count: monthlyCols.length };
}

function calcColsGroupScore(student, cols, mode = 'months_avg') {
  const includedCols = (cols || []).filter((c) => c.includeInTotal !== false);
  const activeCols = includedCols.length ? includedCols : (cols || []);

  if (mode === 'months_avg') {
    const monthlyCols = activeCols.filter((c) => isMonthlyExamColumn(c));
    if (monthlyCols.length >= 2) {
      const otherCols = activeCols.filter((c) => !isMonthlyExamColumn(c));
      const monthsMax = monthlyCols.reduce((a, c) => a + Math.max(1, Number(c.maxScore) || 60), 0) / monthlyCols.length;

      let enteredCount = 0;
      let monthlySum = 0;
      let monthlyEntered = 0;
      monthlyCols.forEach((col) => {
        const raw = student?.scores?.[col.id];
        if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
          monthlySum += Number(raw);
          monthlyEntered++;
          enteredCount++;
        }
      });

      let otherMax = 0;
      let otherSum = 0;
      otherCols.forEach((col) => {
        otherMax += Math.max(1, Number(col.maxScore) || 100);
        const raw = student?.scores?.[col.id];
        if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
          otherSum += Number(raw);
          enteredCount++;
        }
      });

      const totalMax = +(monthsMax + otherMax).toFixed(1);
      const rawMonthsAvg = monthlyEntered > 0 ? monthlySum / monthlyEntered : null;
      const monthsAvg = rawMonthsAvg !== null ? applyGradeRounding(rawMonthsAvg) : null;
      if (enteredCount === 0) {
        return {
          enteredCount: 0,
          score: null,
          max: totalMax,
          percent: null,
          monthsAvg: null,
          monthsMax: +monthsMax.toFixed(1),
          hasMonthlyAvg: true
        };
      }

      const rawTotal = (monthsAvg !== null ? monthsAvg : 0) + otherSum;
      const totalScore = applyGradeRounding(rawTotal);
      const pct = totalMax > 0 ? applyPctRounding((totalScore / totalMax) * 100) : 0;
      return {
        enteredCount,
        score: totalScore,
        max: totalMax,
        percent: pct,
        monthsAvg,
        monthsMax: +monthsMax.toFixed(1),
        hasMonthlyAvg: true
      };
    }
  }

  let enteredCount = 0;
  let sumScores = 0;
  let sumMax = 0;
  let pctSum = 0;

  activeCols.forEach((col) => {
    const colMax = Math.max(1, Number(col.maxScore) || 100);
    sumMax += colMax;
    const raw = student?.scores?.[col.id];
    if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
      const val = Number(raw);
      enteredCount++;
      sumScores += val;
      pctSum += (val / colMax) * 100;
    }
  });

  if (enteredCount === 0 || activeCols.length === 0) {
    return { enteredCount: 0, score: null, max: mode === 'average' ? 100 : sumMax, percent: null, monthsAvg: null, monthsMax: 0, hasMonthlyAvg: false };
  }

  if (mode === 'average') {
    const avgPct = pctSum / enteredCount;
    return { enteredCount, score: applyGradeRounding(avgPct), max: 100, percent: applyPctRounding(avgPct), monthsAvg: null, monthsMax: 0, hasMonthlyAvg: false };
  }
  const roundedSum = applyGradeRounding(sumScores);
  const pct = sumMax > 0 ? applyPctRounding((roundedSum / sumMax) * 100) : 0;
  return { enteredCount, score: roundedSum, max: sumMax, percent: pct, monthsAvg: null, monthsMax: 0, hasMonthlyAvg: false };
}

function getGradeLabel(percent, passPct, isExempt) {
  if (percent === null || percent === undefined) return 'غير مكتمل';
  if (isExempt) return 'إعفاء';
  if (percent >= 90) return 'امتياز';
  if (percent >= 80) return 'جيد جداً';
  if (percent >= 70) return 'جيد';
  if (percent >= 60) return 'متوسط';
  if (percent >= passPct) return 'مقبول';
  return 'راسب';
}

function getStatusBadgeMeta(calc) {
  if (calc.isExempt) {
    return { badgeCls: 'badge-exempt', label: '🏆 إعفاء', shortLabel: 'إعفاء', rowCls: 'gb-row-exempt' };
  }
  if (calc.status === 'pass') {
    return { badgeCls: 'badge-pass', label: 'ناجح', shortLabel: 'ناجح', rowCls: 'gb-row-pass' };
  }
  if (calc.status === 'fail') {
    return { badgeCls: 'badge-fail', label: 'راسب', shortLabel: 'راسب', rowCls: 'gb-row-fail' };
  }
  return { badgeCls: 'badge-muted', label: '—', shortLabel: '-', rowCls: '' };
}

function calcStudentTotals(student, cls, stageFilter = 'overall') {
  const passPct = Number(cls?.passPercent ?? 50);
  const exemptPct = Number(cls?.exemptionPercent ?? 90);
  const mode = cls?.calcMode || 'months_avg';
  const multiTerm = classHasMultiTerms(cls);

  const t1 = calcColsGroupScore(student, getColsForStage(cls, 'term1'), mode);
  const mid = calcColsGroupScore(student, getColsForStage(cls, 'midyear'), 'average');
  const t2 = calcColsGroupScore(student, getColsForStage(cls, 'term2'), mode);
  const fin = calcColsGroupScore(student, getColsForStage(cls, 'final'), 'average');

  const saiParts = [t1.percent, mid.percent, t2.percent].filter((v) => v !== null);
  const saiScore = saiParts.length ? applyPctRounding(saiParts.reduce((a, b) => a + b, 0) / saiParts.length) : null;

  // Stage-specific total (term1 / midyear / term2)
  if (stageFilter === 'term1' || stageFilter === 'midyear' || stageFilter === 'term2') {
    const stRes = stageFilter === 'term1' ? t1 : stageFilter === 'midyear' ? mid : t2;
    if (stRes.score === null) {
      return {
        enteredCount: 0,
        finalScore: null,
        finalMax: stRes.max,
        percent: null,
        status: 'pending',
        isExempt: false,
        gradeLabel: 'غير مكتمل',
        monthsAvg: stRes.monthsAvg,
        monthsMax: stRes.monthsMax,
        hasMonthlyAvg: Boolean(stRes.hasMonthlyAvg),
        term1Score: t1.score,
        term1Pct: t1.percent,
        midyearPct: mid.percent,
        term2Score: t2.score,
        term2Pct: t2.percent,
        saiScore,
        finalExamPct: fin.percent
      };
    }
    const isExempt = stRes.percent >= exemptPct;
    const status = stRes.percent >= passPct ? 'pass' : 'fail';
    return {
      enteredCount: stRes.enteredCount,
      finalScore: stRes.score,
      finalMax: stRes.max,
      percent: stRes.percent,
      status,
      isExempt,
      gradeLabel: getGradeLabel(stRes.percent, passPct, isExempt),
      monthsAvg: stRes.monthsAvg,
      monthsMax: stRes.monthsMax,
      hasMonthlyAvg: Boolean(stRes.hasMonthlyAvg),
      term1Score: t1.score,
      term1Pct: t1.percent,
      midyearPct: mid.percent,
      term2Score: t2.score,
      term2Pct: t2.percent,
      saiScore,
      finalExamPct: fin.percent
    };
  }

  // Overall / Final Year / All stages
  if (!multiTerm) {
    const allRes = calcColsGroupScore(student, cls?.columns || [], mode);
    if (allRes.score === null) {
      return {
        enteredCount: 0,
        finalScore: null,
        finalMax: allRes.max,
        percent: null,
        status: 'pending',
        isExempt: false,
        gradeLabel: 'غير مكتمل',
        monthsAvg: allRes.monthsAvg,
        monthsMax: allRes.monthsMax,
        hasMonthlyAvg: Boolean(allRes.hasMonthlyAvg),
        term1Score: t1.score,
        term1Pct: t1.percent,
        midyearPct: null,
        term2Score: null,
        term2Pct: null,
        saiScore: allRes.percent,
        finalExamPct: null
      };
    }
    const isExempt = allRes.percent >= exemptPct;
    const status = allRes.percent >= passPct ? 'pass' : 'fail';
    return {
      enteredCount: allRes.enteredCount,
      finalScore: allRes.score,
      finalMax: allRes.max,
      percent: allRes.percent,
      status,
      isExempt,
      gradeLabel: getGradeLabel(allRes.percent, passPct, isExempt),
      monthsAvg: allRes.monthsAvg,
      monthsMax: allRes.monthsMax,
      hasMonthlyAvg: Boolean(allRes.hasMonthlyAvg),
      term1Score: t1.score,
      term1Pct: t1.percent,
      midyearPct: null,
      term2Score: null,
      term2Pct: null,
      saiScore: allRes.percent,
      finalExamPct: null
    };
  }

  // Multi-term Iraqi formula:
  // السعي السنوي = معدل (الفصل الأول + نصف السنة + الفصل الثاني)
  // الإعفاء = السعي السنوي >= 90 (لا يمتحن آخر السنة وتُعتمد درجة السعي كدرجة نهائية)
  // الدرجة النهائية = (السعي السنوي + درجة آخر السنة) ÷ 2
  const enteredCount = t1.enteredCount + mid.enteredCount + t2.enteredCount + fin.enteredCount;
  if (saiScore === null && fin.percent === null) {
    return {
      enteredCount: 0,
      finalScore: null,
      finalMax: 100,
      percent: null,
      status: 'pending',
      isExempt: false,
      gradeLabel: 'غير مكتمل',
      monthsAvg: null,
      monthsMax: 0,
      hasMonthlyAvg: false,
      term1Score: t1.score,
      term1Pct: t1.percent,
      midyearPct: mid.percent,
      term2Score: t2.score,
      term2Pct: t2.percent,
      saiScore: null,
      finalExamPct: null
    };
  }

  const isExempt = saiScore !== null && saiScore >= exemptPct;
  let finalScore = saiScore;
  if (fin.percent !== null && saiScore !== null) {
    finalScore = applyPctRounding((saiScore + fin.percent) / 2);
  } else if (fin.percent !== null) {
    finalScore = fin.percent;
  }
  const percent = finalScore;
  const status = percent >= passPct ? 'pass' : 'fail';

  return {
    enteredCount,
    finalScore,
    finalMax: 100,
    percent,
    status,
    isExempt,
    gradeLabel: getGradeLabel(percent, passPct, isExempt),
    term1Score: t1.score,
    term1Pct: t1.percent,
    midyearPct: mid.percent,
    term2Score: t2.score,
    term2Pct: t2.percent,
    saiScore,
    finalExamPct: fin.percent
  };
}

function calcGroupPassStats(cls, sectionId = 'all', stageFilter = 'overall') {
  if (!cls) {
    return { total: 0, graded: 0, pass: 0, fail: 0, exempt: 0, pending: 0, passRate: 0, failRate: 0, exemptRate: 0, avgScore: 0, highest: null, lowest: null, rows: [], ranked: [], exemptRows: [] };
  }
  const list = getSectionStudents(cls.id, sectionId);
  const rows = list.map((s) => ({
    student: s,
    sectionName: cls.sections.find((sec) => sec.id === s.sectionId)?.name || '',
    calc: calcStudentTotals(s, cls, stageFilter)
  }));

  let graded = 0;
  let pass = 0;
  let fail = 0;
  let exempt = 0;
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
      if (r.calc.isExempt) exempt++;
      if (r.calc.status === 'pass') pass++;
      else fail++;
      if (highest === null || r.calc.finalScore > highest) highest = r.calc.finalScore;
      if (lowest === null || r.calc.finalScore < lowest) lowest = r.calc.finalScore;
    }
  });

  const passRate = graded > 0 ? Math.round((pass / graded) * 100) : 0;
  const failRate = graded > 0 ? Math.round((fail / graded) * 100) : 0;
  const exemptRate = graded > 0 ? Math.round((exempt / graded) * 100) : 0;
  const avgScore = graded > 0 ? +(scoreSum / graded).toFixed(1) : 0;

  const ranked = [...rows]
    .filter((r) => r.calc.status !== 'pending')
    .sort((a, b) => (b.calc.finalScore || 0) - (a.calc.finalScore || 0));

  const exemptRows = ranked.filter((r) => r.calc.isExempt);

  return {
    total: list.length,
    graded,
    pass,
    fail,
    exempt,
    pending,
    passRate,
    failRate,
    exemptRate,
    avgScore,
    highest,
    lowest,
    rows,
    ranked,
    exemptRows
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

  const avatar = String(state.settings?.avatarDataUrl || '').trim();

  el.innerHTML = `
    <div class="hero-card">
      <div class="hero-top">
        <div style="display:flex; align-items:center; gap:10px;">
          ${avatar ? `<img src="${avatar}" alt="صورة الأستاذ" class="hero-avatar-img" onclick="openAppIconModal()" title="تغيير الصورة" />` : ''}
          <div>
            <div class="hero-kicker">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.subject)}</div>
            <h2 class="hero-title">سجل ${escapeHTML(state.settings.teacherName)}</h2>
          </div>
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

    <div id="home-install-banner-slot">${renderInstallPwaBannerHtml()}</div>

    <div class="home-search-wrap">
      <div class="search-box">
        <span class="search-box-ico" aria-hidden="true">🔍</span>
        <input
          id="home-search-input"
          type="search"
          class="input search-box-input"
          placeholder="ابحث بكتابة اسم الطالب في كل الصفوف والشعب..."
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

    <div class="quick-grid">
      <button type="button" class="quick-tile" onclick="openManualEntryModal('single')">
        <div class="quick-tile-ico emerald">✍️</div>
        <div>
          <div class="quick-tile-title">إضافة طلاب ودرجات</div>
          <div class="quick-tile-sub">إدخال يدوي سريع ومستمر</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="openManualEntryModal('bulk')">
        <div class="quick-tile-ico">📋</div>
        <div>
          <div class="quick-tile-title">إدخال قائمة كاملة</div>
          <div class="quick-tile-sub">أسماء ودرجات دفعة واحدة</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="openPhotoImportModal('names')">
        <div class="quick-tile-ico gold">📷</div>
        <div>
          <div class="quick-tile-title">استيراد أسماء</div>
          <div class="quick-tile-sub">من صور أو عدسة Google</div>
        </div>
      </button>
      <button type="button" class="quick-tile" onclick="openPhotoImportModal('grades')">
        <div class="quick-tile-ico">📊</div>
        <div>
          <div class="quick-tile-title">توزيع درجات</div>
          <div class="quick-tile-sub">من صور أو لصق نص</div>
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
                    <div class="item-meta">${escapeHTML(cls.subject || state.settings.subject)} • ${cls.sections.length} شعبة • ${st.total} طالب • ${(cls.columns || []).length} خانات</div>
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
                <div class="ratio-legend">
                  <span style="color:var(--emerald-text);">✓ ناجح: ${st.pass}</span>
                  <span style="color:var(--gold);">🏆 إعفاء: ${st.exempt}</span>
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
                  <button type="button" class="btn btn-xs btn-secondary" onclick="openManageColumnsModal('${cls.id}')">+ خانات</button>
                </div>
              </div>
            `)
            .join('')
    }
  `;
}

function handleHomeSearchInput(val) {
  homeSearchQuery = val;
  const clearBtn = document.getElementById('home-search-clear');
  if (clearBtn) clearBtn.hidden = !val.trim();
  const resEl = document.getElementById('home-search-results');
  if (resEl) {
    resEl.innerHTML = val.trim() ? renderGlobalSearchCardsHtml(val) : '';
  }
}

function clearHomeSearch() {
  homeSearchQuery = '';
  const inp = document.getElementById('home-search-input');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  handleHomeSearchInput('');
}

function jumpToSectionGrades(classId, sectionId) {
  selectedClassId = classId;
  selectedSectionId = sectionId;
  gradesSectionFilter = sectionId;
  gradesSearchQuery = '';
  switchView('grades');
}

/* ==========================================================================
   2. الصفوف والشعب والطلاب (Classes & Sections View)
   ========================================================================== */
function renderClassesStudentsListHtml(cls, sec, query) {
  const secStudents = cls && sec ? getSectionStudents(cls.id, sec.id) : [];
  const trimmed = String(query || '').trim();
  const filtered = trimmed ? secStudents.filter((s) => matchesStudentSearch(s, trimmed)) : secStudents;

  if (secStudents.length === 0) {
    return '<div class="empty-state">لا يوجد طلاب في هذه الشعبة بعد.<br/><div style="display:flex; justify-content:center; gap:8px; margin-top:10px; flex-wrap:wrap;"><button type="button" class="btn btn-sm btn-emerald" onclick="openManualEntryModal(\'single\')">✍️ إضافة طالب ودرجاته يدوياً</button><button type="button" class="btn btn-sm btn-primary" onclick="openManualEntryModal(\'bulk\')">📋 إدخال قائمة دفعة واحدة</button><button type="button" class="btn btn-sm btn-gold" onclick="openPhotoImportModal(\'names\')">📷 من صور</button></div></div>';
  }
  if (filtered.length === 0) {
    return `
      <div class="empty-state">
        لا يوجد طالب مطابق لـ "<strong>${escapeHTML(trimmed)}</strong>" في ${escapeHTML(cls.name)} — ${escapeHTML(sec.name)}.
        <div style="display:flex; justify-content:center; gap:8px; margin-top:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-primary" onclick="openGlobalSearchModal('${escapeHTML(trimmed)}')">🔍 ابحث في كل الصفوف والشعب</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="clearClassesSearch()">عرض كل طلاب الشعبة</button>
        </div>
      </div>
    `;
  }

  const metaLine = trimmed
    ? `<div class="search-results-meta">عرض <strong>${filtered.length}</strong> من <strong>${secStudents.length}</strong> طالب</div>`
    : '';

  return (
    metaLine +
    filtered
      .map((s, idx) => {
        const calc = calcStudentTotals(s, cls);
        const dSt = getStudentDailyStats(s.id);
        const absAlert = dSt.absentDays >= (state.settings.absenceAlertLimit || 5);
        const sm = getStatusBadgeMeta(calc);
        const badgeHtml =
          calc.status === 'pending'
            ? '<span class="badge badge-muted">بدون درجات</span>'
            : `<span class="badge ${sm.badgeCls}">${sm.label} • ${formatScore(calc.finalScore)}/${calc.finalMax}</span>`;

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
              <button type="button" class="btn btn-xs btn-secondary" onclick="openQuickRenameModal('${s.id}')">✎ تعديل الاسم</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="printStudentCard('${s.id}')">🖨 بطاقة</button>
              <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendStudentReportWhatsApp('${s.id}')">واتساب</button>
              <button type="button" class="btn btn-xs btn-secondary" onclick="openStudentModal('${s.id}')">تعديل</button>
              <button type="button" class="btn btn-xs btn-danger" onclick="deleteStudent('${s.id}')">حذف</button>
            </div>
          </div>
        `;
      })
      .join('')
  );
}

function handleClassesSearchInput(val) {
  studentSearchQuery = val;
  const clearBtn = document.getElementById('classes-search-clear');
  if (clearBtn) clearBtn.hidden = !val.trim();
  const listEl = document.getElementById('classes-students-list');
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  if (listEl && cls && sec) {
    listEl.innerHTML = renderClassesStudentsListHtml(cls, sec, val);
  }
}

function clearClassesSearch() {
  studentSearchQuery = '';
  const inp = document.getElementById('classes-search-input');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  handleClassesSearchInput('');
}

function renderClassesView() {
  const el = document.getElementById('view-classes');
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  const secStudents = cls && sec ? getSectionStudents(cls.id, sec.id) : [];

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
                      <div class="item-meta">${escapeHTML(c.subject || state.settings.subject)} • ${clsCount} طالب • ${getCalcModeLabel(c.calcMode)} (النجاح ${c.passPercent ?? 50}% • الإعفاء ${c.exemptionPercent ?? 90}%)</div>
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
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-secondary" onclick="sortStudentsAlphabetically('${cls.id}', '${sec.id}')" title="ترتيب أسماء طلاب الشعبة حسب الحروف الأبجدية أ - ي">🔤 ترتيب أبجدي</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="openSectionModal('${cls.id}', '${sec.id}')">تعديل الشعبة</button>
          ${cls.sections.length > 1 ? `<button type="button" class="btn btn-xs btn-danger" onclick="deleteSection('${cls.id}', '${sec.id}')">حذف الشعبة</button>` : ''}
        </div>
      </div>

      <div style="display:flex; gap:6px; margin-bottom:10px; flex-wrap:wrap; align-items:center;">
        <div class="search-box" style="flex:1; min-width:170px;">
          <span class="search-box-ico" aria-hidden="true">🔍</span>
          <input
            id="classes-search-input"
            type="search"
            class="input search-box-input"
            placeholder="ابحث بكتابة اسم الطالب..."
            value="${escapeHTML(studentSearchQuery)}"
            oninput="handleClassesSearchInput(this.value)"
            autocomplete="off"
          />
          <button type="button" id="classes-search-clear" class="search-clear-btn" ${studentSearchQuery.trim() ? '' : 'hidden'} onclick="clearClassesSearch()" aria-label="مسح البحث">×</button>
        </div>
        <button type="button" class="btn btn-sm btn-emerald" onclick="openManualEntryModal('single')">✍️ + طالب ودرجاته</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="openManualEntryModal('bulk')">📋 قائمة دفعة واحدة</button>
        <button type="button" class="btn btn-sm btn-gold" onclick="openPhotoImportModal('names')">📷 من صور</button>
      </div>

      <div id="classes-students-list">
        ${renderClassesStudentsListHtml(cls, sec, studentSearchQuery)}
      </div>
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

function openQuickRenameModal(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  openModal(
    '✎ تعديل اسم الطالب',
    `
    <form onsubmit="saveQuickRenameForm(event, '${s.id}')">
      <div class="form-group">
        <label class="form-label">الاسم الكامل للطالب</label>
        <input id="quick-rename-input" required name="name" class="input" value="${escapeHTML(s.name)}" placeholder="اكتب اسم الطالب الثلاثي..." />
      </div>
      <button type="submit" class="btn btn-primary btn-block">✓ حفظ الاسم الجديد</button>
    </form>
    <button type="button" class="btn btn-sm btn-secondary btn-block" style="margin-top:8px;" onclick="openStudentModal('${s.id}')">تعديل باقي البيانات (الشعبة / الهاتف / السلوك)</button>
  `
  );
  const inp = document.getElementById('quick-rename-input');
  if (inp) {
    inp.focus();
    inp.select();
  }
}

function saveQuickRenameForm(e, studentId) {
  e.preventDefault();
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const newName = String(new FormData(e.target).get('name') || '').trim();
  if (!newName) return;
  s.name = newName;
  saveState();
  closeModal();
  showToast(`تم تعديل اسم الطالب إلى "${newName}" ✓`, 'success');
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
      <div class="form-group">
        <label class="form-label">طريقة حساب مجموع الفصل الواحد</label>
        <select name="calcMode" class="select">
          <option value="months_avg" ${(!cls || cls.calcMode === 'months_avg') ? 'selected' : ''}>معدل الشهرين (÷2) + اليومي والسلوك (60+60÷2 + 20+20 = 100)</option>
          <option value="sum" ${cls?.calcMode === 'sum' ? 'selected' : ''}>مجموع الخانات المباشر بدون قسمة</option>
          <option value="average" ${cls?.calcMode === 'average' ? 'selected' : ''}>معدل الخانات بالتساوي (من 100%)</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">نسبة النجاح (%)</label>
          <input required type="number" min="1" max="100" name="passPercent" class="input" value="${cls?.passPercent ?? 50}" />
        </div>
        <div class="form-group">
          <label class="form-label">درجة الإعفاء 🏆 (%)</label>
          <input required type="number" min="50" max="100" name="exemptionPercent" class="input" value="${cls?.exemptionPercent ?? 90}" />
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
  const rawMode = String(fd.get('calcMode') || 'months_avg');
  const calcMode = rawMode === 'average' ? 'average' : rawMode === 'sum' ? 'sum' : 'months_avg';
  const passPercent = Math.min(100, Math.max(1, Number(fd.get('passPercent')) || 50));
  const exemptionPercent = Math.min(100, Math.max(passPercent, Number(fd.get('exemptionPercent')) || 90));
  if (!name) return;

  if (classId) {
    const cls = state.classes.find((c) => c.id === classId);
    if (cls) {
      cls.name = name;
      cls.subject = subject;
      cls.calcMode = calcMode;
      cls.passPercent = passPercent;
      cls.exemptionPercent = exemptionPercent;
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
      _v4MonthlyMigrated: true,
      passPercent,
      exemptionPercent,
      sections,
      columns: getDefaultColumns()
    };
    state.classes.push(newCls);
    selectedClassId = newCls.id;
    selectedSectionId = sections[0].id;
    gradesSectionFilter = sections[0].id;
    showToast(`تمت إضافة الصف (${name}) مع ${sections.length} شعبة ونظام الفصول الكامل ✓`, 'success');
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

/* ==========================================================================
   إدخال الطلاب والدرجات يدوياً (فردي مستمر + دفعة واحدة + إضافة مباشرة بالسجل)
   ========================================================================== */
let manualEntryState = {
  mode: 'single', // 'single' | 'bulk'
  classId: '',
  sectionId: '',
  stage: 'term1',
  addedCount: 0,
  updatedCount: 0,
  bulkText: '',
  updateExisting: true
};

function manualDigitsToWestern(str) {
  const ar = '٠١٢٣٤٥٦٧٨٩';
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  return String(str || '').replace(/[٠-٩۰-۹]/g, (ch) => {
    const i1 = ar.indexOf(ch);
    if (i1 !== -1) return String(i1);
    const i2 = fa.indexOf(ch);
    return i2 !== -1 ? String(i2) : ch;
  });
}

function getManualStageCols(cls, stage) {
  if (!cls) return [];
  const allCols = cls.columns || [];
  if (!stage || stage === 'all') return allCols;
  const filtered = getColsForStage(cls, stage);
  return filtered.length ? filtered : allCols;
}

function parseManualBulkLines(rawText, cols, existingStudents = []) {
  const lines = String(rawText || '').split(/\r?\n/);
  const existingMap = new Map();
  (existingStudents || []).forEach((st) => {
    const k = normalizeSearchText(st.name);
    if (k && !existingMap.has(k)) existingMap.set(k, st);
  });

  const seenInBatch = new Set();
  const rows = [];

  lines.forEach((rawLine) => {
    let line = manualDigitsToWestern(rawLine).trim();
    if (!line) return;

    // Strip leading serial number like "1-", "1.", "(1)", "1/", or "1 علي..."
    line = line.replace(/^[\s\(\[\{\|\-]*\d{1,3}\s*[\-\.\)\]\}\/،:|]\s*/, '').trim();
    line = line.replace(/^\d{1,3}\s+(?=[\u0621-\u064A\u0671-\u06CCa-zA-Z])/, '').trim();
    if (!line) return;

    const numMatches = line.match(/\d+(?:\.\d+)?/g) || [];
    const nums = numMatches.map((x) => Number(x)).filter((n) => !Number.isNaN(n) && n >= 0);

    const namePart = line
      .replace(/\d+(?:\.\d+)?/g, ' ')
      .replace(/[\-\|\/،,:;=_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!namePart || namePart.length < 2) return;
    const norm = normalizeSearchText(namePart);
    if (!norm || seenInBatch.has(norm)) return;
    seenInBatch.add(norm);

    const scoresMap = {};
    const overMaxCols = [];
    nums.forEach((val, idx) => {
      if (idx < cols.length) {
        const col = cols[idx];
        scoresMap[col.id] = val;
        if (val > Number(col.maxScore)) overMaxCols.push(col.name);
      }
    });

    const existingStudent = existingMap.get(norm) || null;
    rows.push({
      name: namePart,
      scoresMap,
      scoreCount: Object.keys(scoresMap).length,
      existingStudent,
      overMaxCols
    });
  });

  return rows;
}

function openManualEntryModal(initialMode = 'single', presetClassId = '', presetSectionId = '', presetStage = '') {
  if (state.classes.length === 0) {
    openModal(
      '✍️ إضافة طلاب ودرجات يدوياً',
      `<div class="empty-state">أضف أول صف دراسي وشعبة أولاً حتى تتمكن من إدخال الطلاب والدرجات.<br/><button type="button" class="btn btn-sm btn-primary" style="margin-top:10px;" onclick="openClassModal()">+ إضافة صف دراسي جديد</button></div>`
    );
    return;
  }

  const cls = state.classes.find((c) => c.id === (presetClassId || selectedClassId)) || state.classes[0];
  const preferredSec = presetSectionId || (gradesSectionFilter !== 'all' ? gradesSectionFilter : selectedSectionId);
  const sec = (cls.sections || []).find((sc) => sc.id === preferredSec) || cls.sections?.[0];
  const candidateStage = presetStage || gradesStageTab || 'term1';
  const validStage =
    candidateStage === 'all' || getColsForStage(cls, candidateStage).length > 0
      ? candidateStage
      : getColumnStage((cls.columns || [])[0] || {});

  manualEntryState = {
    mode: initialMode === 'bulk' ? 'bulk' : 'single',
    classId: cls.id,
    sectionId: sec?.id || '',
    stage: validStage || 'all',
    addedCount: 0,
    updatedCount: 0,
    bulkText: '',
    updateExisting: true
  };

  renderManualEntryModal();
}

function manualEntryChangeClass(classId) {
  const cls = state.classes.find((c) => c.id === classId);
  manualEntryState.classId = classId;
  manualEntryState.sectionId = cls?.sections?.[0]?.id || '';
  if (cls && manualEntryState.stage !== 'all' && getColsForStage(cls, manualEntryState.stage).length === 0) {
    manualEntryState.stage = 'term1';
  }
  renderManualEntryModal();
}

function manualEntrySwitchMode(mode) {
  manualEntryState.mode = mode === 'bulk' ? 'bulk' : 'single';
  renderManualEntryModal();
}

function renderManualLiveCalcBadgeHtml(cls, stage, scoresMap) {
  const stageFilter = !classHasMultiTerms(cls) || stage === 'all' || stage === 'final' ? 'overall' : stage;
  const mockStu = { scores: scoresMap || {} };
  const calc = calcStudentTotals(mockStu, cls, stageFilter);
  if (calc.status === 'pending') {
    return '<span class="badge badge-muted" style="white-space:normal; text-align:center; line-height:1.45; padding:4px 8px;">أدخل الدرجات لحساب المجموع والنتيجة تلقائياً (أو اتركها فارغة لإضافة الاسم فقط)</span>';
  }
  const sm = getStatusBadgeMeta(calc);
  const mAvgTxt = calc.monthsAvg !== null ? `<span>معدل الشهرين (÷2): <strong>${formatScore(calc.monthsAvg)}</strong></span> • ` : '';
  return `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; width:100%;">
      <div style="font-size:0.78rem; color:var(--primary);">
        ${mAvgTxt}المجموع: <strong>${formatScore(calc.finalScore)} / ${calc.finalMax}</strong>
      </div>
      <span class="badge ${sm.badgeCls}">${sm.label}${calc.percent !== null ? ` ${calc.percent}%` : ''}</span>
    </div>
  `;
}

function updateManualSinglePreview() {
  const cls = state.classes.find((c) => c.id === manualEntryState.classId);
  const box = document.getElementById('manual-single-preview');
  if (!cls || !box) return;
  const scoresMap = {};
  document.querySelectorAll('#manual-single-form input[data-manual-col]').forEach((inp) => {
    const colId = inp.dataset.manualCol;
    const colMax = Number(inp.dataset.colMax) || 100;
    const raw = manualDigitsToWestern(inp.value).trim();
    if (raw !== '' && !Number.isNaN(Number(raw))) {
      const val = Number(raw);
      scoresMap[colId] = val;
      inp.classList.toggle('over-max', val > colMax);
    } else {
      inp.classList.remove('over-max');
    }
  });
  box.innerHTML = renderManualLiveCalcBadgeHtml(cls, manualEntryState.stage, scoresMap);
}

function handleManualSingleKeydown(e, fieldIdx, totalFields) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (fieldIdx < totalFields - 1) {
    const next = document.querySelector(`#manual-single-form [data-manual-idx="${fieldIdx + 1}"]`);
    if (next) {
      next.focus();
      if (typeof next.select === 'function') next.select();
      return;
    }
  }
  saveManualSingleStudent(true);
}

function saveManualSingleStudent(keepOpen = true) {
  const s = manualEntryState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = (cls?.sections || []).find((sc) => sc.id === s.sectionId);
  if (!cls || !sec) {
    showToast('اختر الصف والشعبة أولاً', 'error');
    return;
  }

  const nameEl = document.getElementById('manual-stu-name');
  const name = String(nameEl?.value || '').trim();
  if (!name) {
    showToast('اكتب اسم الطالب أولاً', 'error');
    nameEl?.focus();
    return;
  }

  const scores = {};
  document.querySelectorAll('#manual-single-form input[data-manual-col]').forEach((inp) => {
    const raw = manualDigitsToWestern(inp.value).trim();
    if (raw !== '' && !Number.isNaN(Number(raw)) && Number(raw) >= 0) {
      scores[inp.dataset.manualCol] = Number(raw);
    }
  });

  const phone = String(document.getElementById('manual-stu-phone')?.value || '').trim();
  const behaviorRating = document.getElementById('manual-stu-behavior')?.value || 'ممتاز';
  const notes = String(document.getElementById('manual-stu-notes')?.value || '').trim();

  // Check if student already exists in this section
  const norm = normalizeSearchText(name);
  const existing = state.students.find(
    (st) => st.classId === cls.id && st.sectionId === sec.id && normalizeSearchText(st.name) === norm
  );

  if (existing) {
    if (Object.keys(scores).length > 0) {
      existing.scores = { ...(existing.scores || {}), ...scores };
      if (phone) existing.guardianPhone = phone;
      if (notes) existing.notes = notes;
      s.updatedCount++;
      showToast(`الطالب "${existing.name}" موجود مسبقاً — تم تحديث درجاته ✓`, 'success');
    } else {
      showToast(`الطالب "${existing.name}" موجود مسبقاً في هذه الشعبة`, 'info');
      nameEl?.focus();
      nameEl?.select?.();
      return;
    }
  } else {
    state.students.push({
      id: uid('stu'),
      classId: cls.id,
      sectionId: sec.id,
      name,
      guardianPhone: phone,
      behaviorRating,
      behaviorPoints: 0,
      behaviorLogs: [],
      scores,
      notes
    });
    s.addedCount++;
    const scCount = Object.keys(scores).length;
    showToast(
      scCount > 0 ? `تمت إضافة "${name}" مع (${scCount}) درجة ✓` : `تمت إضافة الطالب "${name}" ✓`,
      'success'
    );
  }

  selectedClassId = cls.id;
  selectedSectionId = sec.id;
  gradesSectionFilter = sec.id;
  if (s.stage && s.stage !== 'all') gradesStageTab = s.stage;

  saveState();
  renderCurrentView();

  if (keepOpen) {
    renderManualEntryModal();
  } else {
    closeModal();
  }
}

function renderManualBulkPreviewHtml(cls, sec, cols, rawText, updateExisting) {
  const secStudents = cls && sec ? getSectionStudents(cls.id, sec.id) : [];
  const rows = parseManualBulkLines(rawText, cols, secStudents);
  if (!rawText.trim()) {
    return '<div class="item-meta" style="text-align:center; padding:6px;">ابدأ بكتابة أو لصق أسماء الطلاب أعلاه (كل طالب في سطر) وستظهر المعاينة الفورية هنا.</div>';
  }
  if (rows.length === 0) {
    return '<div class="warn-banner" style="margin:0;">لم يتم التعرف على أسماء صالحة — اكتب كل اسم طالب في سطر مستقل.</div>';
  }

  let newCount = 0;
  let updCount = 0;
  let dupSkipCount = 0;
  let totalScores = 0;
  rows.forEach((r) => {
    totalScores += r.scoreCount;
    if (r.existingStudent) {
      if (updateExisting && r.scoreCount > 0) updCount++;
      else dupSkipCount++;
    } else {
      newCount++;
    }
  });

  const sampleRows = rows.slice(0, 6);
  return `
    <div class="info-banner" style="margin:0 0 8px; font-size:0.76rem;">
      ✓ تم تحليل <strong>${rows.length}</strong> سطر:
      <strong>${newCount}</strong> طالب جديد
      ${updCount > 0 ? `• تحديث درجات <strong>${updCount}</strong> طالب موجود` : ''}
      ${dupSkipCount > 0 ? `• تخطي <strong>${dupSkipCount}</strong> مكرر` : ''}
      ${totalScores > 0 ? `• إجمالي الدرجات: <strong>${totalScores}</strong>` : ''}
    </div>
    <div class="manual-bulk-preview-list">
      ${sampleRows
        .map((r, i) => {
          const scoreTags = cols
            .filter((c) => r.scoresMap[c.id] !== undefined)
            .map((c) => `<span class="badge ${r.scoresMap[c.id] > Number(c.maxScore) ? 'badge-fail' : 'badge-navy'}" style="font-size:0.65rem;">${escapeHTML(c.name)}: ${formatScore(r.scoresMap[c.id])}</span>`)
            .join(' ');
          const statusTag = r.existingStudent
            ? updateExisting && r.scoreCount > 0
              ? '<span class="badge badge-gold" style="font-size:0.64rem;">تحديث درجات</span>'
              : '<span class="badge badge-muted" style="font-size:0.64rem;">موجود</span>'
            : '<span class="badge badge-pass" style="font-size:0.64rem;">جديد</span>';
          return `
            <div class="manual-bulk-preview-row">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span class="gb-stu-num">${i + 1}</span>
                <strong style="font-size:0.78rem;">${escapeHTML(r.name)}</strong>
                ${statusTag}
              </div>
              ${scoreTags ? `<div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:4px;">${scoreTags}</div>` : ''}
            </div>
          `;
        })
        .join('')}
      ${rows.length > 6 ? `<div class="item-meta" style="text-align:center;">... و (${rows.length - 6}) طلاب آخرين</div>` : ''}
    </div>
  `;
}

function updateManualBulkPreview() {
  const ta = document.getElementById('manual-bulk-textarea');
  if (ta) manualEntryState.bulkText = ta.value;
  const cls = state.classes.find((c) => c.id === manualEntryState.classId);
  const sec = (cls?.sections || []).find((sc) => sc.id === manualEntryState.sectionId);
  const cols = getManualStageCols(cls, manualEntryState.stage);
  const box = document.getElementById('manual-bulk-preview');
  if (box && cls && sec) {
    box.innerHTML = renderManualBulkPreviewHtml(cls, sec, cols, manualEntryState.bulkText, manualEntryState.updateExisting);
  }
}

function applyManualBulkEntries() {
  const s = manualEntryState;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = (cls?.sections || []).find((sc) => sc.id === s.sectionId);
  if (!cls || !sec) return;
  const cols = getManualStageCols(cls, s.stage);
  const secStudents = getSectionStudents(cls.id, sec.id);
  const rows = parseManualBulkLines(s.bulkText, cols, secStudents);

  if (rows.length === 0) {
    showToast('اكتب اسم طالب واحد على الأقل أولاً', 'error');
    document.getElementById('manual-bulk-textarea')?.focus();
    return;
  }

  let added = 0;
  let updated = 0;
  let scoresApplied = 0;

  rows.forEach((r) => {
    if (r.existingStudent) {
      if (s.updateExisting && r.scoreCount > 0) {
        r.existingStudent.scores = { ...(r.existingStudent.scores || {}), ...r.scoresMap };
        updated++;
        scoresApplied += r.scoreCount;
      }
      return;
    }
    state.students.push({
      id: uid('stu'),
      classId: cls.id,
      sectionId: sec.id,
      name: r.name,
      guardianPhone: '',
      behaviorRating: 'ممتاز',
      behaviorPoints: 0,
      behaviorLogs: [],
      scores: { ...r.scoresMap },
      notes: ''
    });
    added++;
    scoresApplied += r.scoreCount;
  });

  if (added === 0 && updated === 0) {
    showToast('جميع الأسماء المدخلة موجودة مسبقاً في هذه الشعبة', 'info');
    return;
  }

  selectedClassId = cls.id;
  selectedSectionId = sec.id;
  gradesSectionFilter = sec.id;
  if (s.stage && s.stage !== 'all') gradesStageTab = s.stage;

  saveState();
  closeModal();
  renderCurrentView();

  const parts = [];
  if (added > 0) parts.push(`إضافة (${added}) طالب`);
  if (updated > 0) parts.push(`تحديث (${updated}) طالب`);
  if (scoresApplied > 0) parts.push(`توزيع (${scoresApplied}) درجة`);
  showToast(`تم ${parts.join(' و')} بنجاح ✓`, 'success');
}

function renderManualEntryModal() {
  const s = manualEntryState;
  const cls = state.classes.find((c) => c.id === s.classId) || state.classes[0];
  if (!cls) return;
  if (cls.id !== s.classId) {
    s.classId = cls.id;
    s.sectionId = cls.sections?.[0]?.id || '';
  }
  const sections = cls.sections || [];
  const sec = sections.find((sc) => sc.id === s.sectionId) || sections[0];
  if (sec && sec.id !== s.sectionId) s.sectionId = sec.id;

  const stageCols = getManualStageCols(cls, s.stage);
  const monthlyMeta = getStageMonthlyAvgMeta(cls, s.stage);
  const stageOptions = ['term1', 'midyear', 'term2', 'final', 'all']
    .map((k) => {
      const cnt = k === 'all' ? (cls.columns || []).length : getColsForStage(cls, k).length;
      if (k !== 'all' && cnt === 0) return '';
      return `<option value="${k}" ${s.stage === k ? 'selected' : ''}>${STAGE_LABELS[k]} (${cnt} خانات)</option>`;
    })
    .filter(Boolean)
    .join('');

  const sessionBanner =
    s.addedCount > 0 || s.updatedCount > 0
      ? `<div class="info-banner" style="margin-bottom:10px; font-size:0.78rem;">
          ✓ في هذه الجلسة: ${s.addedCount > 0 ? `تمت إضافة <strong>${s.addedCount}</strong> طالب` : ''}${s.addedCount > 0 && s.updatedCount > 0 ? ' • ' : ''}${s.updatedCount > 0 ? `تحديث درجات <strong>${s.updatedCount}</strong> طالب` : ''} — يمكنك متابعة الإدخال فوراً!
        </div>`
      : '';

  let bodyHtml = '';
  if (s.mode === 'single') {
    const totalNavFields = 1 + stageCols.length;
    bodyHtml = `
      ${sessionBanner}
      <form id="manual-single-form" onsubmit="event.preventDefault(); saveManualSingleStudent(true);">
        <div class="form-group">
          <label class="form-label">اسم الطالب الثلاثي</label>
          <input
            id="manual-stu-name"
            type="text"
            required
            class="input"
            data-manual-idx="0"
            placeholder="مثال: علي حسين كريم"
            autocomplete="off"
            onkeydown="handleManualSingleKeydown(event, 0, ${totalNavFields})"
          />
        </div>

        <div class="manual-scores-box">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:7px; flex-wrap:wrap;">
            <strong style="font-size:0.8rem; color:var(--primary);">📊 درجات الطالب (${STAGE_LABELS[s.stage] || 'السجل'}) — اختياري</strong>
            ${monthlyMeta.active ? '<span class="badge badge-navy" style="font-size:0.65rem;">(الشهر1 + الشهر2) ÷ 2 + اليومي + السلوك</span>' : ''}
          </div>
          ${
            stageCols.length === 0
              ? '<div class="item-meta">لا توجد خانات درجات في هذا الفصل بعد — يمكنك إضافة الطالب الآن وإضافة الخانات لاحقاً.</div>'
              : `
            <div class="manual-scores-grid">
              ${stageCols
                .map(
                  (col, idx) => `
                <div class="manual-score-field">
                  <label class="manual-score-lbl">${escapeHTML(col.name)} <small>(من ${col.maxScore}${monthlyMeta.active && isMonthlyExamColumn(col) ? ' ÷2' : ''})</small></label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    inputmode="decimal"
                    class="input manual-score-inp"
                    data-manual-col="${col.id}"
                    data-col-max="${col.maxScore}"
                    data-manual-idx="${idx + 1}"
                    placeholder="0 - ${col.maxScore}"
                    oninput="updateManualSinglePreview()"
                    onkeydown="handleManualSingleKeydown(event, ${idx + 1}, ${totalNavFields})"
                  />
                </div>
              `
                )
                .join('')}
            </div>
            <div id="manual-single-preview" class="manual-live-preview">
              ${renderManualLiveCalcBadgeHtml(cls, s.stage, {})}
            </div>
          `
          }
        </div>

        <details style="margin:8px 0 12px;">
          <summary style="cursor:pointer; font-size:0.77rem; font-weight:700; color:var(--text-muted);">
            + بيانات إضافية اختيارية (هاتف ولي الأمر، تقييم السلوك، ملاحظات)
          </summary>
          <div class="form-row" style="margin-top:8px;">
            <div class="form-group" style="margin-bottom:6px;">
              <label class="form-label">هاتف ولي الأمر (واتساب)</label>
              <input id="manual-stu-phone" type="tel" class="input" placeholder="0770xxxxxxx" />
            </div>
            <div class="form-group" style="margin-bottom:6px;">
              <label class="form-label">تقييم السلوك العام</label>
              <select id="manual-stu-behavior" class="select">
                <option value="ممتاز" selected>ممتاز</option>
                <option value="جيد">جيد</option>
                <option value="مقبول">مقبول</option>
                <option value="يحتاج متابعة">يحتاج متابعة</option>
              </select>
            </div>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">ملاحظات عن الطالب</label>
            <input id="manual-stu-notes" type="text" class="input" placeholder="اختياري..." />
          </div>
        </details>

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="submit" id="btn-manual-save-next" class="btn btn-emerald" style="flex:1.4;">✓ حفظ وإضافة الطالب التالي</button>
          <button type="button" id="btn-manual-save-close" class="btn btn-primary" style="flex:1;" onclick="saveManualSingleStudent(false)">✓ حفظ وإغلاق</button>
        </div>
      </form>
    `;
  } else {
    const colOrderChips = stageCols
      .map((c, idx) => `<span class="badge badge-navy" style="font-size:0.67rem;">${idx + 1}. ${escapeHTML(c.name)} (${c.maxScore})</span>`)
      .join(' ');
    const sampleNums = stageCols.map((c) => Math.round(Number(c.maxScore) * 0.85)).join(' ');
    bodyHtml = `
      <div class="info-banner" style="margin-bottom:8px; font-size:0.74rem;">
        <strong>💡 اكتب كل طالب في سطر مستقل:</strong> يمكنك كتابة <strong>الأسماء فقط</strong>، أو كتابة <strong>الاسم متبوعاً بالدرجات</strong> بمسافة واحدة لتُوزّع تلقائياً على خانات الفصل بالترتيب:
        ${colOrderChips ? `<div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:5px;">${colOrderChips}</div>` : ''}
      </div>

      <div class="form-group" style="margin-bottom:8px;">
        <label class="form-label">قائمة الطلاب (والدرجات اختيارياً — كل طالب في سطر)</label>
        <textarea
          id="manual-bulk-textarea"
          class="textarea"
          rows="7"
          placeholder="مثال (أسماء فقط):\nعلي حسين كريم\nمصطفى أحمد جاسم\n\nأو مثال (أسماء + درجات بالترتيب):\nعلي حسين كريم ${sampleNums || '54 58 18 20'}\nزينب حيدر محمد ${sampleNums || '58 60 20 20'}"
          oninput="updateManualBulkPreview()"
        >${escapeHTML(s.bulkText)}</textarea>
      </div>

      <label style="display:flex; align-items:center; gap:7px; font-size:0.77rem; font-weight:700; margin-bottom:10px; cursor:pointer; color:var(--primary);">
        <input type="checkbox" ${s.updateExisting ? 'checked' : ''} onchange="manualEntryState.updateExisting = this.checked; updateManualBulkPreview();" />
        تحديث درجات الطالب تلقائياً إذا كان اسمه موجوداً مسبقاً في الشعبة
      </label>

      <div id="manual-bulk-preview" style="margin-bottom:10px;">
        ${renderManualBulkPreviewHtml(cls, sec, stageCols, s.bulkText, s.updateExisting)}
      </div>

      <button type="button" id="btn-apply-manual-bulk" class="btn btn-emerald btn-block" onclick="applyManualBulkEntries()">
        ✓ اعتماد وإضافة الطلاب والدرجات إلى ${escapeHTML(cls.name)} — ${escapeHTML(sec?.name || '')}
      </button>
    `;
  }

  openModal(
    '✍️ إدخال الطلاب والدرجات يدوياً',
    `
    <div class="segmented" style="margin-bottom:10px;">
      <button type="button" class="seg-btn ${s.mode === 'single' ? 'active' : ''}" onclick="manualEntrySwitchMode('single')">1. طالب + درجاته (مستمر)</button>
      <button type="button" class="seg-btn ${s.mode === 'bulk' ? 'active' : ''}" onclick="manualEntrySwitchMode('bulk')">2. قائمة طلاب دفعة واحدة</button>
    </div>

    <div class="form-row" style="margin-bottom:8px;">
      <div>
        <label class="form-label">الصف الدراسي</label>
        <select class="select" style="height:36px;" onchange="manualEntryChangeClass(this.value)">
          ${state.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="form-label">الشعبة</label>
        <select class="select" style="height:36px;" onchange="manualEntryState.sectionId = this.value; renderManualEntryModal()">
          ${sections.map((sc) => `<option value="${sc.id}" ${sc.id === sec?.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
        </select>
      </div>
    </div>

    ${
      stageOptions
        ? `
      <div class="form-group" style="margin-bottom:10px;">
        <label class="form-label">الفصل / خانات الدرجات المستهدفة</label>
        <select class="select" style="height:36px;" onchange="manualEntryState.stage = this.value; renderManualEntryModal()">
          ${stageOptions}
        </select>
      </div>
    `
        : ''
    }

    ${bodyHtml}
  `
  );

  setTimeout(() => {
    if (s.mode === 'single') {
      document.getElementById('manual-stu-name')?.focus();
    } else {
      document.getElementById('manual-bulk-textarea')?.focus();
    }
  }, 50);
}

function updateGradebookInlinePreview(classId, stageKey) {
  const cls = state.classes.find((c) => c.id === classId);
  const box = document.getElementById('gb-inline-preview');
  if (!cls || !box) return;
  const scoresMap = {};
  document.querySelectorAll('#gb-inline-add-form input[data-gb-add-col]').forEach((inp) => {
    const colId = inp.dataset.gbAddCol;
    const colMax = Number(inp.dataset.colMax) || 100;
    const raw = manualDigitsToWestern(inp.value).trim();
    if (raw !== '' && !Number.isNaN(Number(raw))) {
      const val = Number(raw);
      scoresMap[colId] = val;
      inp.classList.toggle('over-max', val > colMax);
    } else {
      inp.classList.remove('over-max');
    }
  });
  box.innerHTML = renderManualLiveCalcBadgeHtml(cls, stageKey, scoresMap);
}

function submitGradebookInlineQuickAdd(e, classId) {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const secSelect = document.getElementById('gb-inline-sec');
  const sectionId =
    (secSelect && secSelect.value) ||
    (gradesSectionFilter !== 'all' ? gradesSectionFilter : selectedSectionId) ||
    cls.sections?.[0]?.id ||
    '';
  const sec = (cls.sections || []).find((sc) => sc.id === sectionId);
  if (!sec) {
    showToast('أضف شعبة لهذا الصف أولاً', 'error');
    return;
  }

  const nameEl = document.getElementById('gb-inline-name');
  const name = String(nameEl?.value || '').trim();
  if (!name) {
    showToast('اكتب اسم الطالب الثلاثي أولاً', 'error');
    nameEl?.focus();
    return;
  }

  const scores = {};
  document.querySelectorAll('#gb-inline-add-form input[data-gb-add-col]').forEach((inp) => {
    const raw = manualDigitsToWestern(inp.value).trim();
    if (raw !== '' && !Number.isNaN(Number(raw)) && Number(raw) >= 0) {
      scores[inp.dataset.gbAddCol] = Number(raw);
    }
  });

  const norm = normalizeSearchText(name);
  const existing = state.students.find(
    (st) => st.classId === cls.id && st.sectionId === sec.id && normalizeSearchText(st.name) === norm
  );

  if (existing) {
    if (Object.keys(scores).length > 0) {
      existing.scores = { ...(existing.scores || {}), ...scores };
      showToast(`تم تحديث درجات الطالب "${existing.name}" ✓`, 'success');
    } else {
      showToast(`الطالب "${existing.name}" موجود مسبقاً في هذه الشعبة`, 'info');
      nameEl?.focus();
      return;
    }
  } else {
    state.students.push({
      id: uid('stu'),
      classId: cls.id,
      sectionId: sec.id,
      name,
      guardianPhone: '',
      behaviorRating: 'ممتاز',
      behaviorPoints: 0,
      behaviorLogs: [],
      scores,
      notes: ''
    });
    const scCount = Object.keys(scores).length;
    showToast(
      scCount > 0 ? `تمت إضافة "${name}" مع (${scCount}) درجة إلى السجل ✓` : `تمت إضافة الطالب "${name}" إلى السجل ✓`,
      'success'
    );
  }

  saveState();
  renderGradesView();
  setTimeout(() => {
    const nextInp = document.getElementById('gb-inline-name');
    if (nextInp) {
      nextInp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nextInp.focus();
    }
  }, 60);
}

function openStudentModal(studentId = null) {
  if (!studentId) {
    openManualEntryModal('single');
    return;
  }
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  const stu = state.students.find((s) => s.id === studentId);
  if (!stu) {
    openManualEntryModal('single');
    return;
  }
  const targetCls = state.classes.find((c) => c.id === stu.classId) || cls;
  if (!targetCls) return;
  const secOpts = (targetCls.sections || [])
    .map((sc) => `<option value="${sc.id}" ${stu.sectionId === sc.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`)
    .join('');
  const allCols = targetCls.columns || [];

  openModal(
    'تعديل بيانات ودرجات الطالب',
    `
    <form onsubmit="saveStudentForm(event, '${stu.id}', '${targetCls.id}')">
      <div class="form-group">
        <label class="form-label">اسم الطالب الثلاثي</label>
        <input required name="name" class="input" placeholder="مثال: مصطفى أحمد كريم" value="${escapeHTML(stu.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الشعبة</label>
          <select name="sectionId" class="select">${secOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label">هاتف ولي الأمر (اختياري للواتساب)</label>
          <input type="tel" name="guardianPhone" class="input" placeholder="0770xxxxxxx" value="${escapeHTML(stu.guardianPhone || '')}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">تقييم السلوك العام</label>
          <select name="behaviorRating" class="select">
            ${['ممتاز', 'جيد', 'مقبول', 'يحتاج متابعة'].map((b) => `<option value="${b}" ${(stu.behaviorRating || 'ممتاز') === b ? 'selected' : ''}>${b}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">ملاحظات عن الطالب</label>
          <input name="notes" class="input" placeholder="اختياري..." value="${escapeHTML(stu.notes || '')}" />
        </div>
      </div>

      ${
        allCols.length > 0
          ? `
        <div class="manual-scores-box" style="margin-bottom:12px;">
          <strong style="display:block; font-size:0.8rem; color:var(--primary); margin-bottom:7px;">📊 تعديل درجات الطالب</strong>
          <div class="manual-scores-grid">
            ${allCols
              .map((col) => {
                const val = stu.scores?.[col.id];
                return `
                  <div class="manual-score-field">
                    <label class="manual-score-lbl">${escapeHTML(col.name)} <small>(${col.maxScore})</small></label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      inputmode="decimal"
                      name="score_${col.id}"
                      class="input manual-score-inp"
                      value="${val !== undefined && val !== null ? val : ''}"
                      placeholder="-"
                    />
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `
          : ''
      }

      <button type="submit" class="btn btn-primary btn-block">حفظ التعديلات والدرجات</button>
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
  const targetCls = state.classes.find((c) => c.id === classId);
  const nextScores = {};
  (targetCls?.columns || []).forEach((col) => {
    const raw = manualDigitsToWestern(fd.get(`score_${col.id}`) ?? '').trim();
    if (raw !== '' && !Number.isNaN(Number(raw)) && Number(raw) >= 0) {
      nextScores[col.id] = Number(raw);
    }
  });

  if (studentId) {
    const stu = state.students.find((s) => s.id === studentId);
    if (stu) {
      stu.name = name;
      stu.sectionId = sectionId;
      stu.guardianPhone = guardianPhone;
      stu.behaviorRating = behaviorRating;
      stu.notes = notes;
      stu.scores = nextScores;
    }
    showToast('تم تحديث بيانات ودرجات الطالب ✓', 'success');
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
      scores: nextScores,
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
function getActiveStageFilter(cls) {
  if (!classHasMultiTerms(cls)) return 'overall';
  if (gradesStageTab === 'final' || gradesStageTab === 'all') return 'overall';
  return gradesStageTab;
}

function mirrorTerm1ToTerm2(classId, stayInManager = false) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const t1Cols = getColsForStage(cls, 'term1');
  if (!t1Cols.length) {
    showToast('لا توجد خانات في الفصل الأول لنسخها', 'error');
    return;
  }
  const existingT2Names = new Set(getColsForStage(cls, 'term2').map((c) => normalizeSearchText(c.name)));
  let added = 0;
  t1Cols.forEach((col) => {
    const baseName = col.name.replace(/\s*\(?\s*(ف1|الفصل الأول)\s*\)?\s*$/g, '').trim() || col.name;
    const newName = `${baseName} (ف2)`;
    if (!existingT2Names.has(normalizeSearchText(newName))) {
      cls.columns.push({
        id: uid('col'),
        name: newName,
        maxScore: col.maxScore,
        includeInTotal: col.includeInTotal !== false,
        stage: 'term2',
        isMonthlyExam: isMonthlyExamColumn(col)
      });
      existingT2Names.add(normalizeSearchText(newName));
      added++;
    }
  });
  saveState();
  if (added === 0) {
    showToast('تفاصيل الفصل الثاني مطابقة للفصل الأول بالفعل ✓', 'default');
  } else {
    showToast(`تم نسخ (${added}) خانة من الفصل الأول إلى الفصل الثاني بنجاح ✓`, 'success');
  }
  if (stayInManager) {
    renderCurrentView();
    openManageColumnsModal(classId);
  } else {
    gradesStageTab = 'term2';
    renderCurrentView();
  }
}

function setupFullIraqiTerms(classId, stayInManager = false) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  let added = 0;
  if (getColsForStage(cls, 'midyear').length === 0) {
    cls.columns.push({ id: uid('col'), name: 'نصف السنة', maxScore: 100, includeInTotal: true, stage: 'midyear', isMonthlyExam: false });
    added++;
  }
  if (getColsForStage(cls, 'term2').length === 0) {
    const t1Cols = getColsForStage(cls, 'term1');
    t1Cols.forEach((col) => {
      const baseName = col.name.replace(/\s*\(?\s*(ف1|الفصل الأول)\s*\)?\s*$/g, '').trim() || col.name;
      cls.columns.push({
        id: uid('col'),
        name: `${baseName} (ف2)`,
        maxScore: col.maxScore,
        includeInTotal: col.includeInTotal !== false,
        stage: 'term2',
        isMonthlyExam: isMonthlyExamColumn(col)
      });
      added++;
    });
  }
  if (getColsForStage(cls, 'final').length === 0) {
    cls.columns.push({ id: uid('col'), name: 'درجة آخر السنة', maxScore: 100, includeInTotal: true, stage: 'final', isMonthlyExam: false });
    added++;
  }
  saveState();
  showToast(added > 0 ? `تم تفعيل نظام الفصول الكامل وإضافة (${added}) خانة ✓` : 'نظام الفصول الكامل مفعّل مسبقاً ✓', 'success');
  renderCurrentView();
  if (stayInManager) openManageColumnsModal(classId);
}

function setGradesStageTab(stage) {
  gradesStageTab = stage;
  renderGradesView();
}

function renderGradesView() {
  const el = document.getElementById('view-grades');
  const cls = getSelectedClass();
  if (!cls) {
    el.innerHTML = '<div class="empty-state">أضف صفاً دراسياً أولاً من تبويب <strong>الشعب</strong>.</div>';
    return;
  }

  const allCols = cls.columns || [];
  const multiTerm = classHasMultiTerms(cls);
  const stageFilter = getActiveStageFilter(cls);
  const visibleCols = gradesStageTab === 'all' ? allCols : getColsForStage(cls, gradesStageTab);
  const showFinalSummaryCols = multiTerm && (gradesStageTab === 'final' || gradesStageTab === 'all');
  const monthlyAvgMeta = getStageMonthlyAvgMeta(cls, gradesStageTab);

  const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
  const classAllStats = calcGroupPassStats(cls, 'all', stageFilter);
  const secLabel = gradesSectionFilter === 'all' ? 'كل الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');
  const stageTitle = STAGE_LABELS[gradesStageTab] || 'السجل';
  const totalLabel =
    gradesStageTab === 'final' || gradesStageTab === 'all'
      ? (multiTerm ? 'الدرجة النهائية' : (cls.calcMode === 'average' ? 'المعدل' : 'المجموع'))
      : gradesStageTab === 'midyear'
        ? 'نصف السنة'
        : `${cls.calcMode === 'average' ? 'معدل' : 'مجموع'} ${STAGE_SHORT_LABELS[gradesStageTab] || ''}`;

  const stageMissingBanner =
    gradesStageTab === 'term2' && visibleCols.length === 0
      ? `<div class="warn-banner" style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <span>لا توجد خانات في <strong>الفصل الثاني</strong> بعد.</span>
          <button type="button" class="btn btn-xs btn-primary" onclick="mirrorTerm1ToTerm2('${cls.id}')">📋 نسخ تفاصيل الفصل الأول إلى الفصل الثاني</button>
        </div>`
      : (gradesStageTab === 'midyear' || gradesStageTab === 'final') && visibleCols.length === 0
        ? `<div class="warn-banner" style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <span>لم تتم إضافة خانة <strong>${STAGE_LABELS[gradesStageTab]}</strong> بعد.</span>
            <button type="button" class="btn btn-xs btn-primary" onclick="setupFullIraqiTerms('${cls.id}')">⚡ إضافة نظام الفصول الكامل تلقائياً</button>
          </div>`
        : '';

  const totalTableCols =
    1 +
    (showFinalSummaryCols && gradesStageTab === 'final' ? 4 : 0) +
    visibleCols.length +
    (monthlyAvgMeta.active ? 1 : 0) +
    (showFinalSummaryCols && gradesStageTab === 'all' ? 1 : 0) +
    3;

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

      <!-- Iraqi Academic Stage Tabs -->
      <div class="stage-tabs" role="tablist" aria-label="الفصول الدراسية">
        ${['term1', 'midyear', 'term2', 'final', 'all']
          .map(
            (stKey) => {
              const stLocked = typeof isStageLocked === 'function' && isStageLocked(cls.id, stKey);
              return `
          <button type="button" class="stage-tab ${gradesStageTab === stKey ? 'active' : ''}" data-stage="${stKey}" onclick="setGradesStageTab('${stKey}')">
            ${stLocked ? '🔒 ' : ''}${STAGE_LABELS[stKey]}
          </button>
        `;
            }
          )
          .join('')}
      </div>

      <!-- Dedicated Term 1 Standalone Print & Share + Result Lock + Grade Rounding Bar (v9) -->
      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; padding-bottom:8px; border-bottom:1px solid var(--border);">
        <button type="button" id="btn-print-term1-only" class="btn btn-xs btn-primary" onclick="printTerm1OnlySheet('${cls.id}', '${gradesSectionFilter}')">🖨 طباعة الفصل الأول لوحده</button>
        <button type="button" id="btn-share-term1-only" class="btn btn-xs btn-emerald" onclick="openTerm1ShareModal('${cls.id}', '${gradesSectionFilter}')">📤 مشاركة الفصل الأول</button>
        <button type="button" id="btn-grade-rounding" class="btn btn-xs ${state.settings?.roundingMode && state.settings.roundingMode !== 'none' ? 'btn-gold' : 'btn-secondary'}" onclick="openGradeRoundingModal('${cls.id}', '${gradesStageTab}')">
          🔢 تقريب الكسور${state.settings?.roundingMode === 'ceil' ? ' (للأكبر ↑)' : state.settings?.roundingMode === 'floor' ? ' (للأصغر ↓)' : state.settings?.roundingMode === 'nearest' ? ' (لأقرب)' : ''}
        </button>
        <button type="button" id="btn-lock-stage" class="btn btn-xs ${typeof isStageLocked === 'function' && isStageLocked(cls.id, gradesStageTab) ? 'btn-gold' : 'btn-secondary'}" onclick="toggleStageResultLock('${cls.id}', '${gradesStageTab}')">
          ${typeof isStageLocked === 'function' && isStageLocked(cls.id, gradesStageTab) ? '🔓 فتح قفل الدرجات' : '🔒 قفل واعتماد النتائج'}
        </button>
      </div>

      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
        <button type="button" class="btn btn-xs btn-emerald" onclick="openManualEntryModal('single', '${cls.id}', '${gradesSectionFilter !== 'all' ? gradesSectionFilter : ''}', '${gradesStageTab}')">✍️ + طالب ودرجاته</button>
        <button type="button" class="btn btn-xs btn-primary" onclick="openManualEntryModal('bulk', '${cls.id}', '${gradesSectionFilter !== 'all' ? gradesSectionFilter : ''}', '${gradesStageTab}')">📋 إدخال قائمة دفعة واحدة</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openColumnModal('${cls.id}')">+ إضافة خانة</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openManageColumnsModal('${cls.id}')">⚙ إدارة الخانات (${allCols.length})</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="sortStudentsAlphabetically('${cls.id}', '${gradesSectionFilter}')" title="ترتيب أسماء الطلاب أبجدياً أ - ي">🔤 ترتيب أبجدي</button>
        <button type="button" class="btn btn-xs btn-gold" onclick="openPhotoImportModal('grades')">📷 توزيع درجات من صور</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="exportGradebookTotalsOnlyCSV()" title="تصدير المجموع الكلي فقط بصيغة Excel">📥 المجموع فقط</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openExportGradesModal()">📤 التصدير</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="printGradebookSheet()">🖨 طباعة الكشف الحالي</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="openClassModal('${cls.id}')">🏆 ${cls.passPercent ?? 50}% / ${cls.exemptionPercent ?? 90}%</button>
      </div>
      ${
        stats.rows.length > 0
          ? `
        <div class="search-box" style="margin-top:9px;">
          <span class="search-box-ico" aria-hidden="true">🔍</span>
          <input
            id="grades-search-input"
            type="search"
            class="input search-box-input"
            placeholder="ابحث بكتابة اسم الطالب داخل سجل الدرجات..."
            value="${escapeHTML(gradesSearchQuery)}"
            oninput="handleGradesSearchInput(this.value)"
            autocomplete="off"
          />
          <button type="button" id="grades-search-clear" class="search-clear-btn" ${gradesSearchQuery.trim() ? '' : 'hidden'} onclick="clearGradesSearch()" aria-label="مسح البحث">×</button>
        </div>
        <div id="grades-search-meta" class="search-results-meta" ${gradesSearchQuery.trim() ? '' : 'hidden'}></div>
      `
          : ''
      }
    </div>

    ${
      typeof isStageLocked === 'function' && isStageLocked(cls.id, gradesStageTab)
        ? `<div class="v8-lock-banner locked">
            <span>🔒 نتائج <strong>${escapeHTML(stageTitle)}</strong> معتمدة ومقفولة لمنع التعديل بالخطأ.</span>
            <button type="button" class="btn btn-xs btn-secondary" onclick="toggleStageResultLock('${cls.id}', '${gradesStageTab}')">🔓 فتح القفل</button>
          </div>`
        : ''
    }

    ${stageMissingBanner}

    <!-- Live Pass / Exemption / Fail Panel -->
    <div id="gb-pass-panel" class="pass-panel">
      ${renderPassPanelInnerHtml(stats, `${cls.name} — ${secLabel} (${stageTitle})`, classAllStats, gradesSectionFilter !== 'all', cls.exemptionPercent ?? 90)}
    </div>

    ${
      stats.rows.length === 0
        ? `<div class="empty-state">لا يوجد طلاب في ${escapeHTML(cls.name)} (${escapeHTML(secLabel)}).<br/><div style="display:flex; justify-content:center; gap:8px; margin-top:10px; flex-wrap:wrap;"><button type="button" class="btn btn-sm btn-emerald" onclick="openManualEntryModal('single', '${cls.id}', '${gradesSectionFilter !== 'all' ? gradesSectionFilter : ''}', '${gradesStageTab}')">✍️ إضافة طالب ودرجاته يدوياً</button><button type="button" class="btn btn-sm btn-primary" onclick="openManualEntryModal('bulk', '${cls.id}', '${gradesSectionFilter !== 'all' ? gradesSectionFilter : ''}', '${gradesStageTab}')">📋 قائمة طلاب دفعة واحدة</button><button type="button" class="btn btn-sm btn-gold" onclick="openPhotoImportModal('names')">📷 استيراد من صور</button></div></div>`
        : `
      <div class="gradebook-wrap">
        <table class="gb-table" id="gradebook-table">
          <thead>
            <tr>
              <th class="gb-sticky">اسم الطالب (${stats.rows.length})</th>
              ${
                showFinalSummaryCols && gradesStageTab === 'final'
                  ? `
                <th>ف1<br/><span class="gb-col-max">من 100</span></th>
                <th>نصف السنة<br/><span class="gb-col-max">من 100</span></th>
                <th>ف2<br/><span class="gb-col-max">من 100</span></th>
                <th>السعي السنوي<br/><span class="gb-col-max">إعفاء ≥ ${cls.exemptionPercent ?? 90}</span></th>
              `
                  : ''
              }
              ${visibleCols
                .map(
                  (col) => `
                <th>
                  <div class="gb-col-head">
                    <button type="button" class="gb-col-edit-btn" title="اضغط لتعديل أو حذف أو تحريك الخانة" onclick="openColumnModal('${cls.id}', '${col.id}')">
                      ${escapeHTML(col.name)} ✎
                    </button>
                    <span class="gb-col-max">من ${col.maxScore}${monthlyAvgMeta.active && col.includeInTotal !== false && isMonthlyExamColumn(col) ? ' • ÷2' : ''}${gradesStageTab === 'all' ? ` • ${STAGE_SHORT_LABELS[getColumnStage(col)] || ''}` : ''}${col.includeInTotal === false ? ' • إضافي' : ''}</span>
                  </div>
                </th>
              `
                )
                .join('')}
              <th class="gb-add-col-th">
                <button type="button" class="gb-add-col-btn" title="إضافة خانة درجات جديدة" onclick="openColumnModal('${cls.id}')">+ خانة</button>
              </th>
              ${monthlyAvgMeta.active ? `<th>معدل الشهرين<br/><span class="gb-col-max">(÷2) من ${monthlyAvgMeta.monthsMax}</span></th>` : ''}
              ${showFinalSummaryCols && gradesStageTab === 'all' ? '<th>السعي<br/><span class="gb-col-max">السنوي</span></th>' : ''}
              <th>${totalLabel}</th>
              <th>النتيجة</th>
            </tr>
          </thead>
          <tbody>
            ${stats.rows
              .map((row, rIdx) => {
                const s = row.student;
                const c = row.calc;
                const sm = getStatusBadgeMeta(c);
                const visible = matchesStudentSearch(s, gradesSearchQuery, cls.name, row.sectionName);
                return `
                  <tr id="gb-row-${s.id}" data-student-id="${s.id}" data-sec-name="${escapeHTML(row.sectionName)}" class="${sm.rowCls}" ${visible ? '' : 'hidden'}>
                    <td class="gb-sticky">
                      <div class="gb-stu-cell">
                        <div class="gb-stu-name" onclick="openStudentProfileModal('${s.id}')">
                          <span class="gb-stu-num">${rIdx + 1}</span>
                          <span>${escapeHTML(s.name)}${gradesSectionFilter === 'all' ? ` <small style="color:var(--text-muted); font-weight:600;">(${escapeHTML(row.sectionName)})</small>` : ''}</span>
                        </div>
                        <button type="button" class="gb-rename-btn" title="تعديل اسم الطالب" onclick="event.stopPropagation(); openQuickRenameModal('${s.id}')">✎</button>
                      </div>
                    </td>
                    ${
                      showFinalSummaryCols && gradesStageTab === 'final'
                        ? `
                      <td class="gb-calc-cell">${c.term1Pct !== null ? c.term1Pct : '-'}</td>
                      <td class="gb-calc-cell">${c.midyearPct !== null ? c.midyearPct : '-'}</td>
                      <td class="gb-calc-cell">${c.term2Pct !== null ? c.term2Pct : '-'}</td>
                      <td id="gb-sai-${s.id}" class="gb-calc-cell ${c.isExempt ? 'gb-sai-exempt' : ''}"><strong>${c.saiScore !== null ? c.saiScore : '-'}</strong></td>
                    `
                        : ''
                    }
                    ${visibleCols
                      .map((col, cIdx) => {
                        const val = s.scores?.[col.id];
                        const over = val !== undefined && val !== '' && Number(val) > Number(col.maxScore);
                        const isFinalExamAndExempt = getColumnStage(col) === 'final' && c.isExempt && (val === undefined || val === '' || val === null);
                        const colLocked = typeof isStageLocked === 'function' && isStageLocked(cls.id, getColumnStage(col));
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
                              placeholder="${isFinalExamAndExempt ? 'معفى' : '-'}"
                              ${colLocked ? 'readonly title="الدرجات مقفولة بعد الاعتماد"' : ''}
                              oninput="handleInlineScoreInput('${s.id}', '${col.id}', this, ${col.maxScore})"
                              onkeydown="handleGradeKeyNav(event, ${rIdx}, ${cIdx})"
                            />
                          </td>
                        `;
                      })
                      .join('')}
                    <td class="gb-add-col-td">·</td>
                    ${monthlyAvgMeta.active ? `<td id="gb-mavg-${s.id}" class="gb-calc-cell"><strong>${c.monthsAvg !== null ? formatScore(c.monthsAvg) : '-'}</strong></td>` : ''}
                    ${showFinalSummaryCols && gradesStageTab === 'all' ? `<td id="gb-sai-${s.id}" class="gb-calc-cell ${c.isExempt ? 'gb-sai-exempt' : ''}"><strong>${c.saiScore !== null ? c.saiScore : '-'}</strong></td>` : ''}
                    <td id="gb-tot-${s.id}" class="gb-total-cell">${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</td>
                    <td id="gb-res-${s.id}"><span class="badge ${sm.badgeCls}">${sm.label}${c.percent !== null ? ` ${c.percent}%` : ''}</span></td>
                  </tr>
                `;
              })
              .join('')}
            <tr id="gb-search-empty" hidden>
              <td colspan="${totalTableCols}" style="padding:18px 10px; color:var(--text-muted); font-weight:700;">
                لا يوجد طالب مطابق في هذا السجل —
                <button type="button" class="btn btn-xs btn-primary" onclick="openGlobalSearchModal(gradesSearchQuery)">بحث في كل الصفوف</button>
                <button type="button" class="btn btn-xs btn-secondary" onclick="clearGradesSearch()">عرض الكل</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="item-meta" style="text-align:center;">
        💡 ${monthlyAvgMeta.active ? 'تُحسب درجة الشهرين تلقائياً: <strong>(الشهر الأول + الشهر الثاني) ÷ 2</strong> ثم يُضاف لها التحضير اليومي والسلوك = <strong>100</strong> • ' : ''}اضغط <strong>✎</strong> بجانب اسم الطالب لتعديل اسمه، واضغط <strong>Enter</strong> للانتقال للطالب التالي.
      </div>
    `
    }

    ${
      cls.sections && cls.sections.length > 0
        ? `
      <div class="gb-quick-add-card" id="gb-quick-add-card">
        <div class="gb-quick-add-head">
          <div>
            <strong style="font-size:0.84rem; color:var(--primary);">✍️ إضافة طالب ودرجاته مباشرة هنا (${escapeHTML(stageTitle)})</strong>
            <div class="item-meta">اكتب الاسم والدرجات واضغط إضافة (أو Enter) لإضافته فوراً للسجل ومتابعة الطالب التالي</div>
          </div>
          ${
            gradesSectionFilter === 'all'
              ? `<select id="gb-inline-sec" class="select" style="width:auto; height:32px; font-size:0.76rem; padding:2px 8px;">
                  ${cls.sections.map((sc) => `<option value="${sc.id}" ${sc.id === selectedSectionId ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
                </select>`
              : `<span class="badge badge-navy">${escapeHTML(secLabel)}</span>`
          }
        </div>
        <form id="gb-inline-add-form" onsubmit="submitGradebookInlineQuickAdd(event, '${cls.id}')">
          <div class="form-group" style="margin-bottom:8px;">
            <input id="gb-inline-name" type="text" required class="input" placeholder="اكتب اسم الطالب الثلاثي الجديد..." autocomplete="off" />
          </div>
          ${
            visibleCols.length > 0
              ? `
            <div class="manual-scores-grid" style="margin-bottom:8px;">
              ${visibleCols
                .map(
                  (col) => `
                <div class="manual-score-field">
                  <label class="manual-score-lbl">${escapeHTML(col.name)} <small>(${col.maxScore}${monthlyAvgMeta.active && isMonthlyExamColumn(col) ? ' ÷2' : ''})</small></label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    inputmode="decimal"
                    class="input manual-score-inp"
                    data-gb-add-col="${col.id}"
                    data-col-max="${col.maxScore}"
                    placeholder="-"
                    oninput="updateGradebookInlinePreview('${cls.id}', '${gradesStageTab}')"
                  />
                </div>
              `
                )
                .join('')}
            </div>
            <div id="gb-inline-preview" class="manual-live-preview" style="margin-bottom:8px;">
              ${renderManualLiveCalcBadgeHtml(cls, gradesStageTab, {})}
            </div>
          `
              : ''
          }
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" id="btn-gb-inline-add" class="btn btn-emerald btn-sm" style="flex:1;">+ إضافة الطالب ودرجاته للسجل</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="openManualEntryModal('bulk', '${cls.id}', '${gradesSectionFilter !== 'all' ? gradesSectionFilter : ''}', '${gradesStageTab}')">📋 إدخال قائمة كاملة</button>
          </div>
        </form>
      </div>
    `
        : ''
    }
  `;

  if (gradesSearchQuery.trim() && stats.rows.length > 0) {
    applyGradesSearchFilterDom();
  }
}

function applyGradesSearchFilterDom() {
  const cls = getSelectedClass();
  const q = gradesSearchQuery.trim();
  const clearBtn = document.getElementById('grades-search-clear');
  if (clearBtn) clearBtn.hidden = !q;

  const rows = Array.from(document.querySelectorAll('#gradebook-table tbody tr[data-student-id]'));
  let shown = 0;
  rows.forEach((tr) => {
    const stu = state.students.find((s) => s.id === tr.dataset.studentId);
    const secName = tr.dataset.secName || '';
    const ok = !q || matchesStudentSearch(stu, q, cls?.name || '', secName);
    tr.hidden = !ok;
    if (ok) shown++;
  });

  const emptyRow = document.getElementById('gb-search-empty');
  if (emptyRow) emptyRow.hidden = !(q && shown === 0);

  const metaEl = document.getElementById('grades-search-meta');
  if (metaEl) {
    metaEl.hidden = !q;
    if (q) {
      metaEl.innerHTML = `عرض <strong>${shown}</strong> من <strong>${rows.length}</strong> طالب`;
    }
  }
}

function handleGradesSearchInput(val) {
  gradesSearchQuery = val;
  applyGradesSearchFilterDom();
}

function clearGradesSearch() {
  gradesSearchQuery = '';
  const inp = document.getElementById('grades-search-input');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  applyGradesSearchFilterDom();
}

function renderPassPanelInnerHtml(stats, titleLabel, classAllStats = null, showClassNote = false, exemptThreshold = 90) {
  const classSummaryLine =
    showClassNote && classAllStats
      ? `<div class="item-meta" style="margin-top:6px; padding-top:5px; border-top:1px dashed var(--border);">إجمالي الصف بالكامل: نجاح <strong style="color:var(--emerald-text);">${classAllStats.passRate}% (${classAllStats.pass})</strong> • إعفاء 🏆 <strong style="color:var(--gold);">${classAllStats.exempt}</strong> • رسوب <strong style="color:var(--danger);">${classAllStats.failRate}% (${classAllStats.fail})</strong></div>`
      : '';

  return `
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:7px; gap:6px; flex-wrap:wrap;">
      <strong style="font-size:0.8rem; color:var(--primary);">إحصائية ${escapeHTML(titleLabel)}</strong>
      <span class="item-meta">المتوسط: <strong>${formatScore(stats.avgScore)}</strong> • الإعفاء ≥ ${exemptThreshold}</span>
    </div>
    <div class="pass-metrics pass-metrics-5">
      <div class="pass-metric">
        <div class="pass-metric-lbl">ناجح</div>
        <div class="pass-metric-val" style="color:var(--emerald-text);">${stats.pass}</div>
      </div>
      <div class="pass-metric pass-metric-exempt">
        <div class="pass-metric-lbl">🏆 إعفاء</div>
        <div class="pass-metric-val" style="color:var(--gold);">${stats.exempt}</div>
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
  const colObj = (cls.columns || []).find((c) => c.id === colId);
  if (colObj && typeof isStageLocked === 'function' && isStageLocked(cls.id, getColumnStage(colObj))) {
    const prev = s.scores?.[colId];
    inputEl.value = prev !== undefined && prev !== null ? prev : '';
    showToast('🔒 هذه المرحلة مقفولة بعد اعتماد النتائج — افتح القفل أولاً للتعديل', 'error');
    return;
  }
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
  const stageFilter = getActiveStageFilter(cls);
  const c = calcStudentTotals(s, cls, stageFilter);
  const sm = getStatusBadgeMeta(c);
  const rowEl = document.getElementById(`gb-row-${s.id}`);
  const mavgEl = document.getElementById(`gb-mavg-${s.id}`);
  const saiEl = document.getElementById(`gb-sai-${s.id}`);
  const totEl = document.getElementById(`gb-tot-${s.id}`);
  const resEl = document.getElementById(`gb-res-${s.id}`);
  if (rowEl) {
    rowEl.classList.remove('gb-row-pass', 'gb-row-fail', 'gb-row-exempt');
    if (sm.rowCls) rowEl.classList.add(sm.rowCls);
  }
  if (mavgEl) {
    mavgEl.innerHTML = `<strong>${c.monthsAvg !== null ? formatScore(c.monthsAvg) : '-'}</strong>`;
  }
  if (saiEl) {
    saiEl.innerHTML = `<strong>${c.saiScore !== null ? c.saiScore : '-'}</strong>`;
    saiEl.classList.toggle('gb-sai-exempt', Boolean(c.isExempt));
  }
  if (totEl) totEl.textContent = c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-';
  if (resEl) {
    resEl.innerHTML = `<span class="badge ${sm.badgeCls}">${sm.label}${c.percent !== null ? ` ${c.percent}%` : ''}</span>`;
  }

  const panelEl = document.getElementById('gb-pass-panel');
  if (panelEl) {
    const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
    const allStats = calcGroupPassStats(cls, 'all', stageFilter);
    const secLabel = gradesSectionFilter === 'all' ? 'كل الشعب' : (cls.sections.find((sec) => sec.id === gradesSectionFilter)?.name || '');
    const stageTitle = STAGE_LABELS[gradesStageTab] || 'السجل';
    panelEl.innerHTML = renderPassPanelInnerHtml(stats, `${cls.name} — ${secLabel} (${stageTitle})`, allStats, gradesSectionFilter !== 'all', cls.exemptionPercent ?? 90);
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

const GRADE_COLUMN_PRESETS = [
  { name: 'الشهر الأول (ف1)', max: 60, stage: 'term1', isMonthlyExam: true },
  { name: 'الشهر الثاني (ف1)', max: 60, stage: 'term1', isMonthlyExam: true },
  { name: 'امتحان يومي', max: 10, stage: 'term1', isMonthlyExam: false },
  { name: 'الشفهي', max: 10, stage: 'term1', isMonthlyExam: false },
  { name: 'الواجبات', max: 10, stage: 'term1', isMonthlyExam: false },
  { name: 'التحضير اليومي', max: 20, stage: 'term1', isMonthlyExam: false },
  { name: 'نصف السنة', max: 100, stage: 'midyear', isMonthlyExam: false },
  { name: 'الشهر الأول (ف2)', max: 60, stage: 'term2', isMonthlyExam: true },
  { name: 'الشهر الثاني (ف2)', max: 60, stage: 'term2', isMonthlyExam: true },
  { name: 'درجة آخر السنة', max: 100, stage: 'final', isMonthlyExam: false }
];

function fillColumnPreset(name, max, stage = '', isMonthly = false) {
  const nEl = document.getElementById('col-name-input');
  const mEl = document.getElementById('col-max-input');
  const sEl = document.getElementById('col-stage-select');
  const moEl = document.getElementById('chk-col-monthly');
  if (nEl) nEl.value = name;
  if (mEl) mEl.value = max;
  if (sEl && stage) sEl.value = stage;
  if (moEl) moEl.checked = Boolean(isMonthly);
  nEl?.focus();
}

function openColumnModal(classId, colId = null) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const colIdx = colId ? cls.columns.findIndex((x) => x.id === colId) : -1;
  const col = colIdx !== -1 ? cls.columns[colIdx] : null;
  const defaultStage = col ? getColumnStage(col) : (gradesStageTab !== 'all' ? gradesStageTab : 'term1');

  openModal(
    col ? `تعديل خانة: ${col.name}` : `إضافة خانة درجات جديدة — ${cls.name}`,
    `
    ${
      !col
        ? `
      <div class="form-group">
        <label class="form-label">خانات جاهزة (اضغط للتعبئة السريعة):</label>
        <div class="col-preset-chips">
          ${GRADE_COLUMN_PRESETS.map(
            (p) => `<button type="button" class="col-preset-chip" onclick="fillColumnPreset('${escapeHTML(p.name)}', ${p.max}, '${p.stage || defaultStage}', ${Boolean(p.isMonthlyExam)})">${escapeHTML(p.name)} (${p.max})</button>`
          ).join('')}
        </div>
      </div>
    `
        : ''
    }
    <form onsubmit="saveColumnForm(event, '${cls.id}', '${col?.id || ''}')">
      <div class="form-group">
        <label class="form-label">اسم الخانة</label>
        <input id="col-name-input" required name="name" class="input" placeholder="مثال: امتحان يومي / الشفهي / نصف السنة / درجة آخر السنة" value="${escapeHTML(col?.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">الدرجة العظمى</label>
          <input id="col-max-input" required type="number" min="1" max="1000" name="maxScore" class="input" value="${col ? col.maxScore : 10}" />
        </div>
        <div class="form-group">
          <label class="form-label">الفصل / المرحلة</label>
          <select id="col-stage-select" name="stage" class="select">
            <option value="term1" ${defaultStage === 'term1' ? 'selected' : ''}>الفصل الأول</option>
            <option value="midyear" ${defaultStage === 'midyear' ? 'selected' : ''}>نصف السنة</option>
            <option value="term2" ${defaultStage === 'term2' ? 'selected' : ''}>الفصل الثاني</option>
            <option value="final" ${defaultStage === 'final' ? 'selected' : ''}>آخر السنة</option>
          </select>
        </div>
      </div>
      <div class="form-group" style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" id="chk-col-incl" name="includeInTotal" ${!col || col.includeInTotal !== false ? 'checked' : ''} />
        <label for="chk-col-incl" style="font-size:0.84rem; font-weight:700;">تدخل هذه الخانة في حساب المجموع النهائي والنجاح</label>
      </div>
      <div class="form-group" style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" id="chk-col-monthly" name="isMonthlyExam" ${col && isMonthlyExamColumn(col) ? 'checked' : ''} />
        <label for="chk-col-monthly" style="font-size:0.8rem; font-weight:700; color:var(--primary);">امتحان شهري (يُجمع مع الشهر الآخر ويُقسم على 2)</label>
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
        : `
      <button type="button" class="btn btn-sm btn-secondary btn-block" style="margin-top:8px;" onclick="openManageColumnsModal('${cls.id}')">
        📋 فتح إدارة جميع الخانات والفصول
      </button>
    `
    }
  `
  );
}

function openManageColumnsModal(classId) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const cols = cls.columns || [];
  const defaultStage = gradesStageTab !== 'all' ? gradesStageTab : 'term1';

  openModal(
    `📋 إدارة خانات الدرجات والفصول — ${cls.name}`,
    `
    <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
      <button type="button" class="btn btn-xs btn-primary" onclick="mirrorTerm1ToTerm2('${cls.id}', true)">📋 نسخ تفاصيل ف1 → ف2</button>
      <button type="button" class="btn btn-xs btn-gold" onclick="setupFullIraqiTerms('${cls.id}', true)">⚡ تفعيل نظام الفصول الكامل</button>
    </div>

    <div class="ocr-quick-col-box" style="margin-bottom:12px;">
      <strong style="display:block; font-size:0.8rem; color:var(--primary); margin-bottom:6px;">⚡ إضافة فورية بضغطة واحدة:</strong>
      <div class="col-preset-chips" style="margin-bottom:10px;">
        ${GRADE_COLUMN_PRESETS.map(
          (p) => `<button type="button" class="col-preset-chip" onclick="quickAddPresetColumn('${cls.id}', '${escapeHTML(p.name)}', ${p.max}, '${p.stage || defaultStage}')">+ ${escapeHTML(p.name)} (${p.max})</button>`
        ).join('')}
      </div>
      <form onsubmit="quickAddColumnFromManager(event, '${cls.id}')">
        <div class="form-row" style="margin-bottom:7px;">
          <div>
            <label class="form-label">اسم خانة مخصصة</label>
            <input required name="name" class="input" style="height:35px; font-size:0.8rem;" placeholder="مثال: امتحان الشهر الثالث" />
          </div>
          <div>
            <label class="form-label">الدرجة العظمى</label>
            <input required type="number" min="1" max="1000" name="maxScore" class="input" style="height:35px; font-size:0.8rem;" value="10" />
          </div>
        </div>
        <div class="form-group" style="margin-bottom:7px;">
          <label class="form-label">الفصل / المرحلة</label>
          <select name="stage" class="select" style="height:35px; font-size:0.8rem;">
            <option value="term1" ${defaultStage === 'term1' ? 'selected' : ''}>الفصل الأول</option>
            <option value="midyear" ${defaultStage === 'midyear' ? 'selected' : ''}>نصف السنة</option>
            <option value="term2" ${defaultStage === 'term2' ? 'selected' : ''}>الفصل الثاني</option>
            <option value="final" ${defaultStage === 'final' ? 'selected' : ''}>آخر السنة</option>
          </select>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:6px; font-size:0.77rem; font-weight:700; cursor:pointer;">
            <input type="checkbox" name="includeInTotal" checked />
            تدخل بالمجموع النهائي
          </label>
          <button type="submit" class="btn btn-sm btn-emerald">+ إضافة الخانة الآن</button>
        </div>
      </form>
    </div>

    <div class="section-header" style="margin:6px 0;">
      <strong style="font-size:0.82rem; color:var(--primary);">الخانات الموجودة في السجل (${cols.length})</strong>
    </div>
    <div id="col-mgr-list" style="margin-bottom:12px;">
      ${cols
        .map((col, idx) => {
          const st = getColumnStage(col);
          return `
            <div class="col-mgr-row">
              <div style="flex:1; min-width:130px;">
                <div style="font-weight:800; font-size:0.82rem; color:var(--text);">
                  <span class="gb-stu-num">${idx + 1}.</span> ${escapeHTML(col.name)}
                  <span class="badge badge-navy" style="margin-right:3px;">من ${col.maxScore}</span>
                  <span class="badge badge-gold" style="margin-right:3px;">${STAGE_SHORT_LABELS[st] || 'ف1'}</span>
                </div>
                <label style="display:inline-flex; align-items:center; gap:5px; font-size:0.71rem; color:var(--text-muted); margin-top:3px; cursor:pointer;">
                  <input type="checkbox" ${col.includeInTotal !== false ? 'checked' : ''} onchange="toggleColumnInTotal('${cls.id}', '${col.id}', this.checked)" />
                  تدخل بالمجموع النهائي
                </label>
              </div>
              <div style="display:flex; gap:4px; align-items:center;">
                <button type="button" class="btn btn-xs btn-secondary" title="تحريك للأعلى/يمين" onclick="moveColumnInManager('${cls.id}', '${col.id}', -1)" ${idx === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="btn btn-xs btn-secondary" title="تحريك للأسفل/يسار" onclick="moveColumnInManager('${cls.id}', '${col.id}', 1)" ${idx === cols.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="btn btn-xs btn-secondary" title="تعديل" onclick="openColumnModal('${cls.id}', '${col.id}')">✎</button>
                <button type="button" class="btn btn-xs btn-danger" title="حذف" onclick="deleteColumnInManager('${cls.id}', '${col.id}')" ${cols.length <= 1 ? 'disabled' : ''}>×</button>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
    <button type="button" class="btn btn-primary btn-block" onclick="closeModal()">✓ حفظ وإغلاق</button>
  `
  );
}

function quickAddPresetColumn(classId, name, maxScore, stage = 'term1') {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const newCol = { id: uid('col'), name, maxScore: Math.max(1, Number(maxScore) || 10), includeInTotal: true, stage: STAGE_SHORT_LABELS[stage] ? stage : 'term1' };
  cls.columns.push(newCol);
  if (typeof ocrModalState !== 'undefined') ocrModalState.columnId = newCol.id;
  saveState();
  renderCurrentView();
  openManageColumnsModal(classId);
  showToast(`تمت إضافة خانة "${name}" (من ${newCol.maxScore}) ✓`, 'success');
}

function quickAddColumnFromManager(e, classId) {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const fd = new FormData(e.target);
  const name = String(fd.get('name') || '').trim();
  const maxScore = Math.max(1, Number(fd.get('maxScore')) || 10);
  const stage = String(fd.get('stage') || 'term1');
  const includeInTotal = Boolean(fd.get('includeInTotal'));
  if (!name) return;

  const newCol = { id: uid('col'), name, maxScore, includeInTotal, stage: STAGE_SHORT_LABELS[stage] ? stage : 'term1' };
  cls.columns.push(newCol);
  if (typeof ocrModalState !== 'undefined') ocrModalState.columnId = newCol.id;
  saveState();
  renderCurrentView();
  openManageColumnsModal(classId);
  showToast(`تمت إضافة خانة "${name}" (من ${maxScore}) ✓`, 'success');
}

function toggleColumnInTotal(classId, colId, checked) {
  const cls = state.classes.find((c) => c.id === classId);
  const col = cls?.columns?.find((c) => c.id === colId);
  if (!col) return;
  col.includeInTotal = Boolean(checked);
  saveState();
  renderCurrentView();
  openManageColumnsModal(classId);
}

function moveColumnInManager(classId, colId, dir) {
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const idx = cls.columns.findIndex((c) => c.id === colId);
  const next = idx + dir;
  if (idx === -1 || next < 0 || next >= cls.columns.length) return;
  const [item] = cls.columns.splice(idx, 1);
  cls.columns.splice(next, 0, item);
  saveState();
  renderCurrentView();
  openManageColumnsModal(classId);
}

function deleteColumnInManager(classId, colId) {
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
  renderCurrentView();
  openManageColumnsModal(classId);
  showToast('تم حذف الخانة');
}

function saveColumnForm(e, classId, colId = '') {
  e.preventDefault();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) return;
  const fd = new FormData(e.target);
  const name = String(fd.get('name') || '').trim();
  const maxScore = Math.max(1, Number(fd.get('maxScore')) || 10);
  const stage = String(fd.get('stage') || (gradesStageTab !== 'all' ? gradesStageTab : 'term1'));
  const includeInTotal = Boolean(fd.get('includeInTotal'));
  const isMonthlyExam = Boolean(fd.get('isMonthlyExam'));
  if (!name) return;

  if (colId) {
    const col = cls.columns.find((c) => c.id === colId);
    if (col) {
      col.name = name;
      col.maxScore = maxScore;
      col.stage = STAGE_SHORT_LABELS[stage] ? stage : 'term1';
      col.includeInTotal = includeInTotal;
      col.isMonthlyExam = isMonthlyExam;
    }
    showToast('تم تعديل الخانة وإعادة حساب المجاميع ✓', 'success');
  } else {
    const newCol = { id: uid('col'), name, maxScore, includeInTotal, stage: STAGE_SHORT_LABELS[stage] ? stage : 'term1', isMonthlyExam };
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
  if (typeof renderDailyViewV9 === 'function') renderDailyViewV9();
  else renderDailyView();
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
  if (typeof renderDailyViewV9 === 'function') renderDailyViewV9();
  else renderDailyView();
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
          <select class="select" style="height:35px;" onchange="selectedSectionId=this.value; if(typeof renderDailyViewV9==='function') renderDailyViewV9(); else renderDailyView();">
            ${cls.sections.map((sc) => `<option value="${sc.id}" ${sc.id === sec.id ? 'selected' : ''}>${escapeHTML(sc.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
        <input type="date" class="input" style="max-width:155px; height:34px;" value="${selectedDailyDate}" onchange="selectedDailyDate=this.value; if(typeof renderDailyViewV9==='function') renderDailyViewV9(); else renderDailyView();" />
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-emerald" onclick="bulkMarkDaily('att', 'present', 'تم تحضير جميع طلاب الشعبة ✓')">✓ تحضير الكل</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="sortStudentsAlphabetically('${cls.id}', '${sec.id}')">🔤 ترتيب أبجدي</button>
          <button type="button" class="btn btn-xs btn-gold" onclick="openSyncDailyToGradeModal()">⚡ ترحيل للدرجات</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="printDailyAttendanceSheet()">🖨 طباعة الكشف</button>
        </div>
      </div>
      ${
        students.length > 0
          ? `
        <div class="search-box" style="margin-top:9px;">
          <span class="search-box-ico" aria-hidden="true">🔍</span>
          <input
            id="daily-search-input"
            type="search"
            class="input search-box-input"
            placeholder="ابحث بكتابة اسم الطالب في الغياب والتحضير..."
            value="${escapeHTML(dailySearchQuery)}"
            oninput="handleDailySearchInput(this.value)"
            autocomplete="off"
          />
          <button type="button" id="daily-search-clear" class="search-clear-btn" ${dailySearchQuery.trim() ? '' : 'hidden'} onclick="clearDailySearch()" aria-label="مسح البحث">×</button>
        </div>
        <div id="daily-search-meta" class="search-results-meta" ${dailySearchQuery.trim() ? '' : 'hidden'}></div>
      `
          : ''
      }
    </div>

    <div class="info-banner" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
      <span>تاريخ <strong>${selectedDailyDate}</strong> • الطلاب: <strong>${students.length}</strong></span>
      <span>حضور: <strong style="color:var(--emerald-text);">${pCnt}</strong> • غياب: <strong style="color:var(--danger);">${aCnt}</strong> • إجازة: <strong style="color:var(--gold);">${eCnt}</strong></span>
    </div>

    ${
      students.length === 0
        ? '<div class="empty-state">لا يوجد طلاب في هذه الشعبة بعد.</div>'
        : `
      <div id="daily-students-list">
        ${students
          .map((s, idx) => {
            const rec = getDailyRec(selectedDailyDate, cls.id, sec.id, s.id);
            const dSt = getStudentDailyStats(s.id);
            const absWarn = dSt.absentDays >= (state.settings.absenceAlertLimit || 5);
            const visible = matchesStudentSearch(s, dailySearchQuery, cls.name, sec.name);
            return `
              <div class="item-card daily-student-card" data-student-id="${s.id}" ${visible ? '' : 'hidden'}>
                <div class="item-top" style="margin-bottom:4px;">
                  <div>
                    <h3 class="item-title" style="display:flex; align-items:center; gap:5px;">
                      <span>${idx + 1}. ${escapeHTML(s.name)}</span>
                      <button type="button" class="gb-rename-btn" title="تعديل اسم الطالب" onclick="openQuickRenameModal('${s.id}')">✎</button>
                    </h3>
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
          .join('')}
      </div>
      <div id="daily-search-empty" class="empty-state" hidden>
        لا يوجد طالب مطابق في هذه الشعبة —
        <div style="display:flex; justify-content:center; gap:8px; margin-top:8px;">
          <button type="button" class="btn btn-xs btn-primary" onclick="openGlobalSearchModal(dailySearchQuery)">بحث في كل الصفوف</button>
          <button type="button" class="btn btn-xs btn-secondary" onclick="clearDailySearch()">عرض الكل</button>
        </div>
      </div>
    `
    }
  `;

  if (dailySearchQuery.trim() && students.length > 0) {
    applyDailySearchFilterDom();
  }
}

function applyDailySearchFilterDom() {
  const cls = getSelectedClass();
  const sec = getSelectedSection();
  const q = dailySearchQuery.trim();
  const clearBtn = document.getElementById('daily-search-clear');
  if (clearBtn) clearBtn.hidden = !q;

  const cards = Array.from(document.querySelectorAll('#daily-students-list .daily-student-card'));
  let shown = 0;
  cards.forEach((card) => {
    const stu = state.students.find((s) => s.id === card.dataset.studentId);
    const ok = !q || matchesStudentSearch(stu, q, cls?.name || '', sec?.name || '');
    card.hidden = !ok;
    if (ok) shown++;
  });

  const emptyEl = document.getElementById('daily-search-empty');
  if (emptyEl) emptyEl.hidden = !(q && shown === 0);

  const metaEl = document.getElementById('daily-search-meta');
  if (metaEl) {
    metaEl.hidden = !q;
    if (q) {
      metaEl.innerHTML = `عرض <strong>${shown}</strong> من <strong>${cards.length}</strong> طالب`;
    }
  }
}

function handleDailySearchInput(val) {
  dailySearchQuery = val;
  applyDailySearchFilterDom();
}

function clearDailySearch() {
  dailySearchQuery = '';
  const inp = document.getElementById('daily-search-input');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  applyDailySearchFilterDom();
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
  const topStats = targetCls ? calcGroupPassStats(targetCls, 'all', 'overall') : null;
  const failRows = topStats ? topStats.rows.filter((r) => r.calc.status === 'fail') : [];
  const exemptRows = topStats ? topStats.exemptRows || [] : [];

  el.innerHTML = `
    <div class="section-header" style="margin-top:0;">
      <h2 class="section-title">نسب النجاح والإعفاء والرسوب لكل صف</h2>
      <button type="button" class="btn btn-sm btn-emerald" onclick="printAllClassesSummarySheet()">🖨 طباعة التقرير</button>
    </div>

    ${
      state.classes.length === 0
        ? '<div class="empty-state">لا توجد صفوف مسجّلة بعد.</div>'
        : state.classes
            .map((cls) => {
              const allSt = calcGroupPassStats(cls, 'all', 'overall');
              return `
                <div class="item-card">
                  <div class="item-top">
                    <div>
                      <h3 class="item-title">${escapeHTML(cls.name)} — ${escapeHTML(cls.subject || state.settings.subject)}</h3>
                      <div class="item-meta">الطلاب: ${allSt.total} • الممتحنون: ${allSt.graded} • المتوسط: <strong>${formatScore(allSt.avgScore)}</strong></div>
                    </div>
                    <div style="display:flex; gap:4px; flex-wrap:wrap;">
                      <span class="badge badge-pass">نجاح ${allSt.passRate}%</span>
                      ${allSt.exempt > 0 ? `<span class="badge badge-exempt">🏆 إعفاء ${allSt.exempt}</span>` : ''}
                    </div>
                  </div>
                  <div class="ratio-bar" style="margin-bottom:6px;">
                    <div class="ratio-bar-pass" style="width:${allSt.graded > 0 ? allSt.passRate : 0}%;"></div>
                    <div class="ratio-bar-fail" style="width:${allSt.graded > 0 ? allSt.failRate : 0}%;"></div>
                  </div>
                  <table class="sheet-table" style="margin-bottom:0; font-size:0.72rem;">
                    <thead>
                      <tr>
                        <th>الشعبة</th>
                        <th>العدد</th>
                        <th>ناجح</th>
                        <th>إعفاء 🏆</th>
                        <th>راسب</th>
                        <th>النجاح</th>
                        <th>الرسوب</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${cls.sections
                        .map((sec) => {
                          const sSt = calcGroupPassStats(cls, sec.id, 'overall');
                          return `
                            <tr>
                              <td class="name-col">${escapeHTML(sec.name)}</td>
                              <td>${sSt.total}</td>
                              <td style="color:var(--emerald-text); font-weight:800;">${sSt.pass}</td>
                              <td style="color:var(--gold); font-weight:800;">${sSt.exempt}</td>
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
                        <td style="color:var(--gold);">${allSt.exempt}</td>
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
                .map((r, i) => {
                  const sm = getStatusBadgeMeta(r.calc);
                  return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; ${i > 0 ? 'border-top:1px solid var(--border);' : ''}">
                      <div>
                        <strong>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${escapeHTML(r.student.name)}</strong>
                        <span class="item-meta"> (${escapeHTML(r.sectionName)})</span>
                      </div>
                      <span class="badge ${sm.badgeCls}">${r.calc.isExempt ? '🏆 إعفاء • ' : ''}${formatScore(r.calc.finalScore)} / ${r.calc.finalMax} (${r.calc.percent}%)</span>
                    </div>
                  `;
                })
                .join('')
        }
      </div>

      ${
        exemptRows.length > 0
          ? `
        <div class="section-header">
          <h2 class="section-title" style="color:var(--gold);">🏆 طلاب الإعفاء (${targetCls.exemptionPercent ?? 90} فما فوق) — (${exemptRows.length})</h2>
          <button type="button" class="btn btn-xs btn-gold" onclick="printExemptStudentsSheet('${targetCls.id}')">🖨 طباعة قائمة الإعفاء</button>
        </div>
        ${exemptRows
          .map(
            (r) => `
          <div class="item-card" style="border-right:3px solid var(--gold); display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div style="font-weight:800; font-size:0.86rem;">🏆 ${escapeHTML(r.student.name)} <small style="color:var(--text-muted);">(${escapeHTML(r.sectionName)})</small></div>
              <div class="item-meta">السعي / المجموع: <strong style="color:var(--gold);">${formatScore(r.calc.saiScore ?? r.calc.finalScore)} / 100</strong> • طالب إعفاء</div>
            </div>
            <button type="button" class="btn btn-xs btn-whatsapp" onclick="sendStudentReportWhatsApp('${r.student.id}')">تهنئة واتساب</button>
          </div>
        `
          )
          .join('')}
      `
          : ''
      }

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
  const calc = calcStudentTotals(s, cls, 'overall');
  const sm = getStatusBadgeMeta(calc);
  const dSt = getStudentDailyStats(s.id);
  const cols = cls?.columns || [];
  const multiTerm = classHasMultiTerms(cls);

  const stageSummaryHtml = multiTerm
    ? `
      <div class="sheet-summary-grid" style="grid-template-columns:repeat(4, 1fr); margin-bottom:10px;">
        <div class="sheet-summary-box"><div class="item-meta">الفصل الأول</div><strong>${calc.term1Pct !== null ? calc.term1Pct : '-'}</strong></div>
        <div class="sheet-summary-box"><div class="item-meta">نصف السنة</div><strong>${calc.midyearPct !== null ? calc.midyearPct : '-'}</strong></div>
        <div class="sheet-summary-box"><div class="item-meta">الفصل الثاني</div><strong>${calc.term2Pct !== null ? calc.term2Pct : '-'}</strong></div>
        <div class="sheet-summary-box" style="${calc.isExempt ? 'background:#fef3c7; border-color:#f59e0b;' : ''}"><div class="item-meta">السعي السنوي</div><strong style="color:${calc.isExempt ? 'var(--gold)' : 'var(--primary)'};">${calc.saiScore !== null ? calc.saiScore : '-'}</strong></div>
      </div>
    `
    : '';

  openModal(
    `بطاقة الطالب — ${s.name}`,
    `
    <div class="official-sheet" style="margin-bottom:12px;">
      <div class="sheet-header">
        <div>
          <div style="font-weight:800; color:var(--primary); font-size:0.95rem;">${escapeHTML(state.settings.teacherName)}</div>
          <div class="item-meta">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(cls?.name || '')} - ${escapeHTML(sec?.name || '')}</div>
        </div>
        <span class="badge ${sm.badgeCls}">${calc.isExempt ? '🏆 طالب إعفاء' : escapeHTML(calc.gradeLabel)}</span>
      </div>

      ${stageSummaryHtml}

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
            <td class="name-col">${multiTerm ? 'الدرجة النهائية' : (cls?.calcMode === 'average' ? 'المعدل النهائي' : 'المجموع النهائي')}</td>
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
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
      <button type="button" class="btn btn-secondary" onclick="openQuickRenameModal('${s.id}')">✎ تعديل اسم الطالب</button>
      <button type="button" class="btn btn-secondary" onclick="openBehaviorLogModal('${s.id}')">± سجل السلوك</button>
    </div>
  `
  );
}

function sendStudentReportWhatsApp(studentId) {
  const s = state.students.find((x) => x.id === studentId);
  if (!s) return;
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const calc = calcStudentTotals(s, cls, 'overall');
  const dSt = getStudentDailyStats(s.id);
  const scoreLines = (cls?.columns || [])
    .map((col) => `- ${col.name}: ${formatScore(s.scores?.[col.id])} / ${col.maxScore}`)
    .join('\n');
  const exemptLine = calc.isExempt ? '\n🏆 تهانينا! الطالب مشمول بالإعفاء (90 فما فوق)!' : '';
  const saiLine = classHasMultiTerms(cls) && calc.saiScore !== null ? `\n- السعي السنوي: ${calc.saiScore} / 100` : '';
  const msg = `تقرير درجات وسلوك الطالب — ${state.settings.teacherName}\nالمدرسة: ${state.settings.schoolName}\nالطالب: ${s.name}\nالصف: ${cls?.name || ''} - ${sec?.name || ''} (${cls?.subject || state.settings.subject})\n\n📊 الدرجات:\n${scoreLines}${saiLine}\n- الدرجة النهائية: ${formatScore(calc.finalScore)} / ${calc.finalMax}${calc.percent !== null ? ` (${calc.percent}% - ${calc.gradeLabel})` : ''}${exemptLine}\n\n📅 الحضور والسلوك:\n- أيام الحضور: ${dSt.presentDays} | الغياب: ${dSt.absentDays}\n- السلوك العام: ${s.behaviorRating || 'ممتاز'}\n\nمع تمنياتنا بالنجاح والتفوق!`;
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

function printGradebookSheet(stageOverride = null) {
  const cls = getSelectedClass();
  if (!cls) {
    showToast('لا يوجد صف للطباعة', 'error');
    return;
  }
  const activeTab = stageOverride || gradesStageTab || 'all';
  const multiTerm = classHasMultiTerms(cls);
  const stageFilter = !multiTerm || activeTab === 'final' || activeTab === 'all' ? 'overall' : activeTab;
  const cols = activeTab === 'all' ? (cls.columns || []) : getColsForStage(cls, activeTab);
  const monthlyAvgMeta = getStageMonthlyAvgMeta(cls, activeTab);
  const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
  const secLabel = gradesSectionFilter === 'all' ? 'جميع الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');
  const stageLabel = STAGE_LABELS[activeTab] || 'السجل الكامل';

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.82rem; font-weight:700; color:#475569;">${escapeHTML(state.settings.schoolName)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">سجل درجات ${escapeHTML(cls.name)} — ${escapeHTML(secLabel)} (${escapeHTML(stageLabel)})</div>
          <div style="font-size:0.78rem; color:#334155;">المادة: <strong>${escapeHTML(cls.subject || state.settings.subject)}</strong> • المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong> • السنة الدراسية: ${escapeHTML(state.settings.academicYear)}</div>
        </div>
        <div style="text-align:left; font-size:0.76rem; color:#475569;">
          <div>التاريخ: ${todayISO()}</div>
          <div>النجاح: ${cls.passPercent ?? 50}% • الإعفاء: ${cls.exemptionPercent ?? 90}%</div>
        </div>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:32px;">ت</th>
            <th>اسم الطالب</th>
            ${gradesSectionFilter === 'all' ? '<th>الشعبة</th>' : ''}
            ${multiTerm && activeTab === 'final' ? '<th>ف1</th><th>نصف السنة</th><th>ف2</th><th>السعي السنوي</th>' : ''}
            ${cols.map((c) => `<th>${escapeHTML(c.name)}<br/><small>(${c.maxScore})</small></th>`).join('')}
            ${monthlyAvgMeta.active ? `<th>معدل الشهرين<br/><small>(÷2 من ${monthlyAvgMeta.monthsMax})</small></th>` : ''}
            ${multiTerm && activeTab === 'all' ? '<th>السعي</th>' : ''}
            <th>${stageFilter === 'overall' && multiTerm ? 'الدرجة النهائية' : (cls.calcMode === 'average' ? 'المعدل' : 'المجموع')}</th>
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
              const resTxt = c.isExempt ? 'إعفاء' : c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '-';
              const resClr = c.isExempt ? '#b45309' : c.status === 'pass' ? '#14532d' : c.status === 'fail' ? '#b91c1c' : '#64748b';
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td class="name-col">${escapeHTML(s.name)}</td>
                  ${gradesSectionFilter === 'all' ? `<td>${escapeHTML(row.sectionName)}</td>` : ''}
                  ${multiTerm && activeTab === 'final' ? `<td>${c.term1Pct ?? '-'}</td><td>${c.midyearPct ?? '-'}</td><td>${c.term2Pct ?? '-'}</td><td><strong>${c.saiScore ?? '-'}</strong></td>` : ''}
                  ${cols.map((col) => `<td>${formatScore(s.scores?.[col.id])}</td>`).join('')}
                  ${monthlyAvgMeta.active ? `<td><strong>${c.monthsAvg !== null ? formatScore(c.monthsAvg) : '-'}</strong></td>` : ''}
                  ${multiTerm && activeTab === 'all' ? `<td><strong>${c.saiScore ?? '-'}</strong></td>` : ''}
                  <td><strong>${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</strong></td>
                  <td style="font-weight:800; color:${resClr};">${resTxt}</td>
                  <td>${dSt.absentDays}</td>
                  <td>${escapeHTML(s.behaviorRating || 'ممتاز')}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>

      <div class="sheet-summary-grid" style="grid-template-columns:repeat(5, 1fr);">
        <div class="sheet-summary-box"><div>عدد الطلاب</div><strong>${stats.total}</strong></div>
        <div class="sheet-summary-box"><div>الناجحون</div><strong style="color:#14532d;">${stats.pass} (${stats.passRate}%)</strong></div>
        <div class="sheet-summary-box"><div>طلاب الإعفاء</div><strong style="color:#b45309;">${stats.exempt}</strong></div>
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
        <thead><tr><th>الصف الدراسي</th><th>الشعبة</th><th>العدد</th><th>ناجح</th><th>إعفاء 🏆</th><th>راسب</th><th>نسبة النجاح</th><th>نسبة الرسوب</th><th>المتوسط</th></tr></thead>
        <tbody>
          ${state.classes
            .map((cls) =>
              cls.sections
                .map((sec) => {
                  const st = calcGroupPassStats(cls, sec.id, 'overall');
                  return `<tr><td class="name-col">${escapeHTML(cls.name)}</td><td>${escapeHTML(sec.name)}</td><td>${st.total}</td><td>${st.pass}</td><td style="color:#b45309; font-weight:800;">${st.exempt}</td><td>${st.fail}</td><td><strong>${st.passRate}%</strong></td><td>${st.failRate}%</td><td>${formatScore(st.avgScore)}</td></tr>`;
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

function printExemptStudentsSheet(classId) {
  const cls = state.classes.find((c) => c.id === classId) || getSelectedClass();
  if (!cls) return;
  const stats = calcGroupPassStats(cls, 'all', 'overall');
  const exemptRows = stats.exemptRows || [];
  const threshold = cls.exemptionPercent ?? 90;

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.82rem; color:#475569;">${escapeHTML(state.settings.schoolName)} • ${escapeHTML(state.settings.academicYear)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#b45309;">قائمة طلاب الإعفاء (${threshold} فما فوق) — ${escapeHTML(cls.name)}</div>
          <div style="font-size:0.8rem;">المادة: <strong>${escapeHTML(cls.subject || state.settings.subject)}</strong> • المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong></div>
        </div>
        <div style="font-size:0.78rem; text-align:left;">التاريخ: ${todayISO()}<br/>العدد: <strong>${exemptRows.length}</strong></div>
      </div>
      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:36px;">ت</th>
            <th>اسم الطالب</th>
            <th>الشعبة</th>
            <th>الفصل الأول</th>
            <th>نصف السنة</th>
            <th>الفصل الثاني</th>
            <th>السعي / المجموع</th>
            <th>النتيجة</th>
          </tr>
        </thead>
        <tbody>
          ${
            exemptRows.length === 0
              ? '<tr><td colspan="8">لا يوجد طلاب إعفاء في هذا الصف حالياً</td></tr>'
              : exemptRows
                  .map(
                    (r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td class="name-col">${escapeHTML(r.student.name)}</td>
                <td>${escapeHTML(r.sectionName)}</td>
                <td>${r.calc.term1Pct ?? '-'}</td>
                <td>${r.calc.midyearPct ?? '-'}</td>
                <td>${r.calc.term2Pct ?? '-'}</td>
                <td><strong>${formatScore(r.calc.saiScore ?? r.calc.finalScore)} / 100</strong></td>
                <td style="color:#b45309; font-weight:800;">إعفاء</td>
              </tr>
            `
                  )
                  .join('')
          }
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

function resolveStageForExport(cls, stageOverride = null) {
  const activeTab = stageOverride || gradesStageTab || 'all';
  const multiTerm = classHasMultiTerms(cls);
  const stageFilter = !multiTerm || activeTab === 'final' || activeTab === 'all' ? 'overall' : activeTab;
  const stageLabel = STAGE_LABELS[activeTab] || 'المجموع الكلي';
  return { activeTab, multiTerm, stageFilter, stageLabel };
}

function buildTotalsOnlyCsvString(cls, sectionFilter = gradesSectionFilter, stageOverride = null) {
  const { stageFilter } = resolveStageForExport(cls, stageOverride);
  const stats = calcGroupPassStats(cls, sectionFilter, stageFilter);
  const includeSec = sectionFilter === 'all';
  const headers = includeSec
    ? ['ت', 'اسم الطالب', 'الشعبة', 'المجموع الكلي', 'النسبة %', 'النتيجة']
    : ['ت', 'اسم الطالب', 'المجموع الكلي', 'النسبة %', 'النتيجة'];

  const rows = stats.rows.map((r, i) => {
    const resTxt = r.calc.isExempt ? 'إعفاء' : r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '';
    const base = [i + 1, r.student.name];
    if (includeSec) base.push(r.sectionName);
    base.push(r.calc.finalScore ?? '', r.calc.percent ?? '', resTxt);
    return base;
  });

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  return { csv, stats };
}

function exportGradebookTotalsOnlyCSV(stageOverride = null) {
  const cls = getSelectedClass();
  if (!cls) return;
  const { stageLabel } = resolveStageForExport(cls, stageOverride);
  const { csv, stats } = buildTotalsOnlyCsvString(cls, gradesSectionFilter, stageOverride);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `totals-only-${cls.name}-${stageLabel}-${todayISO()}.csv`;
  a.click();
  showToast(`تم تصدير المجموع الكلي فقط (${stats.total} طالب) بصيغة Excel ✓`, 'success');
}

function printGradebookTotalsOnlySheet(stageOverride = null) {
  const cls = getSelectedClass();
  if (!cls) return;
  const { stageFilter, stageLabel } = resolveStageForExport(cls, stageOverride);
  const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
  const secLabel = gradesSectionFilter === 'all' ? 'جميع الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');

  const html = `
    <div class="official-sheet">
      <div class="sheet-header">
        <div>
          <div style="font-size:0.82rem; font-weight:700; color:#475569;">${escapeHTML(state.settings.schoolName)}</div>
          <div style="font-size:1.15rem; font-weight:800; color:#1e3a5f;">كشف المجموع الكلي فقط — ${escapeHTML(cls.name)} (${escapeHTML(secLabel)})</div>
          <div style="font-size:0.78rem; color:#334155;">المرحلة: <strong>${escapeHTML(stageLabel)}</strong> • المادة: <strong>${escapeHTML(cls.subject || state.settings.subject)}</strong> • المدرس: <strong>${escapeHTML(state.settings.teacherName)}</strong></div>
        </div>
        <div style="text-align:left; font-size:0.76rem; color:#475569;">
          <div>التاريخ: ${todayISO()}</div>
          <div>السنة الدراسية: ${escapeHTML(state.settings.academicYear)}</div>
        </div>
      </div>

      <table class="sheet-table">
        <thead>
          <tr>
            <th style="width:36px;">ت</th>
            <th>اسم الطالب</th>
            ${gradesSectionFilter === 'all' ? '<th>الشعبة</th>' : ''}
            <th>المجموع الكلي</th>
            <th>النتيجة</th>
          </tr>
        </thead>
        <tbody>
          ${stats.rows
            .map((row, idx) => {
              const s = row.student;
              const c = row.calc;
              const resTxt = c.isExempt ? 'إعفاء' : c.status === 'pass' ? 'ناجح' : c.status === 'fail' ? 'راسب' : '-';
              const resClr = c.isExempt ? '#b45309' : c.status === 'pass' ? '#14532d' : c.status === 'fail' ? '#b91c1c' : '#64748b';
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td class="name-col">${escapeHTML(s.name)}</td>
                  ${gradesSectionFilter === 'all' ? `<td>${escapeHTML(row.sectionName)}</td>` : ''}
                  <td><strong>${c.finalScore !== null ? `${formatScore(c.finalScore)} / ${c.finalMax}` : '-'}</strong></td>
                  <td style="font-weight:800; color:${resClr};">${resTxt}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>

      <div class="sheet-summary-grid" style="grid-template-columns:repeat(5, 1fr);">
        <div class="sheet-summary-box"><div>العدد</div><strong>${stats.total}</strong></div>
        <div class="sheet-summary-box"><div>ناجح</div><strong style="color:#14532d;">${stats.pass} (${stats.passRate}%)</strong></div>
        <div class="sheet-summary-box"><div>إعفاء 🏆</div><strong style="color:#b45309;">${stats.exempt}</strong></div>
        <div class="sheet-summary-box"><div>راسب</div><strong style="color:#b91c1c;">${stats.fail} (${stats.failRate}%)</strong></div>
        <div class="sheet-summary-box"><div>المتوسط</div><strong>${formatScore(stats.avgScore)}</strong></div>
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

function copyTotalsOnlyText(stageOverride = null) {
  const cls = getSelectedClass();
  if (!cls) return;
  const { stageFilter, stageLabel } = resolveStageForExport(cls, stageOverride);
  const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
  const secLabel = gradesSectionFilter === 'all' ? 'جميع الشعب' : (cls.sections.find((s) => s.id === gradesSectionFilter)?.name || '');
  const lines = [
    `📊 كشف المجموع الكلي فقط — ${cls.name} (${secLabel})`,
    `المرحلة: ${stageLabel} • ${state.settings.teacherName}`,
    '--------------------------------'
  ];
  stats.rows.forEach((r, i) => {
    const resTxt = r.calc.isExempt ? 'إعفاء 🏆' : r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '—';
    const scTxt = r.calc.finalScore !== null ? `${formatScore(r.calc.finalScore)} / ${r.calc.finalMax}` : '-';
    lines.push(`${i + 1}. ${r.student.name} — ${scTxt} (${resTxt})`);
  });
  lines.push('--------------------------------');
  lines.push(`الناجحون: ${stats.pass} (${stats.passRate}%) | الإعفاء: ${stats.exempt} | الراسبون: ${stats.fail} (${stats.failRate}%)`);
  const fullText = lines.join('\n');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(fullText).then(
      () => showToast('تم نسخ قائمة المجموع الكلي فقط — يمكنك لصقها في واتساب أو تليكرام ✓', 'success'),
      () => showToast('تم تجهيز النص بنجاح ✓', 'success')
    );
  } else {
    showToast('تم تجهيز قائمة المجموع الكلي ✓', 'success');
  }
  return fullText;
}

function openExportGradesModal() {
  const cls = getSelectedClass();
  if (!cls) return;
  const curStage = gradesStageTab || 'all';
  openModal(
    `📤 تصدير وطباعة الدرجات — ${cls.name}`,
    `
    <div class="form-group">
      <label class="form-label">المرحلة / الفصل المطلوب تصديره:</label>
      <select id="export-stage-select" class="select">
        <option value="term1" ${curStage === 'term1' ? 'selected' : ''}>الفصل الأول</option>
        <option value="midyear" ${curStage === 'midyear' ? 'selected' : ''}>نصف السنة</option>
        <option value="term2" ${curStage === 'term2' ? 'selected' : ''}>الفصل الثاني</option>
        <option value="final" ${curStage === 'final' ? 'selected' : ''}>آخر السنة (السعي السنوي + النهائي)</option>
        <option value="all" ${curStage === 'all' ? 'selected' : ''}>السجل الكامل (كل الفصول)</option>
      </select>
    </div>

    <div class="ocr-quick-col-box" style="margin-bottom:10px;">
      <strong style="display:block; font-size:0.82rem; color:var(--emerald-text); margin-bottom:8px;">📊 تصدير المجموع الكلي فقط (الاسم + المجموع + النتيجة/الإعفاء)</strong>
      <div style="display:flex; flex-direction:column; gap:7px;">
        <button type="button" class="btn btn-emerald btn-block" onclick="exportGradebookTotalsOnlyCSV(document.getElementById('export-stage-select').value)">
          📥 تصدير المجموع الكلي فقط (ملف Excel / CSV)
        </button>
        <button type="button" class="btn btn-primary btn-block" onclick="printGradebookTotalsOnlySheet(document.getElementById('export-stage-select').value)">
          🖨 طباعة كشف المجموع الكلي فقط (ورقة A4)
        </button>
        <button type="button" class="btn btn-secondary btn-block" onclick="copyTotalsOnlyText(document.getElementById('export-stage-select').value)">
          📋 نسخ قائمة المجموع الكلي فقط كنص (لواتساب / تليكرام)
        </button>
      </div>
    </div>

    <div class="ocr-quick-col-box">
      <strong style="display:block; font-size:0.82rem; color:var(--primary); margin-bottom:8px;">📑 تصدير السجل التفصيلي الكامل (جميع الخانات)</strong>
      <div style="display:flex; flex-direction:column; gap:7px;">
        <button type="button" class="btn btn-secondary btn-block" onclick="exportGradebookCSV(document.getElementById('export-stage-select').value)">
          📥 تصدير السجل الكامل بالتفاصيل (Excel / CSV)
        </button>
        <button type="button" class="btn btn-secondary btn-block" onclick="closeModal(); printGradebookSheet(document.getElementById('export-stage-select')?.value || gradesStageTab)">
          🖨 طباعة السجل الكامل بالتفاصيل (A4)
        </button>
      </div>
    </div>
  `
  );
}

function exportGradebookCSV(stageOverride = null) {
  const cls = getSelectedClass();
  if (!cls) return;
  const { activeTab, multiTerm, stageFilter, stageLabel } = resolveStageForExport(cls, stageOverride);
  const cols = activeTab === 'all' ? (cls.columns || []) : getColsForStage(cls, activeTab);
  const monthlyAvgMeta = getStageMonthlyAvgMeta(cls, activeTab);
  const stats = calcGroupPassStats(cls, gradesSectionFilter, stageFilter);
  const headers = [
    'ت',
    'اسم الطالب',
    'الشعبة',
    ...cols.map((c) => `${c.name} (${c.maxScore})`),
    ...(monthlyAvgMeta.active ? [`معدل الشهرين ÷2 (${monthlyAvgMeta.monthsMax})`] : []),
    ...(multiTerm && (activeTab === 'all' || activeTab === 'final') ? ['السعي السنوي'] : []),
    stageFilter === 'overall' && multiTerm ? 'الدرجة النهائية' : (cls.calcMode === 'average' ? 'المعدل' : 'المجموع'),
    'النسبة %',
    'النتيجة',
    'إجمالي الغياب',
    'السلوك'
  ];
  const rows = stats.rows.map((r, i) => {
    const dSt = getStudentDailyStats(r.student.id);
    const resTxt = r.calc.isExempt ? 'إعفاء' : r.calc.status === 'pass' ? 'ناجح' : r.calc.status === 'fail' ? 'راسب' : '';
    return [
      i + 1,
      r.student.name,
      r.sectionName,
      ...cols.map((c) => r.student.scores?.[c.id] ?? ''),
      ...(monthlyAvgMeta.active ? [r.calc.monthsAvg ?? ''] : []),
      ...(multiTerm && (activeTab === 'all' || activeTab === 'final') ? [r.calc.saiScore ?? ''] : []),
      r.calc.finalScore ?? '',
      r.calc.percent ?? '',
      resTxt,
      dSt.absentDays,
      r.student.behaviorRating || 'ممتاز'
    ];
  });
  rows.push([
    '',
    'ملخص الصف',
    '',
    ...cols.map(() => ''),
    ...(monthlyAvgMeta.active ? [''] : []),
    ...(multiTerm && (activeTab === 'all' || activeTab === 'final') ? [''] : []),
    `نجاح: ${stats.pass} (${stats.passRate}%)`,
    `إعفاء: ${stats.exempt}`,
    `رسوب: ${stats.fail} (${stats.failRate}%)`,
    `المتوسط: ${stats.avgScore}`,
    ''
  ]);

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `grades-full-${cls.name}-${stageLabel}-${todayISO()}.csv`;
  a.click();
  showToast('تم تصدير سجل الدرجات التفصيلي بصيغة Excel (CSV) ✓', 'success');
}

/* ==========================================================================
   7. الإعدادات والنسخ الاحتياطي (Settings Modal)
   ========================================================================== */
function openSettingsModal() {
  const s = state.settings;
  openModal(
    'إعدادات التطبيق والنسخ الاحتياطي',
    `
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
        <label class="form-label">مفتاح Gemini AI لقراءة السجلات وخط اليد بدقة 99% (اختياري ومجاني من Google AI Studio)</label>
        <input type="password" name="geminiApiKey" class="input" style="direction:ltr;" placeholder="AIza... (اختياري — القراءة المجانية ولصق عدسة Google يعملان بدونه)" value="${escapeHTML(s.geminiApiKey || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">حفظ الإعدادات</button>
    </form>

    <hr style="border:none; border-top:1px solid var(--border); margin:14px 0;" />
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${
        isAppInstalledStandalone()
          ? ''
          : '<button type="button" class="btn btn-emerald btn-block" onclick="triggerAppInstall()">📲 تثبيت التطبيق على واجهة الموبايل</button>'
      }
      <button type="button" class="btn btn-secondary btn-block" onclick="exportBackupJson()">تصدير نسخة احتياطية كاملة (JSON)</button>
      <label class="btn btn-secondary btn-block" style="cursor:pointer;">
        استيراد نسخة احتياطية
        <input type="file" accept=".json" hidden onchange="importBackupJson(event)" />
      </label>
      <button type="button" class="btn btn-gold btn-block" onclick="forceRefreshApp()">🔄 تحديث التطبيق (جلب آخر نسخة v7)</button>
      <button type="button" class="btn btn-danger btn-block" onclick="clearAllClassroomData()">تصفير جميع البيانات (البدء من الصفر)</button>
    </div>
    <div style="text-align:center; font-size:0.72rem; color:var(--text-muted); margin-top:10px; font-weight:700;">
      النسخة الحالية: <strong>v7</strong> • تثبيت تطبيق حقيقي على الواجهة + الإدخال اليدوي + قراءة الصور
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
        dailyRecords: parsed.dailyRecords || {},
        resultLocks: parsed.resultLocks && typeof parsed.resultLocks === 'object' ? parsed.resultLocks : {},
        lessonPlans: Array.isArray(parsed.lessonPlans) ? parsed.lessonPlans : [],
        timetable: parsed.timetable && typeof parsed.timetable === 'object' ? parsed.timetable : {},
        staff: Array.isArray(parsed.staff) ? parsed.staff : [],
        archives: Array.isArray(parsed.archives) ? parsed.archives : [],
        exams: Array.isArray(parsed.exams) ? parsed.exams : []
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
    dailyRecords: {},
    resultLocks: {},
    lessonPlans: [],
    timetable: {},
    staff: state.staff || [],
    archives: state.archives || [],
    exams: state.exams || []
  };
  saveState();
  ensureValidSelection();
  closeModal();
  showToast('تم تصفير البيانات — يمكنك الآن إضافة صفوفك وشعبك', 'success');
  renderCurrentView();
}

function forceRefreshApp() {
  const clearCaches =
    'caches' in window
      ? caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {})
      : Promise.resolve();
  const clearSw =
    'serviceWorker' in navigator
      ? navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {})
      : Promise.resolve();

  Promise.all([clearCaches, clearSw]).finally(() => {
    const base = window.location.origin + window.location.pathname;
    window.location.replace(`${base}?refresh=${Date.now()}`);
  });
}

/* ==========================================================================
   تثبيت التطبيق على واجهة الموبايل (PWA Home Screen Install)
   ========================================================================== */
const LIVE_APP_PUBLIC_URL = 'https://amralskyny779-collab.github.io/amer-classroom-pwa/';
let deferredInstallPrompt = null;
let installBannerDismissed = false;

function isAppInstalledStandalone() {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

function copyAppInstallUrl() {
  const url = window.location.protocol === 'https:' ? window.location.origin + window.location.pathname : LIVE_APP_PUBLIC_URL;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard
      .writeText(url)
      .then(() => showToast('تم نسخ الرابط — الصقه الآن في متصفح Google Chrome وثبّت التطبيق ✓', 'success'))
      .catch(() => prompt('انسخ الرابط التالي وافتحه في Google Chrome:', url));
  } else {
    prompt('انسخ الرابط التالي وافتحه في Google Chrome:', url);
  }
}

function renderInstallPwaBannerHtml() {
  if (isAppInstalledStandalone() || installBannerDismissed) return '';
  const avatar = String(state.settings?.avatarDataUrl || '').trim();
  const icoSrc = avatar || './icon-192.png';
  const btnText = deferredInstallPrompt ? '📲 تثبيت الآن' : '📲 تثبيت بالواجهة';
  return `
    <div class="install-pwa-banner" id="install-pwa-banner">
      <div class="install-pwa-banner-info">
        <img src="${icoSrc}" alt="أيقونة التطبيق" class="install-pwa-banner-ico" />
        <div style="min-width:0;">
          <div style="font-weight:800; font-size:0.82rem; color:var(--primary);">ثبّت البرنامج على واجهة الموبايل</div>
          <div class="item-meta">يفتح كأيقونة تطبيق مستقلة ويعمل حتى بدون إنترنت</div>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
        <button type="button" id="btn-install-pwa" class="btn btn-xs btn-emerald" onclick="triggerAppInstall()">${btnText}</button>
        <button type="button" class="btn btn-xs btn-secondary" onclick="dismissInstallBanner()" aria-label="إخفاء">×</button>
      </div>
    </div>
  `;
}

function refreshInstallBannerDom() {
  const slot = document.getElementById('home-install-banner-slot');
  if (slot) slot.innerHTML = renderInstallPwaBannerHtml();
}

function dismissInstallBanner() {
  installBannerDismissed = true;
  refreshInstallBannerDom();
}

async function triggerAppInstall() {
  if (deferredInstallPrompt) {
    try {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        deferredInstallPrompt = null;
        refreshInstallBannerDom();
        showToast('جاري تثبيت التطبيق على واجهة الموبايل... ✓', 'success');
        return;
      }
    } catch {
      // Fall through to manual guide modal
    }
  }
  openInstallGuideModal();
}

function openInstallGuideModal() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua);
  const isFileProto = window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
  const isInAppBrowser = /wv\)|FBAN|FBAV|Instagram|Line|Telegram|WhatsApp/i.test(ua);

  const envWarn = isFileProto
    ? `<div class="warn-banner" style="margin-bottom:10px; font-size:0.78rem;">⚠️ أنت فاتح ملف HTML محلي من ذاكرة الهاتف — الملفات المحلية لا يمكن تثبيتها كتطبيق. انسخ الرابط المباشر أدناه وافتحه في <strong>Google Chrome</strong> حتى يثبت كتطبيق على الواجهة!</div>`
    : isInAppBrowser
      ? `<div class="warn-banner" style="margin-bottom:10px; font-size:0.78rem;">⚠️ أنت فاتح البرنامج داخل متصفح تطبيق آخر (وليس Chrome) — اضغط <strong>⋮ ← فتح في Chrome</strong> أو انسخ الرابط أدناه وافتحه في <strong>Google Chrome</strong>.</div>`
      : '';

  openModal(
    '📲 تثبيت البرنامج على واجهة الموبايل',
    `
    ${envWarn}
    <div class="info-banner" style="margin-bottom:10px; font-size:0.78rem;">
      💡 بعد التثبيت ستظهر أيقونة <strong>«أ. عامر عبدالله»</strong> على شاشة موبايلك الرئيسية مثل أي تطبيق عادي، ويشتغل بدون شريط المتصفح وحتى بدون إنترنت!
    </div>

    ${
      isIOS
        ? `
      <strong style="display:block; font-size:0.84rem; color:var(--primary); margin-bottom:7px;">🍏 خطوات التثبيت على الآيفون (Safari):</strong>
      <div class="install-guide-step"><span class="install-guide-num">1</span><div>افتح رابط البرنامج في متصفح <strong>Safari</strong> (سفاري).</div></div>
      <div class="install-guide-step"><span class="install-guide-num">2</span><div>اضغط زر <strong>المشاركة ⬆</strong> في أسفل الشاشة.</div></div>
      <div class="install-guide-step"><span class="install-guide-num">3</span><div>اختر <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen)</strong> ثم اضغط <strong>إضافة</strong>.</div></div>
    `
        : `
      <strong style="display:block; font-size:0.84rem; color:var(--primary); margin-bottom:7px;">🤖 خطوات التثبيت على الأندرويد (Google Chrome):</strong>
      <div class="install-guide-step"><span class="install-guide-num">1</span><div>افتح الرابط في متصفح <strong>Google Chrome</strong> (تأكد أنه Chrome وليس متصفح واتساب/تيليجرام أو ملف محلي).</div></div>
      <div class="install-guide-step"><span class="install-guide-num">2</span><div>اضغط على <strong>الثلاث نقاط (⋮)</strong> أعلى المتصفح.</div></div>
      <div class="install-guide-step"><span class="install-guide-num">3</span><div>اختر <strong>«تثبيت التطبيق» (Install app)</strong> أو <strong>«إضافة إلى الشاشة الرئيسية ← تثبيت»</strong>.</div></div>
    `
    }

    <div style="display:flex; flex-direction:column; gap:7px; margin-top:10px;">
      <button type="button" class="btn btn-gold btn-block" onclick="copyAppInstallUrl()">📋 نسخ رابط التطبيق لفتحه في Chrome</button>
      <button type="button" class="btn btn-primary btn-block" onclick="closeModal()">حسناً، فهمت ✓</button>
    </div>
  `
  );
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBannerDismissed = false;
  refreshInstallBannerDom();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  refreshInstallBannerDom();
  showToast('تم تثبيت البرنامج على واجهة الموبايل بنجاح ✓', 'success');
});

/* ==========================================================================
   Bootstrap
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  // Clean ?refresh=... cache-buster param so Chrome sees canonical start_url for PWA installability
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('refresh')) {
      u.searchParams.delete('refresh');
      window.history.replaceState({}, '', u.pathname + (u.search || '') + (u.hash || ''));
    }
  } catch {}

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  const logoEl = document.getElementById('header-logo');
  if (logoEl) {
    logoEl.addEventListener('click', () => openAppIconModal());
    logoEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openAppIconModal();
      }
    });
  }
  document.getElementById('btn-global-search')?.addEventListener('click', () => openGlobalSearchModal());
  document.getElementById('btn-photo-import')?.addEventListener('click', () => {
    openPhotoImportModal(currentView === 'grades' ? 'grades' : 'names');
  });
  document.getElementById('btn-quick-print')?.addEventListener('click', () => {
    if (typeof openTerm1ShareModal === 'function') openTerm1ShareModal();
    else printGradebookSheet();
  });
  document.getElementById('btn-settings')?.addEventListener('click', () => switchView('settings'));

  document.getElementById('modal-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !swReloaded) {
        swReloaded = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }

  ensureValidSelection();
  if (typeof applyThemeFromState === 'function') applyThemeFromState();
  renderCurrentView();
  if (typeof maybeShowPinLockScreen === 'function') maybeShowPinLockScreen();
});
