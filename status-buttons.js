/* status-buttons.js
 * เปลี่ยน dropdown "จัดการสถานะ" (ยังไม่ได้ตรวจสอบ / เรียบร้อย / ต้องตามต่อ)
 * ให้เป็นปุ่ม 3 ปุ่มกดได้ทันที
 *
 * หลักการ: ไม่แตะโค้ดเดิม — ซ่อน <select> ไว้แต่ยังอยู่ใน DOM
 * กดปุ่ม = ตั้งค่า select + ยิง event 'change' เหมือนผู้ใช้เลือกเอง
 * โค้ดเดิม (บันทึกสถานะ / โชว์ช่องเหตุผลตามต่อ) จึงทำงานได้ตามปกติ
 *
 * เพิ่มเติม:
 * - ปุ่ม ✕ ลอยมุมขวาล่างของหน้ารายละเอียดเคส (กดแทนกากบาทเดิมที่ถูกแถบ URL บัง)
 * - กัน iOS ซูมหน้าเว็บเองเวลาแตะ dropdown / ช่องกรอก
 */
(function () {
  'use strict';

  var CSS = [
    '.sb-group{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:8px;margin:4px 0 8px}',
    '.sb-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;',
    'min-height:64px;padding:8px 4px;border:2px solid #d8dee8;border-radius:14px;background:#fff;',
    'color:#475569;font:inherit;font-size:14px;line-height:1.2;white-space:nowrap;text-align:center;cursor:pointer;',
    '-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .08s,background .15s,border-color .15s}',
    '.sb-btn .sb-ico{font-size:22px;line-height:1}',
    '.sb-btn:active{transform:scale(.96)}',
    '.sb-btn:focus-visible{outline:3px solid #2563eb;outline-offset:2px}',
    '.sb-btn[aria-pressed="true"]{font-weight:700}',
    '.sb-btn.sb-pending[aria-pressed="true"]{background:#eef2f7;border-color:#64748b;color:#1e293b}',
    '.sb-btn.sb-done[aria-pressed="true"]{background:#e8f7ee;border-color:#16a34a;color:#14532d}',
    '.sb-btn.sb-follow[aria-pressed="true"]{background:#fff5e0;border-color:#f59e0b;color:#7c4a03}',
    '.sb-hidden-select{position:absolute!important;width:1px!important;height:1px!important;',
    'opacity:0!important;pointer-events:none!important;overflow:hidden!important}',
    '.sb-fab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483000;',
    'width:56px;height:56px;border-radius:50%;border:none;background:#1e3a8a;color:#fff;font-size:28px;line-height:1;',
    'display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(15,23,42,.35);cursor:pointer;',
    '-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.sb-fab:active{transform:scale(.94)}',
    '.sb-fab:focus-visible{outline:3px solid #93c5fd;outline-offset:3px}',
    '.sb-spacer{height:84px}',
    '@media (prefers-reduced-motion:reduce){.sb-btn{transition:none}}'
  ].join('');

  function injectCss() {
    if (document.getElementById('sb-style')) return;
    var s = document.createElement('style');
    s.id = 'sb-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function isStatusSelect(sel) {
    var txt = '';
    for (var i = 0; i < sel.options.length; i++) txt += sel.options[i].text + '|';
    return txt.indexOf('เรียบร้อย') !== -1 && txt.indexOf('ต้องตาม') !== -1;
  }

  function toneOf(text) {
    if (text.indexOf('เรียบร้อย') !== -1) return 'sb-done';
    if (text.indexOf('ต้องตาม') !== -1) return 'sb-follow';
    return 'sb-pending';
  }

  // แยก emoji ด้านหน้าออกจากข้อความ เช่น "⏳ ยังไม่ได้ตรวจสอบ"
  function splitLabel(text) {
    var t = text.trim();
    var sp = t.indexOf(' ');
    if (sp > 0 && sp <= 4) return { ico: t.slice(0, sp), label: t.slice(sp + 1).trim() };
    return { ico: '', label: t };
  }

  function sync(sel) {
    var g = sel._sbGroup;
    if (!g) return;
    var btns = g.querySelectorAll('.sb-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].dataset.value === sel.value ? 'true' : 'false');
    }
  }

  // ให้ปุ่มอัปเดตตามด้วย ถ้าโค้ดเดิมตั้งค่า select.value เองตอนเปิดเคส
  function watchProgrammaticSet(sel) {
    var proto = HTMLSelectElement.prototype;
    ['value', 'selectedIndex'].forEach(function (prop) {
      var d = Object.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.set) return;
      Object.defineProperty(sel, prop, {
        configurable: true,
        get: function () { return d.get.call(this); },
        set: function (v) { d.set.call(this, v); sync(this); }
      });
    });
  }


  /* ---------- กันเว็บซูมเองเวลาแตะช่องกรอก (iOS Safari) ---------- */
  function fixViewport() {
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) {
      m = document.createElement('meta');
      m.name = 'viewport';
      document.head.appendChild(m);
    }
    var c = m.getAttribute('content') || 'width=device-width, initial-scale=1';
    if (c.indexOf('maximum-scale') === -1) m.setAttribute('content', c + ', maximum-scale=1');
  }

  /* ---------- ปุ่มปิด (✕) ลอยมุมขวาล่าง ---------- */
  var CLOSE_TEXT = ['×', '✕', '✖', '✗', '❌', 'X', 'x'];

  function findOverlay(el) {
    while (el && el !== document.body) {
      if (getComputedStyle(el).position === 'fixed') return el;
      el = el.parentElement;
    }
    return null;
  }

  function findScroller(el) {
    while (el && el !== document.body) {
      var oy = getComputedStyle(el).overflowY;
      if (oy === 'auto' || oy === 'scroll') return el;
      el = el.parentElement;
    }
    return null;
  }

  function findClose(overlay) {
    var all = overlay.querySelectorAll('button, a, span, div, i');
    var i, el;
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (el.classList.contains('sb-fab') || el.children.length) continue;
      if (CLOSE_TEXT.indexOf((el.textContent || '').trim()) !== -1) return el;
    }
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (el.classList.contains('sb-fab') || el.querySelector('select')) continue;
      var tag = ((el.getAttribute('aria-label') || '') + ' ' +
                 (typeof el.className === 'string' ? el.className : '')).toLowerCase();
      if (tag.indexOf('close') !== -1 || tag.indexOf('ปิด') !== -1) return el;
    }
    return null;
  }

  function addCloseFab(sel) {
    var overlay = findOverlay(sel);
    if (!overlay) return;

    var scroller = findScroller(sel);
    if (scroller && !scroller.querySelector('.sb-spacer')) {
      var sp = document.createElement('div');
      sp.className = 'sb-spacer';
      scroller.appendChild(sp);
    }

    if (overlay.querySelector('.sb-fab')) return;
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'sb-fab';
    fab.setAttribute('aria-label', 'ปิด');
    fab.textContent = '✕';
    fab.addEventListener('click', function () {
      var c = findClose(overlay);
      if (c) { c.click(); return; }
      var sc = overlay.querySelector('.sb-group');
      sc = sc ? findScroller(sc) : null;
      (sc || overlay).scrollTo({ top: 0, behavior: 'smooth' });
    });
    overlay.appendChild(fab);
  }

  function enhance(sel) {
    if (sel._sbGroup || !isStatusSelect(sel)) return;

    var group = document.createElement('div');
    group.className = 'sb-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'สถานะเคส');

    for (var i = 0; i < sel.options.length; i++) {
      var opt = sel.options[i];
      if (opt.disabled || opt.value === '') continue;
      var parts = splitLabel(opt.text);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sb-btn ' + toneOf(opt.text);
      b.dataset.value = opt.value;
      if (parts.ico) {
        var ic = document.createElement('span');
        ic.className = 'sb-ico';
        ic.textContent = parts.ico;
        b.appendChild(ic);
      }
      var lb = document.createElement('span');
      lb.textContent = parts.label;
      b.appendChild(lb);
      b.addEventListener('click', function () {
        var v = this.dataset.value;
        if (sel.value === v) return;
        sel.value = v;
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
      group.appendChild(b);
    }

    sel.classList.add('sb-hidden-select');
    sel.setAttribute('tabindex', '-1');
    sel.setAttribute('aria-hidden', 'true');
    sel.parentNode.insertBefore(group, sel);
    sel._sbGroup = group;
    sel.addEventListener('change', function () { sync(sel); });
    watchProgrammaticSet(sel);
    sync(sel);
    addCloseFab(sel);
  }

  function scan(root) {
    var list = (root || document).querySelectorAll('select');
    for (var i = 0; i < list.length; i++) enhance(list[i]);
  }

  function start() {
    fixViewport();
    injectCss();
    scan(document);
    // หน้ารายละเอียดเคสถูกสร้างใหม่ทุกครั้งที่เปิด จึงคอยดักจับ select ที่โผล่มาใหม่
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].addedNodes.length) { scan(document); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
