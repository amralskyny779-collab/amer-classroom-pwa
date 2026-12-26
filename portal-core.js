/* ==========================================================================
   portal-core.js — مشترك بين التطبيق وصفحة الطالب
   تشفير بيانات كل طالب (AES-GCM) بمفتاح خاص لا يُعرف إلا من الباركود أو (الرمز + ملح عام)
   ========================================================================== */
(function (root) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  async function sha256Bytes(str) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(str)));
  }
  function toHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  function b64enc(bytes) {
    let s = '';
    bytes.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  }
  function b64dec(str) {
    const s = atob(str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  // مفتاح الطالب (يوضع في باركود الطالب الخاص)
  async function studentKey(salt, code) {
    return toHex(await sha256Bytes(`${salt}:${code}:k`));
  }
  // اسم الملف المنشور (لا يكشف الرمز)
  async function fileNameFromKey(key) {
    return toHex(await sha256Bytes(`f:${key}`)).slice(0, 40) + '.json';
  }
  async function aesKeyFromKey(key) {
    const raw = await sha256Bytes(`e:${key}`);
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  async function encryptJson(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ck = await aesKeyFromKey(key);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ck, enc.encode(JSON.stringify(obj))));
    return JSON.stringify({ v: 1, iv: b64enc(iv), ct: b64enc(ct) });
  }
  async function decryptJson(key, text) {
    const p = typeof text === 'string' ? JSON.parse(text) : text;
    const ck = await aesKeyFromKey(key);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64dec(p.iv) }, ck, b64dec(p.ct));
    return JSON.parse(dec.decode(pt));
  }

  root.PortalCore = { studentKey, fileNameFromKey, encryptJson, decryptJson, toHex, sha256Bytes };
})(typeof window !== 'undefined' ? window : globalThis);
