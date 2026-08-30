function loadWardStatus() {
      document.getElementById('statusTableContainer').innerHTML = `<div style="padding: 40px 0;"><div style="font-size: 30px; margin-bottom: 10px;">⏳</div>กำลังดึงข้อมูล...</div>`;
      google.script.run.withSuccessHandler(function(response) {
        if (response && response.status === 'error') { 
            document.getElementById('statusTableContainer').innerHTML = `<div class="card"><p style="color:var(--danger); font-weight:bold;">❌ Error: ${response.message}</p></div>`; 
            if(response.message.includes('Session')) handleLogout();
        } 
        else if (response && response.status === 'empty') { allStatusData = []; applyWardFilter(); updateWardDashboard(); } 
        else if (response && response.status === 'success') { allStatusData = response.data; applyWardFilter(); updateWardDashboard(); } 
      }).withFailureHandler(function(err) { document.getElementById('statusTableContainer').innerHTML = `<div class="card"><p style="color:var(--danger); font-weight:bold;">❌ อินเทอร์เน็ตขัดข้อง</p></div>`; }).getWardData(getToken());
    }

    function applyWardFilter() {
      let selectedWard = document.getElementById('filterWard').value;
      let filteredData = allStatusData;
      if (selectedWard !== 'ALL') { filteredData = allStatusData.filter(r => r.Ward === selectedWard); }
      displayStatusCards(filteredData, selectedWard);
    }

    function displayStatusCards(data, selectedWardName) {
      if (!data || data.length === 0) {
        let msg = (selectedWardName && selectedWardName !== 'ALL') ? `ไม่มีเคสใน ${selectedWardName} ครับ 🎉` : `ไม่มีเคสในระบบ! 🎉`;
        document.getElementById('statusTableContainer').innerHTML = `<div class="card" style="text-align:center; padding: 40px 20px;"><div style="font-size: 40px; margin-bottom: 10px;">🎉</div><p style="font-size:18px; font-weight:bold; color:var(--success); margin:0;">${msg}</p></div>`; return;
      }
      
      let activeCases = data.filter(r => r.Status !== 'เรียบร้อย');
      
      let today = new Date();
      let todayD = today.getDate();
      let todayM = today.getMonth() + 1;
      let todayY = today.getFullYear();

      let completedCases = data.filter(r => {
        if (r.Status !== 'เรียบร้อย') return false;
        if (!r.Timestamp) return false;
        
        let datePart = String(r.Timestamp).split(' ')[0].replace(',', ''); 
        let parts = datePart.split('/');
        if (parts.length === 3) {
           let d = parseInt(parts[0], 10);
           let m = parseInt(parts[1], 10);
           let y = parseInt(parts[2], 10);
           if (d === todayD && m === todayM && (y === todayY || y === todayY + 543)) {
               return true;
           }
        }
        return false;
      });

      let html = '';

      if (activeCases.length > 0) {
        const wardOrder = { 'WARD7': 1, 'WARD8': 2, 'WARD9': 3, 'WARD10': 4, 'WARD16': 5, 'ICU': 6, 'CCU': 7, 'IICU': 8, 'NEURO UNITS': 9, 'VP-WARD5': 10, 'VP-WARD6': 11 };
        
        let wardsWithCases = [...new Set(activeCases.map(r => r.Ward))];
        wardsWithCases.sort((a, b) => (wardOrder[a] || 99) - (wardOrder[b] || 99));

        wardsWithCases.forEach(ward => {
          let wardCases = activeCases.filter(r => r.Ward === ward);
          
          html += `<div class="ward-section-title">🏥 ${ward} <span style="font-size: 13px; color: var(--secondary); font-weight: normal;">(${wardCases.length} เคส)</span></div>`;
          html += `<div class="dashboard-grid">`;
          
          wardCases.forEach(function(row) {
            let wardShort = row.Ward.replace('WARD', '').trim();
            let roomParts = String(row.Room).split('-');
            let roomBase = roomParts[0];
            let bedStr = roomParts.length > 1 ? `เตียง ${roomParts[1]}` : '';
            let displayTitle = `${wardShort}-${roomBase}`;

            let isWarning = row.Status === 'ต้องตามต่อ';
            let boxClass = isWarning ? 'compact-card status-warning' : 'compact-card';
            let badgeHtml = isWarning ? `<div class="cc-badge" style="background:#fef3c7; color:#d97706;">⚠️ ตามต่อ</div>` : `<div class="cc-badge" style="background:#e0f2fe; color:#0284c7;">⏳ รอตรวจ</div>`;

            let displayPatientName = escapeHtml(row.Name !== '-' ? row.Name : 'ไม่ระบุชื่อ');

            // ส่งเป็น ID เท่านั้น เพื่อป้องกันปัญหาเครื่องหมาย ' หรือ " ไปทำลายโครงสร้าง HTML
            html += `
            <div class="${boxClass}" onclick="openCaseDetailsById('${row.ID}')">
              <div class="cc-room">${escapeHtml(displayTitle)}</div>
              ${bedStr ? `<div class="cc-bed">${escapeHtml(bedStr)}</div>` : ''}
              <div class="cc-name" title="${displayPatientName}">${displayPatientName}</div>
              ${badgeHtml}
            </div>`;
          });
          html += `</div>`; 
        });
      } else {
        let msg = (selectedWardName && selectedWardName !== 'ALL') ? `เคลียร์เคส ${selectedWardName} หมดแล้ว!` : `เคลียร์เคสหมดแล้ว!`;
        html += `<div class="card" style="text-align:center; padding: 40px 20px;"><div style="font-size: 40px; margin-bottom: 10px;">🎉</div><p style="font-size:18px; font-weight:bold; color:var(--success); margin:0;">${msg}</p></div>`;
      }

      if (completedCases.length > 0) {
        html += `<h3 style="margin-top: 32px; margin-bottom: 16px; font-size: 16px; color: var(--success);">✅ เคสที่เสร็จแล้วของวันนี้ (${completedCases.length})</h3>`;
        html += `<div style="display:flex; flex-direction:column;">`;
        completedCases.forEach(function(row) {
          let shortMed = row.MedStatus.split('\n')[0]; 
          let badgeColor = (shortMed.includes('ไม่มีประวัติยา') || shortMed.includes('ไม่มียาประจำ')) ? '#ef4444' : 'var(--primary)';
          html += `<div class="completed-item"><div><div class="completed-room">ห้อง ${escapeHtml(row.Room)} <span class="completed-ward">${escapeHtml(row.Ward)}</span></div><div class="completed-meds" style="color: ${badgeColor};">💊 ${escapeHtml(shortMed)}</div></div><button class="btn-outline" style="padding: 6px 12px; font-size: 12px; border-radius: 8px; width:auto;" onclick="undoStatus('${row.ID}')">↺ ดึงกลับ</button></div>`;
        });
        html += `</div>`;
      }
      document.getElementById('statusTableContainer').innerHTML = html;
    }

    function closeCaseDetails() {
      document.getElementById('caseDetailsModal').style.display = 'none';
    }

    // ฟังก์ชันใหม่ สำหรับเปิดข้อมูลโดยใช้ ID หลีกเลี่ยง JSON Parse Error
    function openCaseDetailsById(id) {
      let row = allStatusData.find(r => r.ID === id);
      if(row) openCaseDetails(row);
    }

    function openEditModalById(id) {
      let row = allStatusData.find(r => r.ID === id);
      if (row) {
         closeCaseDetails(); 
         openEditModal(row);
      }
    }

    function openCaseDetails(row) {
      let admitInfo = row.AdmitDate !== '-' ? `<div style="font-size: 13px; color: var(--secondary); margin-top:4px;">🕒 Admit: ${formatAdmitDisplay(row.AdmitDate)}</div>` : '';
      
      let allergyHtml = '';
      if(row.Allergy && row.Allergy !== 'ไม่มี') {
        let items = row.Allergy.split(',');
        items.forEach(it => { allergyHtml += `<div class="pc-allergy danger" style="margin-bottom:4px; display:inline-block; width:auto; margin-right:4px;">⚠️ แพ้: ${escapeHtml(it.trim())}</div>`; });
      } else { allergyHtml = `<div class="pc-allergy safe">✅ ไม่มีประวัติแพ้</div>`; }

      let displayMed = escapeHtml(row.MedStatus).replace(new RegExp('\\n', 'g'), '<br>');
      let medColor = (row.MedStatus.includes('ไม่มีประวัติยา') || row.MedStatus.includes('ไม่มีการใช้ยาประจำ')) ? '#ef4444' : 'var(--primary)';
      let medHtml = `<div class="pc-meds" style="margin-top: 10px;">💊 ข้อมูลยา: <div style="color: ${medColor}; font-weight: 500; font-size: 14px; margin-top:4px; padding-left:10px; border-left: 2px solid ${medColor};">${displayMed}</div></div>`;
      
      if (row.ImageIDs && row.ImageIDs.trim() !== '') {
        let ids = row.ImageIDs.split(','); medHtml += `<div class="pc-photos" style="margin-top:8px;">`;
        ids.forEach((id, idx) => { medHtml += `<a href="https://drive.google.com/file/d/${id}/view" target="_blank" style="padding: 6px 12px; background: #e0f2fe; color: #0284c7; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; border: 1px solid #bae6fd; margin-right:4px; display:inline-block;">📄 รูปที่ ${idx+1}</a>`; });
        medHtml += `</div>`;
      }

      let html = `
      <div class="patient-card" style="box-shadow:none; padding:0; border:none; margin-bottom:0;">
        <div class="pc-header">
          <div class="pc-room">ห้อง ${escapeHtml(row.Room)} <span style="font-size: 14px; color: var(--secondary); font-weight: normal;">(HN: ${escapeHtml(row.HN || '-')})</span></div>
          <div class="pc-ward">🏥 ${escapeHtml(row.Ward)}</div>
        </div>
        <div class="pc-info">
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 4px; color: #334155;">👤 ${escapeHtml(row.Name || 'ไม่ระบุชื่อ')}</div>
          ${admitInfo}
          <div style="margin-top: 12px;">${allergyHtml}</div>
          ${medHtml}
          <div style="font-size: 12px; color: var(--secondary); margin-top: 12px; font-weight: 500;">📝 บันทึกประวัติโดย: ${escapeHtml(row.RecordedBy || '-')}</div>
        </div>
        <div class="pc-actions">
          <div style="display:flex; justify-content:space-between; align-items:center;">
              <label style="font-size: 14px; color: var(--secondary); margin-bottom: 0;">จัดการสถานะ:</label>
              <button class="btn-outline" style="padding: 4px 8px; font-size: 12px; width:auto;" onclick="openEditModalById('${row.ID}')">✏️ แก้ไขข้อมูล</button>
          </div>
          <select id="status-${row.ID}" onchange="checkFollowUp('${row.ID}')" style="margin-bottom: 0; padding: 12px; font-weight: 500;">
            <option value="ยังไม่ได้ตรวจสอบ" ${row.Status=='ยังไม่ได้ตรวจสอบ'?'selected':''}>⏳ ยังไม่ได้ตรวจสอบ</option>
            <option value="เรียบร้อย" ${row.Status=='เรียบร้อย'?'selected':''}>✅ เรียบร้อย</option>
            <option value="ต้องตามต่อ" ${row.Status=='ต้องตามต่อ'?'selected':''}>⚠️ ต้องตามต่อ</option>
          </select>
          <div id="reason-div-${row.ID}" class="${row.Status=='ต้องตามต่อ'?'':'hidden'}">
            <select id="reason-${row.ID}" style="margin-top:8px; margin-bottom: 0; padding: 12px;" onchange="checkOtherReason('${row.ID}')">
              <option value="ยังทำไม่เสร็จ" ${row.FollowUpReason=='ยังทำไม่เสร็จ'?'selected':''}>ยังทำไม่เสร็จ</option>
              <option value="ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด" ${row.FollowUpReason=='ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด'?'selected':''}>ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด</option>
              <option value="รอการแก้ไข" ${row.FollowUpReason=='รอการแก้ไข'?'selected':''}>รอการแก้ไข</option>
              <option value="อื่นๆ" ${row.FollowUpReason && !['ยังทำไม่เสร็จ','ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด','รอการแก้ไข'].includes(row.FollowUpReason) ? 'selected':''}>อื่นๆ (ระบุ)</option>
            </select>
            <input type="text" id="other-reason-${row.ID}" class="${row.FollowUpReason && !['ยังทำไม่เสร็จ','ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด','รอการแก้ไข'].includes(row.FollowUpReason) ? '':'hidden'}" style="margin-top:8px; padding: 12px; margin-bottom: 0;" placeholder="ระบุเหตุผล" value="${row.FollowUpReason && !['ยังทำไม่เสร็จ','ผู้ป่วยยังไม่ขึ้นมาที่วอร์ด','รอการแก้ไข'].includes(row.FollowUpReason) ? escapeHtml(row.FollowUpReason) : ''}">
          </div>
          <button class="btn-primary pc-save-btn" onclick="saveStatus('${row.ID}', this)">💾 บันทึกสถานะ</button>
        </div>
      </div>`;
      
      document.getElementById('caseDetailsContent').innerHTML = html;
      document.getElementById('caseDetailsModal').style.display = 'flex';
    }

    function openEditModal(rowData) {
      document.getElementById('editRowId').value = rowData.ID;
      document.getElementById('editWard').value = rowData.Ward;
      
      let roomParts = String(rowData.Room).split('-');
      document.getElementById('editRoom').value = roomParts[0] || '';
      document.getElementById('editBed').value = roomParts[1] || '';

      document.getElementById('editHN').value = rowData.HN;
      document.getElementById('editName').value = rowData.Name;
      document.getElementById('editAllergy').value = rowData.Allergy;
      document.getElementById('editOldMeds').value = rowData.MedStatus;
      
      editMedGroups = [];
      renderEditSavedGroups();
      
      document.getElementById('editNewPhoto').value = "";
      document.getElementById('editModal').style.display = 'flex';
    }

    async function saveEditedData() {
      let id = document.getElementById('editRowId').value;
      let roomBase = document.getElementById('editRoom').value;
      let bed = document.getElementById('editBed').value;
      let room = bed ? `${roomBase}-${bed}` : roomBase;

      let hn = document.getElementById('editHN').value;
      let name = document.getElementById('editName').value;
      let allergy = document.getElementById('editAllergy').value;
      let editedOldMeds = document.getElementById('editOldMeds').value.trim();
      
      let newMedStatusArray = [];
      for (let g of editMedGroups) {
         let dStr = g.date === "-" ? "ไม่ระบุ" : g.date.split('-').reverse().join('/');
         let block = `📅 วันที่: ${dStr}\n`;
         g.meds.forEach((m, i) => block += ` ${i+1}. ${m.name} [${m.sig}]\n`);
         if (g.images.length > 0) block += ` 📸 มีแนบรูป ${g.images.length} ใบ\n`;
         newMedStatusArray.push(block.trim());
      }
      
      let formattedNewMeds = newMedStatusArray.join('\n\n');
      let finalCombinedMedStatus = editedOldMeds;
      
      if (formattedNewMeds !== "") {
          if (finalCombinedMedStatus === "" || finalCombinedMedStatus === "ยังไม่มีข้อมูลยา") {
              finalCombinedMedStatus = formattedNewMeds;
          } else {
              finalCombinedMedStatus += "\n\n" + formattedNewMeds;
          }
      }

      let normalFiles = Array.from(document.getElementById('editNewPhoto').files);
      let allFilesToProcess = [...normalFiles];
      for(let g of editMedGroups) {
          for(let f of g.images) {
              allFilesToProcess.push(f);
          }
      }
      
      let base64Images = [];
      for (let i = 0; i < allFilesToProcess.length; i++) {
        let base64 = await compressImage(allFilesToProcess[i]);
        base64Images.push({ mimeType: 'image/jpeg', base64: base64.split(',')[1] });
      }

      let payload = {
        data: {
          id: id, ward: document.getElementById('editWard').value, room: room, hn: hn, name: name, allergy: allergy,
          medStatus: finalCombinedMedStatus, 
          newImages: base64Images
        },
        token: getToken()
      };

      document.querySelector('#editModal .btn-success').innerText = "⏳ กำลังบันทึก...";
      document.querySelector('#editModal .btn-success').disabled = true;

      google.script.run.withSuccessHandler(function(res) {
        document.getElementById('editModal').style.display = 'none';
        document.querySelector('#editModal .btn-success').innerText = "💾 บันทึกการแก้ไข";
        document.querySelector('#editModal .btn-success').disabled = false;
        if(res.status === 'success') { showToast('✅ แก้ไขข้อมูลสำเร็จ'); loadWardStatus(); }
        else { 
            alert(res.message); 
            if(res.message.includes('Session')) handleLogout();
        }
      }).withFailureHandler(function(err) {
        document.querySelector('#editModal .btn-success').innerText = "💾 บันทึกการแก้ไข";
        document.querySelector('#editModal .btn-success').disabled = false;
        alert("⚠️ สัญญาณอินเทอร์เน็ตขัดข้อง กรุณากดปุ่มบันทึกใหม่อีกครั้งครับ");
      }).updatePatientData(payload);
    }

    function checkFollowUp(id) { let s = document.getElementById('status-'+id).value; let r = document.getElementById('reason-div-'+id); if(s==='ต้องตามต่อ'){r.classList.remove('hidden');}else{r.classList.add('hidden');} }
    function checkOtherReason(id) { let r = document.getElementById('reason-'+id).value; if(r==='อื่นๆ'){document.getElementById('other-reason-'+id).classList.remove('hidden');}else{document.getElementById('other-reason-'+id).classList.add('hidden');} }

    function saveStatus(id, btnElement) {
      let status = document.getElementById('status-'+id).value; 
      let reason = "";
      if (status === 'ต้องตามต่อ') { 
        reason = document.getElementById('reason-'+id).value; 
        if (reason === 'อื่นๆ') { 
          reason = document.getElementById('other-reason-'+id).value; 
          if(!reason) return alert('กรุณาระบุเหตุผลอื่นๆ ด้วยครับ'); 
        } 
      }

      let rowIndex = allStatusData.findIndex(r => r.ID === id);
      if (rowIndex > -1) {
        let oldStatus = allStatusData[rowIndex].Status;
        let oldReason = allStatusData[rowIndex].FollowUpReason;
        
        allStatusData[rowIndex].Status = status;
        allStatusData[rowIndex].FollowUpReason = reason;

        closeCaseDetails();
        applyWardFilter(); 
        updateWardDashboard(); 
        
        showToast("กำลังซิงค์ข้อมูลพื้นหลัง... ⏳");
        executeStatusSync(id, status, reason, oldStatus, oldReason, 1);
      }
    }

    function undoStatus(id) { 
      let rowIndex = allStatusData.findIndex(r => r.ID === id);
      if (rowIndex > -1) {
        let oldStatus = allStatusData[rowIndex].Status;
        let oldReason = allStatusData[rowIndex].FollowUpReason;

        allStatusData[rowIndex].Status = 'ยังไม่ได้ตรวจสอบ';
        allStatusData[rowIndex].FollowUpReason = '';

        applyWardFilter();
        updateWardDashboard();
        showToast("กำลังดึงเคสกลับมา... ⏳");

        executeStatusSync(id, 'ยังไม่ได้ตรวจสอบ', '', oldStatus, oldReason, 1);
      }
    }

    function executeStatusSync(id, newStatus, newReason, oldStatus, oldReason, attemptCount) {
      let token = getToken();
      google.script.run.withSuccessHandler(function(res) {
        if (res && res.includes('Error')) {
           alert('⚠️ ไม่สามารถอัปเดตได้: Session ขัดข้อง กรุณาล็อกอินใหม่');
           rollbackStatus(id, oldStatus, oldReason);
           handleLogout(); 
        } else {
           showToast("✅ ซิงค์สถานะสำเร็จ");
        }
      }).withFailureHandler(function(err) {
        if (attemptCount < 3) {
           showToast(`⚠️ สัญญาณไม่เสถียร กำลังลองส่งใหม่ (ครั้งที่ ${attemptCount}/3)...`);
           setTimeout(function() {
              executeStatusSync(id, newStatus, newReason, oldStatus, oldReason, attemptCount + 1);
           }, 3000); 
        } else {
           alert("⚠️ การเชื่อมต่อขัดข้อง: ส่งข้อมูล 3 ครั้งไม่สำเร็จ ระบบจะดึงสถานะเดิมกลับมาให้ครับ");
           rollbackStatus(id, oldStatus, oldReason);
        }
      }).updateStatus({id: id, status: newStatus, reason: newReason, token: token});
    }

    function rollbackStatus(id, oldStatus, oldReason) {
      let rowIndex = allStatusData.findIndex(r => r.ID === id);
      if (rowIndex > -1) {
         allStatusData[rowIndex].Status = oldStatus;
         allStatusData[rowIndex].FollowUpReason = oldReason;
         applyWardFilter();
         updateWardDashboard();
      }
    }
    
    function getSummary() { 
        let btn = document.getElementById('btn-summary'); let originalText = btn.innerHTML; btn.innerHTML = '⏳ รอสักครู่...'; btn.disabled = true; 
        google.script.run.withSuccessHandler(function(text) { 
            btn.innerHTML = originalText; btn.disabled = false; 
            if(text.includes("เซสชันหมดอายุ")) { alert(text); handleLogout(); return; }
            document.getElementById('summaryText').value = text; document.getElementById('summaryModal').style.display = 'flex'; 
        }).generateSummaryReport(getToken()); 
    }
    
    function closeModal() { document.getElementById('summaryModal').style.display = 'none'; }
    function copySummary() { const copyText = document.getElementById('summaryText'); copyText.select(); copyText.setSelectionRange(0, 99999); navigator.clipboard.writeText(copyText.value).then(function() { alert("✅ คัดลอกข้อความเรียบร้อยแล้ว!"); closeModal(); }).catch(function(err) { alert("⚠️ เกิดข้อผิดพลาด กรุณากดคัดลอกเองครับ"); }); }
