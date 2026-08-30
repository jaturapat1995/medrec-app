window.onerror = function(message, source, lineno, colno, error) {
      console.log("Error:", message, lineno);
      // บั๊กฝั่ง Google เอง (banner "unverified app" ที่ขึ้นเพราะ deploy ด้วย Gmail ส่วนตัว) บางครั้งทำให้
      // สคริปต์บางไฟล์ในหน้าโหลดไม่ครบ ฟังก์ชันเลยหาไม่เจอ ("X is not defined") ไม่เกี่ยวกับข้อมูลหรือโค้ดของเรา
      // จุดนี้ดักจับแล้วลองรีโหลดหน้าให้อัตโนมัติ (จำกัดไม่เกิน 3 ครั้งติดกัน กันวนลูปไม่หยุดถ้าเน็ตมีปัญหาจริงๆ)
      if (String(message).indexOf('is not defined') !== -1) {
        let count = Number(sessionStorage.getItem('medrec_autoreload_count') || 0);
        if (count < 3) {
          sessionStorage.setItem('medrec_autoreload_count', String(count + 1));
          try { showToast('⚠️ พบปัญหาการโหลดชั่วคราว กำลังโหลดหน้าใหม่ให้อัตโนมัติ...'); } catch(e) {}
          setTimeout(function() { location.reload(); }, 500);
        }
      }
    };

    let currentWard = "";
    let totalSubmissions = 0; let completedSubmissions = 0;
    let uploadQueue = []; let isUploading = false;
    let allStatusData = []; 
    
    let allergyArray = [];
    let allMedGroups = []; 
    let currentTempGroup = { date: '', meds: [], images: [] };
    
    let currentWizardContext = 'ENTRY';
    let editMedGroups = []; 
    
    let wizardTempDate = "";
    let wizardTempMedsList = [];
    let isFreeTextMode = false;
    let selectedQty = ""; let selectedMeal = "หลังอาหาร"; let selectedTimes = []; let isPRNActive = false;
    
    let draftInterval = null; 
    let isQuickStatusSet = false; let quickStatusText = "";
    
    let wardFavoriteDrugs = {};
    let drugDefaultsMap = {}; // วิธีใช้เริ่มต้น (default sig) ของยาแต่ละตัว จาก DrugList คอลัมน์ B-G
    let knownDrugNames = []; // รายชื่อยาทั้งหมดที่มีใน DrugList ตอนนี้ (ใช้เช็คก่อนเพิ่มยาใหม่อัตโนมัติ)

    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .split('&').join('&amp;')
        .split('<').join('&lt;')
        .split('>').join('&gt;')
        .split('"').join('&quot;')
        .split("'").join('&#039;');
    }

    function getToken() { return sessionStorage.getItem('medrec_token'); }

    window.onload = function() {
      setTimeout(function() { sessionStorage.removeItem('medrec_autoreload_count'); }, 4000);
      checkLoginSession();
      
      google.script.run.withSuccessHandler(function(res) {
        let datalist = document.getElementById('drugDatabaseList');
        (res.names || []).forEach(d => {
          let option = document.createElement('option'); option.value = d; datalist.appendChild(option);
        });
        drugDefaultsMap = res.defaults || {};
        knownDrugNames = res.names || [];
      }).getDrugDatabase();
      
      google.script.run.withSuccessHandler(function(favs) {
        wardFavoriteDrugs = favs;
      }).getWardFavorites();
      
      draftInterval = setInterval(saveDraft, 3000);
    };

    function switchAuthView(viewId) {
      document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
      document.getElementById(viewId).classList.add('active');
    }

    function checkLoginSession() {
      const savedUser = sessionStorage.getItem('medrec_logged_user');
      const token = getToken();
      if (savedUser && token) {
        const user = JSON.parse(savedUser);
        document.getElementById('display-user-info').innerText = `👤 ผู้ใช้งาน: ${user.name} (รหัสพนักงาน: ${user.empId})`;

        showLoadingOverlay();
        let loadingSafetyTimeout = setTimeout(function() {
          hideLoadingOverlay();
          switchView('view-home');
          showToast('⚠️ โหลดข้อมูลช้ากว่าปกติ เข้าหน้าหลักไปก่อน ข้อมูลจะทยอยขึ้นเองครับ');
        }, 15000);

        fetchDataSilently(function() {
          clearTimeout(loadingSafetyTimeout);
          hideLoadingOverlay();
          switchView('view-home');
          checkAndLoadDraft();
          resumePendingUploads();
        });
      } else {
        switchAuthView('view-login');
      }
    }

    function handleLogin() {
      const username = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value;

      if (!username || !password) { return alert('กรุณากรอกข้อมูลให้ครบถ้วนครับ'); }

      const btn = document.querySelector('#view-login button');
      const originalText = btn.innerText;
      btn.innerText = '⏳ กำลังเข้าสู่ระบบ...';
      btn.disabled = true;

      google.script.run.withSuccessHandler(function(res) {
        btn.innerText = originalText;
        btn.disabled = false;

        if (res.status === 'success') {
          sessionStorage.setItem('medrec_logged_user', JSON.stringify(res.user));
          sessionStorage.setItem('medrec_token', res.token); 
          
          document.getElementById('loginUsername').value = '';
          document.getElementById('loginPassword').value = '';

          if (res.forceReset) {
            switchAuthView('view-change-password');
          } else {
            checkLoginSession();
            showToast(`🔐 ยินดีต้อนรับคุณ ${res.user.name}`);
          }
        } else {
          alert('❌ ' + res.message);
        }
      }).withFailureHandler(function(err) {
        btn.innerText = originalText;
        btn.disabled = false;
        alert("⚠️ ระบบขัดข้อง: " + err.message + "\n\n(กรุณาลองรีเฟรชหรือตรวจสอบอินเทอร์เน็ต)");
      }).loginUser({ username: username, password: password });
    }
    
    function handleChangePassword() {
      const oldPass = document.getElementById('changeOldPassword').value;
      const newPass = document.getElementById('changeNewPassword').value;
      const savedUser = JSON.parse(sessionStorage.getItem('medrec_logged_user'));
      
      if (!oldPass || !newPass) return alert('กรุณาระบุรหัสผ่านให้ครบถ้วน');
      if (newPass.length < 6) return alert('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
      if (!savedUser) return handleLogout();

      const btn = document.querySelector('#view-change-password .btn-warning');
      const originalText = btn.innerText;
      btn.innerText = '⏳ กำลังบันทึก...';
      btn.disabled = true;

      google.script.run.withSuccessHandler(function(res) {
        btn.innerText = originalText;
        btn.disabled = false;
        
        if (res.status === 'success') {
          alert('✅ เปลี่ยนรหัสผ่านสำเร็จ เข้าสู่ระบบได้เลยครับ');
          document.getElementById('changeOldPassword').value = '';
          document.getElementById('changeNewPassword').value = '';
          checkLoginSession();
        } else {
          alert('❌ ' + res.message);
        }
      }).withFailureHandler(function(err) {
        btn.innerText = originalText;
        btn.disabled = false;
        alert("⚠️ ระบบขัดข้อง: " + err.message);
      }).updatePassword({ username: savedUser.email || savedUser.empId, oldPassword: oldPass, newPassword: newPass });
    }

    function handleRegister() {
      const empId = document.getElementById('regEmpId').value.trim();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;

      if (!empId || !name || !email || !password) { return alert('กรุณากรอกข้อมูลให้ครบถ้วนทุกช่องครับ'); }
      if (password.length < 6) { return alert('กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษรเพื่อความปลอดภัย'); }

      const btn = document.querySelector('#view-register button');
      const originalText = btn.innerText;
      btn.innerText = '⏳ กำลังลงทะเบียน...';
      btn.disabled = true;

      google.script.run.withSuccessHandler(function(res) {
        btn.innerText = originalText;
        btn.disabled = false;

        if (res.status === 'success') {
          alert('🎉 ' + res.message);
          document.getElementById('regEmpId').value = '';
          document.getElementById('regName').value = '';
          document.getElementById('regEmail').value = '';
          document.getElementById('regPassword').value = '';
          switchAuthView('view-login');
        } else {
          alert('❌ ' + res.message);
        }
      }).withFailureHandler(function(err) {
        btn.innerText = originalText;
        btn.disabled = false;
        alert("⚠️ ระบบขัดข้อง: " + err.message);
      }).registerUser({ empId: empId, name: name, email: email, password: password });
    }

    function handleForgotPassword() {
      const username = document.getElementById('forgotUsername').value.trim();
      if(!username) return alert('กรุณากรอกรหัสพนักงานหรืออีเมลครับ');
      
      const btn = document.querySelector('#forgotModal .btn-primary');
      const originalText = btn.innerText;
      btn.innerText = '⏳ กำลังประมวลผล...';
      btn.disabled = true;
      
      google.script.run.withSuccessHandler(function(res) {
        btn.innerText = originalText;
        btn.disabled = false;
        if(res.status === 'success') {
          alert(res.message);
          document.getElementById('forgotUsername').value = '';
          document.getElementById('forgotModal').style.display = 'none';
        } else {
          alert('❌ ' + res.message);
        }
      }).withFailureHandler(function(err) {
        btn.innerText = originalText;
        btn.disabled = false;
        alert("⚠️ ระบบขัดข้อง: " + err.message);
      }).forgotPassword(username);
    }

    function handleLogout() {
      if (confirm('ต้องการออกจากระบบใช่หรือไม่ครับ?')) {
        sessionStorage.removeItem('medrec_logged_user');
        sessionStorage.removeItem('medrec_token');
        switchAuthView('view-login');
      }
    }

    function saveDraft() {
      let viewEntry = document.getElementById('view-entry');
      if (!viewEntry || !viewEntry.classList.contains('active')) return;
      if (!currentWard) return;

      let safeGroups = allMedGroups.map(g => {
          return { date: g.date, meds: g.meds, hasImages: g.images.length > 0 };
      });

      let draft = {
          ward: currentWard, room: document.getElementById('roomNumber').value, bed: document.getElementById('bedNumber').value,
          hn1: document.getElementById('hnPart1').value, hn2: document.getElementById('hnPart2').value,
          name: document.getElementById('patientName').value, admitDate: document.getElementById('admitDateTime').value,
          allergyArray: allergyArray, medGroups: safeGroups,
          isQuickStatusSet: isQuickStatusSet, quickStatusText: quickStatusText
      };
      localStorage.setItem('medrec_draft', JSON.stringify(draft));
    }

    function checkAndLoadDraft() {
      let savedDraft = localStorage.getItem('medrec_draft');
      if (savedDraft) {
         try {
             let draft = JSON.parse(savedDraft);
             if (draft && draft.ward) {
                 if (confirm(`พบข้อมูลของห้อง ${draft.room || 'ไม่ระบุ'} ที่พิมพ์ค้างไว้ ต้องการกู้คืนหรือไม่?\n\n(หมายเหตุ: ระบบจะกู้คืนข้อความทั้งหมด แต่จะต้องกดแนบรูปใหม่อีกครั้งครับ)`)) {
                     restoreDraftToUI(draft);
                 } else {
                     localStorage.removeItem('medrec_draft');
                 }
             }
         } catch(e) {}
      }
    }

    function restoreDraftToUI(draft) {
        currentWard = draft.ward;
        document.getElementById('ward-title').innerText = "วอร์ด: " + draft.ward;
        document.getElementById('roomNumber').value = draft.room || '';
        document.getElementById('bedNumber').value = draft.bed || '';
        document.getElementById('hnPart1').value = draft.hn1 || '';
        document.getElementById('hnPart2').value = draft.hn2 || '';
        document.getElementById('patientName').value = draft.name || '';
        document.getElementById('admitDateTime').value = draft.admitDate || '';
        
        allergyArray = draft.allergyArray || [];
        renderAllergyChips();
        
        if (draft.isQuickStatusSet) {
            isQuickStatusSet = true;
            quickStatusText = draft.quickStatusText;
            document.querySelectorAll('.quick-med-btn').forEach(b => {
                if(b.innerText.includes(quickStatusText)) {
                    b.classList.remove('btn-secondary'); b.classList.add('btn-danger');
                }
            });
        }

        allMedGroups = [];
        if (draft.medGroups) {
            draft.medGroups.forEach(g => { allMedGroups.push({ date: g.date, meds: g.meds, images: [] }); });
        }
        renderSavedGroups();
        switchView('view-entry');
    }

    const PENDING_QUEUE_KEY = 'medrec_pending_uploads';

    function getPendingQueue() {
      try {
        let raw = localStorage.getItem(PENDING_QUEUE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch(e) { return []; }
    }

    function savePendingQueue(queue) {
      try {
        localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(queue));
      } catch(e) {
        console.log('ไม่สามารถบันทึกคิวค้างส่งได้ (พื้นที่เก็บข้อมูลอาจเต็ม):', e);
      }
    }

    function removeFromPendingQueue(queueId) {
      let pending = getPendingQueue().filter(p => p.queueId !== queueId);
      savePendingQueue(pending);
    }

    function resumePendingUploads() {
      let pending = getPendingQueue();
      if (pending.length === 0) return;
      showToast(`🔄 พบข้อมูล ${pending.length} รายการค้างส่งจากครั้งก่อน กำลังส่งต่อให้อัตโนมัติ...`);
      pending.forEach(item => {
        totalSubmissions++;
        uploadQueue.push(item);
      });
      updateFloatingIndicator();
      processQueue();
    }

    function fetchDataSilently(onComplete) {
      if (!getToken()) { if (onComplete) onComplete(); return; }
      google.script.run.withSuccessHandler(function(response) {
        if (response && response.status === 'success') { allStatusData = response.data; } 
        else if (response && response.status === 'empty') { allStatusData = []; } 
        else if (response && response.status === 'error') { 
          if(response.message.includes('Session')) handleLogout();
        }
        updateWardDashboard();
        if (onComplete) onComplete();
      }).withFailureHandler(function(err) {
        if (onComplete) onComplete();
      }).getWardData(getToken());
    }

    function formatAdmitToShort(dateStr) {
      if (!dateStr || dateStr === '-') return '-';
      let dObj = new Date(dateStr);
      if (!isNaN(dObj.getTime())) {
         let dd = String(dObj.getDate()).padStart(2, '0'); let mm = String(dObj.getMonth() + 1).padStart(2, '0');
         let hh = String(dObj.getHours()).padStart(2, '0'); let min = String(dObj.getMinutes()).padStart(2, '0');
         return `${dd}/${mm} ${hh}:${min} น.`;
      }
      return dateStr;
    }

    function updateWardDashboard() {
      let wards = ['WARD7', 'WARD8', 'WARD9', 'WARD10', 'WARD16', 'ICU', 'CCU', 'IICU', 'NEURO UNITS', 'VP-WARD5', 'VP-WARD6'];
      wards.forEach(ward => {
        let wardCases = allStatusData.filter(r => r.Ward === ward);
        let activeCases = wardCases.filter(r => r.Status !== 'เรียบร้อย');
        let activeCount = activeCases.length;
        let validDates = activeCases.map(r => r.AdmitDate).filter(d => d && d !== '-');
        let latestAdmit = "-";
        if(validDates.length > 0) {
           validDates.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
           latestAdmit = formatAdmitToShort(validDates[validDates.length - 1]);
        }
        let safeWardId = ward.replace(new RegExp('\\s+', 'g'), ''); 
        let statsEl = document.getElementById('stats-' + safeWardId);
        
        if(statsEl) {
           if(activeCount > 0) {
             statsEl.innerHTML = `<div style="background: #fee2e2; color: #ef4444; padding: 2px 6px; border-radius: 8px; display: inline-block; margin-bottom: 2px; font-weight: 700; font-size: 11px;">รอตรวจ ${activeCount} เคส</div><div style="font-size: 11px; color: var(--secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; font-weight: 500;">ล่าสุด ${latestAdmit}</div>`;
           } else {
             statsEl.innerHTML = `<div style="background: #d1fae5; color: #10b981; padding: 2px 6px; border-radius: 8px; display: inline-block; margin-bottom: 2px; font-weight: 600; font-size: 11px;">✅ ว่าง</div><div style="font-size: 11px; color: transparent;">-</div>`;
           }
        }
      });
    }

    function formatAdmitDisplay(dateStr) {
      if(!dateStr || dateStr === '-') return '-';
      let dObj = new Date(dateStr);
      if(!isNaN(dObj.getTime())) {
        let dd = String(dObj.getDate()).padStart(2, '0'); let mm = String(dObj.getMonth() + 1).padStart(2, '0'); let yyyy = dObj.getFullYear();
        let hh = String(dObj.getHours()).padStart(2, '0'); let min = String(dObj.getMinutes()).padStart(2, '0');
        return `${dd}/${mm}/${yyyy} ${hh}:${min} น.`; 
      }
      return dateStr;
    }

    function switchView(viewId) {
      if (!getToken()) { switchAuthView('view-login'); return; }
      document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
      document.getElementById(viewId).classList.add('active');
      if (viewId === 'view-ward-status') loadWardStatus();
      if (viewId === 'view-home') updateWardDashboard(); 
      window.scrollTo(0, 0); 
    }

    function selectWard(ward) {
      currentWard = ward;
      document.getElementById('ward-title').innerText = "วอร์ด: " + ward;
      document.getElementById('roomNumber').value = ""; document.getElementById('bedNumber').value = ""; 
      document.getElementById('hnPart1').value = ""; document.getElementById('hnPart2').value = "";
      document.getElementById('patientName').value = "";
      
      let today = new Date();
      let localISO = new Date(today.getTime() - (today.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      document.getElementById('admitDateTime').value = localISO;
      
      allergyArray = []; renderAllergyChips(); cancelAllergy();
      allMedGroups = []; renderSavedGroups();
      
      document.querySelectorAll('.quick-med-btn').forEach(btn => { btn.classList.remove('btn-danger'); btn.classList.add('btn-secondary'); });
      isQuickStatusSet = false; quickStatusText = "";
      switchView('view-entry');
    }

    function showToast(msg) {
      let t = document.getElementById('toast');
      t.innerText = msg; t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 3000);
    }

    function showLoadingOverlay() {
      document.getElementById('loadingOverlay').style.display = 'flex';
    }
    function hideLoadingOverlay() {
      document.getElementById('loadingOverlay').style.display = 'none';
    }

    let ocrTimeout;
    document.getElementById('ocrInput').addEventListener('change', async function() {
      if(this.files.length === 0) return;
      let file = this.files[0];
      let btnText = document.getElementById('ocrBtnText');
      let originalText = btnText.innerText;
      
      btnText.innerText = "⏳ กำลังประมวลผล...";
      this.parentElement.style.pointerEvents = "none";
      this.parentElement.style.opacity = "0.7";
      
      ocrTimeout = setTimeout(() => {
         btnText.innerText = originalText;
         this.parentElement.style.pointerEvents = "auto";
         this.parentElement.style.opacity = "1";
         alert("⚠️ สแกนใช้เวลานานเกินไป หรือขัดข้อง กรุณาลองกดใหม่อีกครั้ง");
      }, 15000);
      
      try {
        let base64 = await compressImage(file);
        google.script.run.withSuccessHandler(function(res) {
          clearTimeout(ocrTimeout);
          btnText.innerText = originalText;
          document.getElementById('ocrInput').parentElement.style.pointerEvents = "auto";
          document.getElementById('ocrInput').parentElement.style.opacity = "1";
          if(res.status === 'success') { parseOCRText(res.text); } else { alert(res.message); }
        }).withFailureHandler(function(err) {
          clearTimeout(ocrTimeout);
          btnText.innerText = originalText;
          document.getElementById('ocrInput').parentElement.style.pointerEvents = "auto";
          document.getElementById('ocrInput').parentElement.style.opacity = "1";
          alert("⚠️ สแกนไม่สำเร็จ เช็คสัญญาณอินเทอร์เน็ตครับ");
        }).processOCR(base64.split(',')[1], 'image/jpeg');
      } catch(e) {
         clearTimeout(ocrTimeout);
         btnText.innerText = originalText;
         this.parentElement.style.pointerEvents = "auto";
         this.parentElement.style.opacity = "1";
      }
    });

    function parseOCRText(text) {
      let hnMatch = text.match(new RegExp('HN\\s*[:\\-.]?\\s*(\\d+/\\d{2})', 'i')) || text.match(new RegExp('(\\d+/\\d{2})'));                    
      if (hnMatch) {
        let parts = (hnMatch[1] || hnMatch[0]).split('/');
        if(parts.length === 2) {
            document.getElementById('hnPart1').value = parts[0];
            document.getElementById('hnPart2').value = parts[1];
        }
      } else {
        let oldHnMatch = text.match(new RegExp('HN\\s*[:\\-.]?\\s*([0-9]+)', 'i')) || text.match(new RegExp('\\b\\d{6,9}\\b'));
        if(oldHnMatch) {
           let val = oldHnMatch[1] || oldHnMatch[0];
           if(val.length > 3) { document.getElementById('hnPart1').value = val.substring(0, val.length - 2); document.getElementById('hnPart2').value = val.substring(val.length - 2); } 
           else { document.getElementById('hnPart1').value = val; }
        }
      }
      let cleanText = text.replace(new RegExp('[\\r\\n]+', 'g'), ' ').replace(new RegExp('\\s{2,}', 'g'), ' '); 
      let nameMatch = cleanText.match(new RegExp('(นาย|นาง|น\\.ส\\.|นางสาว|ด\\.ช\\.|ด\\.ญ\\.|ดช\\.|ดญ\\.|เด็กชาย|เด็กหญิง)\\s*([ก-๙]+(?:\\s+[ก-๙]+)?)'));
      if (nameMatch) { document.getElementById('patientName').value = nameMatch[1] + " " + nameMatch[2]; } 
      else {
        let thaiWords = cleanText.match(new RegExp('[ก-๙]{3,}(?:\\s+[ก-๙]{3,})?', 'g'));
        if (thaiWords && thaiWords.length > 0) {
            let possibleName = thaiWords.reduce((a, b) => a.length > b.length ? a : b);
            document.getElementById('patientName').value = possibleName.trim();
        }
      }
      showToast("✅ ดึงข้อมูลผู้ป่วยสำเร็จ!");
    }
