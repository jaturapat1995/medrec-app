function toggleAllergy() { document.getElementById('allergyFormBox').classList.remove('hidden'); document.getElementById('allergyBtn').classList.add('hidden'); }
    function cancelAllergy() { document.getElementById('allergyFormBox').classList.add('hidden'); document.getElementById('allergyBtn').classList.remove('hidden'); document.getElementById('allergyName').value = ""; document.getElementById('allergySymptom').value = ""; document.getElementById('allergyOtherSymptom').value = ""; document.getElementById('allergyOtherSymptom').classList.add('hidden'); }
    
    function checkAllergyOther() { 
      let val = document.getElementById('allergySymptom').value;
      let extraInput = document.getElementById('allergyOtherSymptom');
      if (val === 'Other' || val === 'เฝ้าระวังการใช้ยา' || val === 'ผลข้างเคียง') { 
        extraInput.classList.remove('hidden'); 
        extraInput.placeholder = (val === 'Other') ? "ระบุอาการแพ้..." : "ระบุรายละเอียดเพิ่มเติม...";
      } else { 
        extraInput.classList.add('hidden'); 
      } 
    }
    
    function addAllergy() {
      let name = document.getElementById('allergyName').value.trim();
      if(!name) return alert('กรุณาระบุชื่อยาที่แพ้');
      let symp = document.getElementById('allergySymptom').value;
      let extra = document.getElementById('allergyOtherSymptom').value.trim();
      
      if ((symp === 'Other' || symp === 'เฝ้าระวังการใช้ยา' || symp === 'ผลข้างเคียง') && !extra) {
        return alert('กรุณาระบุรายละเอียดเพิ่มเติมด้วยครับ');
      }

      if(symp === 'Other') { symp = extra; } 
      else if (symp === 'เฝ้าระวังการใช้ยา' || symp === 'ผลข้างเคียง') { symp = `${symp} : ${extra}`; }

      let text = symp ? `${name} (${symp})` : name;
      allergyArray.push(text); renderAllergyChips(); cancelAllergy();
    }
    
    function removeAllergy(index) { allergyArray.splice(index, 1); renderAllergyChips(); }
    function renderAllergyChips() {
      let box = document.getElementById('allergyListContainer');
      if(allergyArray.length === 0) { box.innerHTML = ''; return; }
      let html = '';
      allergyArray.forEach((a, i) => { html += `<div class="allergy-chip">${escapeHtml(a)} <span onclick="removeAllergy(${i})">✖</span></div>`; });
      box.innerHTML = html;
    }

    function openMedWizard(context = 'ENTRY') {
      currentWizardContext = context;
      
      if (context === 'EDIT') {
         currentWard = document.getElementById('editWard').value;
      }
      
      let today = new Date();
      let localDate = new Date(today.getTime() - (today.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      document.getElementById('wizardDateInput').value = localDate;
      document.getElementById('wizardUnknownDate').checked = false;
      document.getElementById('wizardDateInput').disabled = false;
      
      document.getElementById('wizardStep1').classList.remove('hidden');
      document.getElementById('wizardStep2').classList.add('hidden');
      document.getElementById('wizardStep3').classList.add('hidden');
      document.getElementById('medWizardModal').style.display = 'flex';
    }

    function closeMedWizard() { document.getElementById('medWizardModal').style.display = 'none'; }

    function toggleWizardDate() {
      let isUnknown = document.getElementById('wizardUnknownDate').checked;
      let dateInput = document.getElementById('wizardDateInput');
      if(isUnknown) { dateInput.disabled = true; dateInput.value = ""; } 
      else { dateInput.disabled = false; let today = new Date(); dateInput.value = new Date(today.getTime() - (today.getTimezoneOffset() * 60000)).toISOString().split('T')[0]; }
    }

    function wizardGoToStep2() {
      let isUnknown = document.getElementById('wizardUnknownDate').checked;
      let dateVal = document.getElementById('wizardDateInput').value;
      
      if(isUnknown) { wizardTempDate = "-"; } 
      else { if(!dateVal) return alert("กรุณาระบุวันที่ หรือกดยอมรับว่าไม่ทราบวันที่ครับ"); wizardTempDate = dateVal; }
      
      let displayD = wizardTempDate === "-" ? "ไม่ระบุวันที่" : wizardTempDate.split('-').reverse().join('/');
      document.getElementById('wizardDisplayDateStep2').innerText = displayD;
      document.getElementById('wizardDisplayDateStep3').innerText = displayD;
      
      document.getElementById('wizardStep1').classList.add('hidden');
      document.getElementById('wizardStep2').classList.remove('hidden');
    }

    function wizardBackToStep1() {
      document.getElementById('wizardStep2').classList.add('hidden');
      document.getElementById('wizardStep1').classList.remove('hidden');
    }

    function wizardGoToStep3() {
      wizardTempMedsList = []; 
      renderWizardTempMeds();
      resetSmartForm();
      
      renderWardFavorites();

      document.getElementById('wizardStep2').classList.add('hidden');
      document.getElementById('wizardStep3').classList.remove('hidden');
    }
    
    let wardFavDrugsCurrentList = [];

    function renderWardFavorites() {
      let container = document.getElementById('wardFavDrugsContainer');
      let favs = wardFavoriteDrugs[currentWard] || [];
      wardFavDrugsCurrentList = favs;
      
      if (favs.length === 0) {
        container.innerHTML = '<span style="font-size: 12px; color: var(--secondary);">ยังไม่มีการตั้งค่ายาใช้บ่อยสำหรับวอร์ดนี้ (เพิ่มได้ที่แท็บ WardFavorites)</span>';
        return;
      }
      
      let html = '';
      favs.forEach((drug, i) => {
        html += `<button type="button" class="fav-drug-btn" onclick="selectFavDrugByIndex(${i})">+ ${escapeHtml(drug)}</button>`;
      });
      container.innerHTML = html;
    }

    function selectFavDrugByIndex(i) {
      let drugName = wardFavDrugsCurrentList[i];
      if (drugName === undefined) return;
      document.getElementById('medName').value = drugName;
      applyDrugDefaultSig(drugName);
      document.getElementById('customQty').focus(); 
    }

    function wizardBackToStep2() {
      document.getElementById('wizardStep3').classList.add('hidden');
      document.getElementById('wizardStep2').classList.remove('hidden');
    }

    function wizardSavePhotoFlow(inputEl) {
      let files = Array.from(inputEl.files);
      if(files.length === 0) return;
      if(files.length > 5) { alert("เลือกได้สูงสุด 5 รูปต่อกลุ่มครับ กรุณาเลือกใหม่"); inputEl.value = ""; return; }
      
      if (currentWizardContext === 'ENTRY') {
        allMedGroups.push({ date: wizardTempDate, meds: [], images: files });
        renderSavedGroups();
      } else {
        editMedGroups.push({ date: wizardTempDate, meds: [], images: files });
        renderEditSavedGroups();
      }
      
      inputEl.value = ""; 
      closeMedWizard();
      showToast("✅ บันทึกรูปภาพใบสั่งยาเรียบร้อยแล้ว!");
    }

    function toggleCustomSigMode() {
      isFreeTextMode = !isFreeTextMode;
      if(isFreeTextMode) { document.getElementById('smartSigMode').classList.add('hidden'); document.getElementById('freeTextSigMode').classList.remove('hidden'); } 
      else { document.getElementById('smartSigMode').classList.remove('hidden'); document.getElementById('freeTextSigMode').classList.add('hidden'); }
    }
    
    function selectQty(val, btnEl) { 
      if (btnEl.classList.contains('active')) {
          btnEl.classList.remove('active');
          selectedQty = "";
          return;
      }
      selectedQty = val; 
      document.getElementById('customQty').value = ""; 
      document.querySelectorAll('.qty-btn').forEach(b => b.classList.remove('active')); 
      btnEl.classList.add('active'); 
    }
    
    function clearQtyButtons() { selectedQty = document.getElementById('customQty').value; document.querySelectorAll('.qty-btn').forEach(b => b.classList.remove('active')); }
    function selectMeal(val, btnEl) { selectedMeal = val; document.querySelectorAll('.meal-btn').forEach(b => b.classList.remove('active')); btnEl.classList.add('active'); }
    function toggleTime(val, btnEl) { let index = selectedTimes.indexOf(val); if(index > -1) { selectedTimes.splice(index, 1); btnEl.classList.remove('active'); } else { selectedTimes.push(val); btnEl.classList.add('active'); } }
    function togglePRN() {
      isPRNActive = !isPRNActive; let btn = document.getElementById('prnToggleBtn'); let input = document.getElementById('prnSymptomInput');
      if(isPRNActive) { btn.classList.add('prn-active'); btn.innerText = "✔ PRN (ระบุอาการด้านล่าง)"; input.classList.remove('hidden'); input.focus(); } 
      else { btn.classList.remove('prn-active'); btn.innerText = "+ ทานตามอาการ (PRN)"; input.classList.add('hidden'); input.value = ""; }
    }
    
    function resetSmartForm() {
      document.getElementById('medName').value = ""; document.getElementById('customQty').value = ""; document.getElementById('medUnit').value = "tab"; document.getElementById('freeTextSigInput').value = "";
      selectedQty = ""; document.querySelectorAll('.qty-btn').forEach(b => b.classList.remove('active'));
      selectedMeal = "หลังอาหาร"; document.querySelectorAll('.meal-btn').forEach(b => b.classList.remove('active')); document.querySelector('.meal-btn:nth-child(3)').classList.add('active'); 
      selectedTimes = []; document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
      if(isPRNActive) togglePRN(); 
      if(isFreeTextMode) toggleCustomSigMode();
    }

    function applyDrugDefaultSig(drugName) {
      let def = drugDefaultsMap[drugName.trim()];
      if (!def) return;

      if (isFreeTextMode) toggleCustomSigMode(); // สลับกลับมาโหมดเลือกปุ่มก่อน จะได้เติมค่าได้

      if (def.qty) {
        let matched = false;
        document.querySelectorAll('.qty-btn').forEach(b => {
          b.classList.remove('active');
          if (b.dataset.value === def.qty) { b.classList.add('active'); matched = true; }
        });
        selectedQty = def.qty;
        document.getElementById('customQty').value = matched ? '' : def.qty;
      }

      if (def.unit !== undefined) {
        document.getElementById('medUnit').value = def.unit;
      }

      if (def.meal !== undefined) {
        document.querySelectorAll('.meal-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.value === def.meal);
        });
        selectedMeal = def.meal;
      }

      if (def.times) {
        selectedTimes = [];
        document.querySelectorAll('.time-btn').forEach(b => {
          let on = def.times.includes(b.dataset.value);
          b.classList.toggle('active', on);
          if (on) selectedTimes.push(b.dataset.value);
        });
      }

      if (def.prn) {
        if (!isPRNActive) togglePRN();
        if (def.prnSymptom) document.getElementById('prnSymptomInput').value = def.prnSymptom;
      }

      showToast(`💡 เติมวิธีใช้เริ่มต้นของ "${drugName}" ให้แล้ว ตรวจสอบก่อนกดเพิ่ม`);
    }

    // เช็คว่าชื่อยาที่พิมพ์มามีใน DrugList อยู่แล้วไหม ถ้ายังไม่มีก็เพิ่มเข้าไปอัตโนมัติ
    // (เทียบแบบ exact match ในเครื่องก่อนเพื่อลดการยิง request ซ้ำๆ ฝั่งเซิร์ฟเวอร์เช็คซ้ำอีกชั้นแบบไม่สนตัวพิมพ์เล็ก-ใหญ่กันชื่อซ้ำ)
    function registerNewDrugIfNeeded(name) {
      name = name.trim();
      if (!name || knownDrugNames.includes(name)) return;

      google.script.run.withSuccessHandler(function(res) {
        if (res && res.status === 'added') {
          knownDrugNames.push(name);
          let option = document.createElement('option');
          option.value = name;
          document.getElementById('drugDatabaseList').appendChild(option);
          showToast(`📋 เพิ่ม "${name}" เข้าฐานข้อมูลยาแล้ว ครั้งหน้าค้นหาเจอเลยครับ`);
        }
      }).addNewDrugIfMissing(name);
    }

    function wizardAddMedItem() {
      let name = document.getElementById('medName').value.trim();
      if(!name) return alert("กรุณาระบุชื่อยา");
      let finalSig = "";
      if(isFreeTextMode) {
        finalSig = document.getElementById('freeTextSigInput').value.trim();
        if(!finalSig) return alert("กรุณาพิมพ์วิธีใช้");
      } else {
        let qty = selectedQty || document.getElementById('customQty').value.trim();
        if(!qty) return alert("กรุณาระบุจำนวน");
        let unit = document.getElementById('medUnit').value;
        let timeStr = selectedTimes.length > 0 ? selectedTimes.join(", ") : "";
        if(!timeStr && !isPRNActive) return alert("กรุณาเลือกเวลาทานยา");
        finalSig = `${qty} ${unit} ${selectedMeal} ${timeStr}`.trim();
      }
      if(isPRNActive) { let symptom = document.getElementById('prnSymptomInput').value.trim() || 'เวลามีอาการ'; finalSig += ` (PRN: ${symptom})`; }
      
      wizardTempMedsList.push({ name: name, sig: finalSig }); 
      registerNewDrugIfNeeded(name);
      renderWizardTempMeds(); 
      resetSmartForm(); 
      document.getElementById('medName').focus();
    }

    function renderWizardTempMeds() {
      let container = document.getElementById('wizardTempMedsContainer'); 
      if(wizardTempMedsList.length === 0) { container.innerHTML = ''; return; }
      let html = '';
      wizardTempMedsList.forEach((m, i) => { 
        html += `<div class="med-item"><div><strong style="color:#0f172a;">${i+1}. ${escapeHtml(m.name)}</strong><br><span style="color:var(--primary); font-size:13px; font-weight:500;">- ${escapeHtml(m.sig)}</span></div><button class="del-med-btn" onclick="wizardRemoveMedItem(${i})">✖</button></div>`; 
      });
      container.innerHTML = html;
    }
    function wizardRemoveMedItem(index) { wizardTempMedsList.splice(index, 1); renderWizardTempMeds(); }

    function wizardSaveManualGroup() {
      if(wizardTempMedsList.length === 0) return alert("ยังไม่ได้เพิ่มรายการยาเลยครับ");
      
      if (currentWizardContext === 'ENTRY') {
        allMedGroups.push({ date: wizardTempDate, meds: [...wizardTempMedsList], images: [] });
        renderSavedGroups();
      } else {
        editMedGroups.push({ date: wizardTempDate, meds: [...wizardTempMedsList], images: [] });
        renderEditSavedGroups();
      }
      
      closeMedWizard();
      showToast("📥 บันทึกกลุ่มยานี้เรียบร้อยแล้ว!");
    }

    function renderSavedGroups() {
      let container = document.getElementById('savedDateGroupsContainer'); let html = '';
      allMedGroups.forEach((g, i) => {
        let dStr = g.date === "-" ? "ไม่ระบุ" : g.date.split('-').reverse().join('/');
        html += `<div class="saved-date-group"><div style="display:flex; justify-content:space-between;"><strong>📅 วันที่: ${dStr}</strong> <span style="color:var(--danger); cursor:pointer;" onclick="removeSavedGroup(${i})">ลบกลุ่มนี้</span></div>`;
        g.meds.forEach(m => html += `<div style="font-size:13px; margin-top:4px;">- ${escapeHtml(m.name)} [${escapeHtml(m.sig)}]</div>`);
        if(g.images.length > 0) html += `<div style="font-size:13px; color:var(--primary); margin-top:4px;">📸 มีเอกสารแนบ (${g.images.length} รูป)</div>`;
        html += `</div>`;
      });
      container.innerHTML = html;
    }
    function removeSavedGroup(index) { allMedGroups.splice(index, 1); renderSavedGroups(); }

    function renderEditSavedGroups() {
      let container = document.getElementById('editSavedGroupsContainer'); let html = '';
      editMedGroups.forEach((g, i) => {
        let dStr = g.date === "-" ? "ไม่ระบุ" : g.date.split('-').reverse().join('/');
        html += `<div class="saved-date-group"><div style="display:flex; justify-content:space-between;"><strong>📅 วันที่: ${dStr}</strong> <span style="color:var(--danger); cursor:pointer;" onclick="removeEditSavedGroup(${i})">ลบกลุ่มนี้</span></div>`;
        g.meds.forEach(m => html += `<div style="font-size:13px; margin-top:4px;">- ${escapeHtml(m.name)} [${escapeHtml(m.sig)}]</div>`);
        if(g.images.length > 0) html += `<div style="font-size:13px; color:var(--primary); margin-top:4px;">📸 มีเอกสารแนบ (${g.images.length} รูป)</div>`;
        html += `</div>`;
      });
      container.innerHTML = html;
    }
    function removeEditSavedGroup(index) { editMedGroups.splice(index, 1); renderEditSavedGroups(); }

    function setQuickMedStatus(status, btnElement) {
      if (btnElement.classList.contains('btn-danger')) {
          isQuickStatusSet = false; quickStatusText = "";
          btnElement.classList.remove('btn-danger'); btnElement.classList.add('btn-secondary');
          return;
      }
      isQuickStatusSet = true; quickStatusText = status;
      document.querySelectorAll('.quick-med-btn').forEach(function(btn) {
          btn.classList.remove('btn-danger'); btn.classList.add('btn-secondary');
      });
      btnElement.classList.remove('btn-secondary'); btnElement.classList.add('btn-danger');
      showToast("✅ เลือก: " + status);
    }

    async function compressImage(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.readAsDataURL(file);
        reader.onload = e => {
          const img = new Image(); img.src = e.target.result;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const MAX = 1200; let w = img.width; let h = img.height;
            if (w > h) { if (w > MAX) { h *= MAX / w; w = MAX; } } else { if (h > MAX) { w *= MAX / h; h = MAX; } }
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h); resolve(canvas.toDataURL('image/jpeg', 0.7)); 
          };
        }; reader.onerror = error => reject(error);
      });
    }

    async function saveFinalData() {
      let roomBase = document.getElementById('roomNumber').value;
      let bed = document.getElementById('bedNumber').value;
      if (!roomBase) return alert('⚠️ กรุณาระบุหมายเลขห้อง');
      let room = bed ? `${roomBase}-${bed}` : roomBase;

      let hn1 = document.getElementById('hnPart1').value; let hn2 = document.getElementById('hnPart2').value;
      let hnFull = (hn1 || hn2) ? `${hn1}/${hn2}` : '-';
      let admitDate = document.getElementById('admitDateTime').value || '-';
      let finalAllergy = allergyArray.length > 0 ? allergyArray.join(', ') : "ไม่มี";

      let finalMedStatusArray = [];
      if (isQuickStatusSet) finalMedStatusArray.push(quickStatusText);
      let allBase64Images = [];
      
      for (let g of allMedGroups) {
         let dStr = g.date === "-" ? "ไม่ระบุ" : g.date.split('-').reverse().join('/');
         let block = `📅 วันที่: ${dStr}\n`;
         g.meds.forEach((m, i) => block += ` ${i+1}. ${m.name} [${m.sig}]\n`);
         if (g.images.length > 0) block += ` 📸 มีแนบรูป ${g.images.length} ใบ\n`;
         finalMedStatusArray.push(block.trim());
         for(let f of g.images) {
            let base64 = await compressImage(f);
            allBase64Images.push({ mimeType: 'image/jpeg', base64: base64.split(',')[1] });
         }
      }

      let finalMedStatus = finalMedStatusArray.length > 0 ? finalMedStatusArray.join("\n\n") : "ยังไม่มีข้อมูลยา";
      let sessionUser = JSON.parse(sessionStorage.getItem('medrec_logged_user')) || { name: 'ไม่ระบุตัวตน' };

      let payloadData = { 
        data: {
          ward: currentWard, room: room, hn: hnFull, name: document.getElementById('patientName').value || '-', 
          admitDate: admitDate, allergy: finalAllergy, medStatus: finalMedStatus, images: allBase64Images,
          recordedBy: sessionUser.name 
        },
        token: getToken() 
      };

      let queueItem = {
        queueId: 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2),
        payload: payloadData
      };
      let pending = getPendingQueue();
      pending.push(queueItem);
      savePendingQueue(pending);

      showToast('✅ ส่งข้อมูลเข้าคิวอัปโหลดแล้ว!');
      switchView('view-home');
      
      localStorage.removeItem('medrec_draft');
      
      totalSubmissions++; updateFloatingIndicator();
      uploadQueue.push(queueItem); processQueue();
    }

    function processQueue() {
      if (isUploading || uploadQueue.length === 0) {
        if(uploadQueue.length === 0) fetchDataSilently(); 
        return;
      }
      isUploading = true; updateFloatingIndicator(); let item = uploadQueue[0];
      let payload = item.payload;
      
      google.script.run.withSuccessHandler(function(response) {
        if (response && response.status === 'error') { 
          alert("⚠️ Error ห้อง " + payload.data.room + ": " + response.message); 
          totalSubmissions--; 
          uploadQueue.shift(); 
          removeFromPendingQueue(item.queueId);
          if(response.message.includes('Session')) handleLogout();
        } else { 
          completedSubmissions++; 
          uploadQueue.shift(); 
          removeFromPendingQueue(item.queueId);
        }
        isUploading = false; updateFloatingIndicator(); processQueue(); 
      }).withFailureHandler(function(err) {
        isUploading = false; 
        let indicator = document.getElementById('upload-indicator');
        indicator.style.background = "rgba(239, 68, 68, 0.9)";
        indicator.innerHTML = `⚠️ เน็ตหลุด รอส่งใหม่ใน 5 วิ...`;
        indicator.classList.add('show');
        
        setTimeout(() => { processQueue(); }, 5000); 
      }).submitMedRecData(payload);
    }

    function updateFloatingIndicator() {
      let indicator = document.getElementById('upload-indicator');
      if (totalSubmissions === 0) { indicator.classList.remove('show'); return; }
      if (totalSubmissions === completedSubmissions) {
        indicator.style.background = "rgba(16, 185, 129, 0.9)"; indicator.innerHTML = `✅ อัปโหลดสำเร็จ ${completedSubmissions}/${totalSubmissions}`;
        setTimeout(() => { indicator.classList.remove('show'); setTimeout(() => { totalSubmissions=0; completedSubmissions=0; indicator.style.background="rgba(30, 41, 59, 0.9)"; }, 500); }, 3000);
      } else { indicator.style.background = "rgba(30, 41, 59, 0.9)"; indicator.innerHTML = `⏳ กำลังอัปโหลด ${completedSubmissions}/${totalSubmissions}...`; indicator.classList.add('show'); }
    }
