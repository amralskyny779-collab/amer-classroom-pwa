/* ==========================================================================
   modules-v10.js — بوابة الطالب: باركود خاص لكل طالب + باركود عام + رمز تسلسلي
   ========================================================================== */
const PORTAL_REPO = 'amralskyny779-collab/amer-classroom-pwa';
const PORTAL_BRANCH = 'main';
const PORTAL_TOKEN_KEY = 'amer_portal_gh_token';
const PORTAL_DEFAULT_BASE = 'https://amralskyny779-collab.github.io/amer-classroom-pwa/';

function portalCfg() {
  state.settings = state.settings || {};
  if (!state.settings.portal) state.settings.portal = {};
  const p = state.settings.portal;
  if (!p.salt) {
    const b = crypto.getRandomValues(new Uint8Array(16));
    p.salt = Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
    saveState();
  }
  if (!p.baseUrl) p.baseUrl = PORTAL_DEFAULT_BASE;
  return p;
}

/** رموز تسلسلية تبدأ من 1 — تُعطى لمن لا يملك رمزاً ولا تتغير بعد ذلك */
function portalEnsureCodes() {
  let max = 0;
  state.students.forEach((s) => { if (Number.isInteger(s.code) && s.code > max) max = s.code; });
  let added = 0;
  state.students.forEach((s) => {
    if (!Number.isInteger(s.code)) { s.code = ++max; added++; }
  });
  if (added) saveState();
  return added;
}

function portalBase() {
  let b = (portalCfg().baseUrl || PORTAL_DEFAULT_BASE).trim();
  if (!b.endsWith('/')) b += '/';
  return b;
}
function portalGeneralUrl() { return `${portalBase()}student.html#s=${portalCfg().salt}`; }
async function portalStudentUrl(s) {
  const key = await PortalCore.studentKey(portalCfg().salt, s.code);
  return `${portalBase()}student.html#k=${key}`;
}

function portalQrSvg(text, cell = 4) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}

async function portalBuildSnapshot(s) {
  const cls = state.classes.find((c) => c.id === s.classId);
  const sec = cls?.sections?.find((x) => x.id === s.sectionId);
  const calc = calcStudentTotals(s, cls, 'overall');
  const d = getStudentDailyStats(s.id);
  return {
    code: s.code,
    name: s.name,
    className: cls?.name || '',
    sectionName: sec?.name || '',
    updated: new Date().toLocaleString('ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }),
    totals: {
      percent: calc.percent ?? null,
      status: calc.status,
      isExempt: !!calc.isExempt,
      gradeLabel: calc.gradeLabel || '',
      term1Pct: calc.term1Pct ?? null,
      term2Pct: calc.term2Pct ?? null
    },
    columns: (cls?.columns || []).map((c) => ({
      name: c.name,
      max: Number(c.maxScore),
      stage: getColumnStage(c),
      score: s.scores && s.scores[c.id] !== undefined && s.scores[c.id] !== '' && s.scores[c.id] !== null ? Number(s.scores[c.id]) : null
    })),
    behavior: {
      rating: s.behaviorRating || '',
      points: s.behaviorPoints || 0,
      logs: (s.behaviorLogs || []).slice(-15).reverse().map((l) => ({ date: l.date, type: l.type, points: l.points, note: l.note }))
    },
    daily: {
      presentDays: d.presentDays, absentDays: d.absentDays, excusedDays: d.excusedDays, attRate: d.attRate
    }
  };
}

/* ---------- النشر إلى GitHub (ملف مشفّر لكل طالب في مجلد pub/) ---------- */
async function portalGh(path, opts = {}) {
  const token = localStorage.getItem(PORTAL_TOKEN_KEY);
  if (!token) throw new Error('لم يتم حفظ رمز GitHub');
  const res = await fetch('https://api.github.com' + path, {
    ...opts,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...(opts.headers || {}) }
  });
  if (!res.ok) {
    let m = '';
    try { m = (await res.json()).message; } catch {}
    const hint = res.status === 401 ? ' — الرمز غير صحيح أو منتهي، سوّ رمز جديد'
      : (res.status === 403 || res.status === 404) ? ' — الرمز ينقصه صلاحية: Contents = Read and write، ويجب أن يشمل مستودع amer-classroom-pwa'
      : res.status === 422 ? ' — تعارض بالتحديث، اضغط نشر مرة ثانية' : '';
    throw new Error(`GitHub ${res.status}: ${m}${hint}`);
  }
  return res.json();
}

