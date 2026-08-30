// ==========================================
//  api-shim.js
// ==========================================
// ตัวนี้ทำให้ google.script.run.withSuccessHandler(...).ชื่อฟังก์ชัน(args) ที่เขียนไว้ใน
// JS_Core.js / JS_Entry.js / JS_Dashboard.js / JS_Print.js ใช้งานได้เหมือนเดิมทุกจุด
// โดยไม่ต้องแก้โค้ดตรงนั้นเลยสักบรรทัด — ของจริง (ที่ Apps Script ฉีดให้ตอนเสิร์ฟหน้าเว็บเอง)
// จะไม่มีอยู่แล้วเพราะตอนนี้หน้าเว็บถูก host แยกออกมา ไฟล์นี้เลยสร้างของปลอมที่หน้าตา/พฤติกรรม
// เหมือนกันขึ้นมาแทน แล้วยิง fetch() ไปหา Apps Script Web App ที่ทำหน้าที่เป็น API แทน
//
// ต้องโหลดไฟล์นี้ "ก่อน" JS_Core.js/JS_Entry.js/JS_Dashboard.js/JS_Print.js เสมอ

// แก้ URL นี้เป็น URL /exec ของ Apps Script Web App ของคุณเอง (อันเดียวกับที่เคยเปิดผ่านเบราว์เซอร์)
const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbxtSX_F0aqOl2nG2Eb8sLUzm9wdbs6HeKVy7yvcBSns-Vl2JPOJMN2Vp52pitTtXtcV/exec';

function _callServerFunction(action, args, successCb, failureCb) {
  fetch(API_BASE_URL, {
    method: 'POST',
    // ใช้ text/plain ไม่ใช่ application/json เพื่อเลี่ยง CORS preflight (Apps Script ตอบ OPTIONS ไม่ได้)
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: action, args: args })
  })
    .then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function(data) {
      if (successCb) successCb(data);
    })
    .catch(function(err) {
      if (failureCb) failureCb(err); else console.error('API error:', err);
    });
}

function _createScriptRunProxy(successCb, failureCb) {
  return new Proxy({}, {
    get: function(target, prop) {
      if (prop === 'withSuccessHandler') {
        return function(cb) { return _createScriptRunProxy(cb, failureCb); };
      }
      if (prop === 'withFailureHandler') {
        return function(cb) { return _createScriptRunProxy(successCb, cb); };
      }
      if (prop === 'withUserObject') {
        // ไม่ได้ใช้ในโปรเจกต์นี้ ใส่ไว้เผื่อกันพัง ไม่ทำอะไร
        return function() { return _createScriptRunProxy(successCb, failureCb); };
      }
      // ชื่อฟังก์ชันจริงที่จะเรียกไปเซิร์ฟเวอร์ เช่น .loginUser(...), .getWardData(...)
      return function(...args) {
        _callServerFunction(prop, args, successCb, failureCb);
      };
    }
  });
}

const google = {
  script: {
    run: _createScriptRunProxy(null, null)
  }
};
