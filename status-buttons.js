/* status-buttons.js
 * เปลี่ยน dropdown "จัดการสถานะ" (ยังไม่ได้ตรวจสอบ / เรียบร้อย / ต้องตามต่อ)
 * ให้เป็นปุ่ม 3 ปุ่มกดได้ทันที
 *
 * หลักการ: ไม่แตะโค้ดเดิม — ซ่อน <select> ไว้แต่ยังอยู่ใน DOM
 * กดปุ่ม = ตั้งค่า select + ยิง event 'change' เหมือนผู้ใช้เลือกเอง
 * โค้ดเดิม (บันทึกสถานะ / โชว์ช่องเหตุผลตามต่อ) จึงทำงานได้ตามปกติ
 */
(function () {
  'use strict';

  var CSS = [
    '.sb-group{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:4px 0 8px}',
    '.sb-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;',
    'min-height:64px;padding:8px 4px;border:2px solid #d8dee8;border-radius:14px;background:#fff;',
    'color:#475569;font:inherit;font-size:15px;line-height:1.2;text-align:center;cursor:pointer;',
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
  }

  function scan(root) {
    var list = (root || document).querySelectorAll('select');
    for (var i = 0; i < list.length; i++) enhance(list[i]);
  }

  function start() {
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