async function portalPublish(onProgress) {
  portalEnsureCodes();
  const salt = portalCfg().salt;
  const students = state.students.filter((s) => state.classes.some((c) => c.id === s.classId));
  const files = [];
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    const key = await PortalCore.studentKey(salt, s.code);
    const name = await PortalCore.fileNameFromKey(key);
    const content = await PortalCore.encryptJson(key, await portalBuildSnapshot(s));
    files.push({ path: `pub/${name}`, content });
  }
  onProgress && onProgress('جارٍ الاتصال بـ GitHub…');
  const ref = await portalGh(`/repos/${PORTAL_REPO}/git/ref/heads/${PORTAL_BRANCH}`);
  const headSha = ref.object.sha;
  const commit = await portalGh(`/repos/${PORTAL_REPO}/git/commits/${headSha}`);
  const tree = [];
  let done = 0;
  const queue = files.slice();
  async function worker() {
    while (queue.length) {
      const f = queue.shift();
      const blob = await portalGh(`/repos/${PORTAL_REPO}/git/blobs`, { method: 'POST', body: JSON.stringify({ content: f.content, encoding: 'utf-8' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      done++;
      onProgress && onProgress(`رفع ${done} / ${files.length}`);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  const newTree = await portalGh(`/repos/${PORTAL_REPO}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree }) });
  const newCommit = await portalGh(`/repos/${PORTAL_REPO}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({ message: `portal: update ${files.length} student pages`, tree: newTree.sha, parents: [headSha] })
  });
  await portalGh(`/repos/${PORTAL_REPO}/git/refs/heads/${PORTAL_BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: newCommit.sha }) });
  portalCfg().lastPublish = new Date().toISOString();
  saveState();
  return files.length;
}

/* ---------- الواجهة ---------- */
function renderQrViewV10() {
  const el = document.getElementById('view-qr');
  if (!el) return;
  const cfg = portalCfg();
  portalEnsureCodes();
  const hasToken = !!localStorage.getItem(PORTAL_TOKEN_KEY);
  const last = cfg.lastPublish ? new Date(cfg.lastPublish).toLocaleString('ar-IQ') : 'لم يُنشر بعد';
  const classOpts = state.classes.map((c) => `<option value="${c.id}">${escapeHTML(c.name)}</option>`).join('');
  el.innerHTML = `
    <div class="card" style="margin-bottom:12px">
      <h2 class="section-title">📱 بوابة الطالب (باركود)</h2>
      <p style="color:var(--text-muted);font-size:13px;line-height:1.8">
        <b>باركود خاص</b> لكل طالب يفتح له صفحة درجاته وسلوكه مباشرة، و<b>باركود عام</b> واحد يكتب فيه الطالب رمزه (١، ٢، ٣…) فيشوف بياناته فقط.
        الملفات مشفّرة، ولا أحد يشوف إلا بياناته.
      </p>
      <div style="display:grid;gap:8px;margin-top:10px">
        <label style="font-size:13px">رمز GitHub للنشر (يُحفظ على جهازك فقط)</label>
        <input id="portal-token" type="password" class="input" placeholder="github_pat_..." value="${hasToken ? '••••••••••••' : ''}" />
        <button class="btn btn-ghost" onclick="portalSaveToken()">💾 حفظ الرمز</button>
        <label style="font-size:13px">رابط الموقع</label>
        <input id="portal-base" class="input" dir="ltr" value="${escapeHTML(portalBase())}" onchange="portalSaveBase(this.value)" />
        <button class="btn btn-primary btn-block" id="portal-publish-btn" onclick="portalPublishClick()">🚀 نشر الدرجات الآن</button>
        <div id="portal-status" style="font-size:13px;color:var(--text-muted)">آخر نشر: ${escapeHTML(last)}</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px;text-align:center">
      <h3 style="margin:0 0 8px">الباركود العام</h3>
      <div style="max-width:220px;margin:0 auto">${portalQrSvg(portalGeneralUrl(), 4)}</div>
      <div style="font-size:12px;color:var(--text-muted);margin:6px 0">يفتح صفحة يكتب فيها الطالب رمزه فقط</div>
      <button class="btn btn-gold" onclick="portalPrintGeneral()">🖨️ طباعة الباركود العام</button>
    </div>

    <div class="card">
      <h3 style="margin:0 0 8px">باركود كل طالب</h3>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <select id="portal-class" class="input" onchange="renderQrListV10()">${classOpts}</select>
        <button class="btn btn-primary" onclick="portalPrintCards()">🖨️ طباعة البطاقات</button>
      </div>
      <div id="portal-list"></div>
    </div>`;
  renderQrListV10();
}

function renderQrListV10() {
  const sel = document.getElementById('portal-class');
  const box = document.getElementById('portal-list');
  if (!sel || !box) return;
  const list = state.students.filter((s) => s.classId === sel.value);
  box.innerHTML = list.length
    ? list.map((s) => `
      <div class="list-item" style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
        <span style="background:var(--gold-soft);color:#92400e;border-radius:99px;padding:2px 10px;font-weight:800;min-width:42px;text-align:center">${s.code}</span>
        <span style="flex:1">${escapeHTML(s.name)}</span>
        <button class="btn btn-ghost btn-sm" onclick="portalShowStudentQr('${s.id}')">QR</button>
      </div>`).join('')
    : '<div style="color:var(--text-muted)">لا يوجد طلاب في هذا الصف</div>';
}

async function portalShowStudentQr(id) {
  const s = state.students.find((x) => x.id === id);
  if (!s) return;
  const url = await portalStudentUrl(s);
  openModal(`باركود: ${escapeHTML(s.name)}`, `
    <div style="text-align:center">
      <div style="max-width:260px;margin:0 auto">${portalQrSvg(url, 4)}</div>
      <p style="margin:8px 0">الرمز: <b>${s.code}</b></p>
      <button class="btn btn-primary btn-block" onclick="navigator.clipboard.writeText('${url}').then(()=>showToast('تم نسخ الرابط','success'))">📋 نسخ الرابط (للواتساب)</button>
    </div>`);
}

function portalSaveToken() {
  const v = document.getElementById('portal-token').value.trim();
  if (!v || v.startsWith('•')) { showToast('الصق الرمز أولاً', 'error'); return; }
  localStorage.setItem(PORTAL_TOKEN_KEY, v);
  document.getElementById('portal-token').value = '••••••••••••';
  showToast('تم حفظ الرمز على هذا الجهاز ✓', 'success');
}
function portalSaveBase(v) { portalCfg().baseUrl = v.trim(); saveState(); renderQrViewV10(); }

async function portalPublishClick() {
  const btn = document.getElementById('portal-publish-btn');
  const st = document.getElementById('portal-status');
  if (!localStorage.getItem(PORTAL_TOKEN_KEY)) { showToast('احفظ رمز GitHub أولاً', 'error'); return; }
  btn.disabled = true;
  try {
    const n = await portalPublish((m) => (st.textContent = m));
    st.textContent = `✓ تم نشر ${n} طالب. تظهر التحديثات للطلاب خلال دقيقة تقريباً.`;
    showToast('تم النشر ✓', 'success');
  } catch (e) {
    st.textContent = '⚠ ' + (e.message === 'Failed to fetch' ? 'تعذّر الاتصال بالإنترنت' : e.message);
    showToast('فشل النشر', 'error');
  }
  btn.disabled = false;
}

function portalOpenPrint(title, body) {
  const w = window.open('', '_blank');
  if (!w) { showToast('اسمح بالنوافذ المنبثقة للطباعة', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title>
  <style>
    body{font-family:Tahoma,Arial,sans-serif;margin:0;padding:10mm;color:#10253f}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
    .card{border:2px solid #1e3a5f;border-radius:10px;padding:8px;text-align:center;page-break-inside:avoid;break-inside:avoid}
    .card h4{margin:0;font-size:12px;color:#8a6d1c}
    .card .nm{font-weight:800;font-size:14px;margin:4px 0;min-height:36px}
    .card svg{width:100%;max-width:150px}
    .card .cd{font-size:13px;margin-top:2px}
    .big{text-align:center;padding-top:20mm}
    .big svg{width:110mm}
    @media print{@page{size:A4;margin:8mm}}
  </style></head><body>${body}<script>setTimeout(function(){window.print()},500)<\/script></body></html>`);
  w.document.close();
}

async function portalPrintCards() {
  const sel = document.getElementById('portal-class');
  const list = state.students.filter((s) => s.classId === sel.value);
  const cls = state.classes.find((c) => c.id === sel.value);
  let html = '';
  for (const s of list) {
    const url = await portalStudentUrl(s);
    html += `<div class="card"><h4>الأستاذ عامر عبدالله</h4><div class="nm">${escapeHTML(s.name)}</div>${portalQrSvg(url, 3)}<div class="cd">الرمز: <b>${s.code}</b></div></div>`;
  }
  portalOpenPrint('بطاقات QR — ' + (cls?.name || ''), `<div class="grid">${html}</div>`);
}

function portalPrintGeneral() {
  portalOpenPrint('الباركود العام', `<div class="big"><h1>الأستاذ عامر عبدالله</h1><h2>امسح الباركود، واكتب رمزك لتشوف درجاتك وسلوكك</h2>${portalQrSvg(portalGeneralUrl(), 4)}</div>`);
}

/* ---------- ربط بالقائمة والتنقل ---------- */
(function hookMenu() {
  if (typeof getV8MenuItems === 'function') {
    const orig = getV8MenuItems;
    window.getV8MenuItems = function () {
      const items = orig();
      const idx = items.findIndex((i) => i.id === 'settings');
      const item = { id: 'qr', title: 'بوابة الطالب (QR)', sub: 'باركود الدرجات والسلوك', icon: '<span style="font-size:20px">📱</span>', badge: '' };
      if (idx >= 0) items.splice(idx, 0, item); else items.push(item);
      return items;
    };
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  try { portalEnsureCodes(); } catch {}
});
