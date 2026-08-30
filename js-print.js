function openPrintModal() {
      if (allStatusData.length === 0) { alert("กำลังโหลดข้อมูล หรือยังไม่มีข้อมูลเคสในระบบครับ"); return; }
      
      let activeCases = allStatusData.filter(r => r.Status !== 'เรียบร้อย');
      if (activeCases.length === 0) { alert("ไม่มีเคสค้างตรวจในระบบแล้วครับ 🎉"); return; }

      let wardsWithCases = [...new Set(activeCases.map(r => r.Ward))];
      
      const wardOrder = { 'WARD7': 1, 'WARD8': 2, 'WARD9': 3, 'WARD10': 4, 'WARD16': 5, 'ICU': 6, 'CCU': 7, 'IICU': 8, 'NEURO UNITS': 9, 'VP-WARD5': 10, 'VP-WARD6': 11 };
      wardsWithCases.sort((a, b) => (wardOrder[a] || 99) - (wardOrder[b] || 99));

      let container = document.getElementById('printWardCheckboxContainer');
      let html = '';
      wardsWithCases.forEach(w => {
        let count = activeCases.filter(r => r.Ward === w).length;
        html += `<label style="display: flex; align-items: center; gap: 8px; background: #f8fafc; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); cursor: pointer; margin: 0; font-weight: normal; font-size: 14px;">
                   <input type="checkbox" class="print-ward-cb" value="${escapeHtml(w)}" checked style="width: 18px; height: 18px; margin: 0;">
                   <span style="font-weight: 600;">${escapeHtml(w)}</span> <span style="font-size: 12px; color: var(--danger);">(${count} เคส)</span>
                 </label>`;
      });
      container.innerHTML = html;
      document.getElementById('printModal').style.display = 'flex';
    }

    function togglePrintWards(checkStatus) {
      document.querySelectorAll('.print-ward-cb').forEach(cb => cb.checked = checkStatus);
    }

    function executePrint() {
      let selectedWards = Array.from(document.querySelectorAll('.print-ward-cb:checked')).map(cb => cb.value);
      if (selectedWards.length === 0) { alert("⚠️ กรุณาเลือกอย่างน้อย 1 วอร์ดครับ"); return; }

      let activeCases = allStatusData.filter(r => r.Status !== 'เรียบร้อย' && selectedWards.includes(r.Ward));
      
      let imageIdsToFetch = [];
      let collectedImages = [];
      
      activeCases.forEach(r => {
         if (r.ImageIDs && r.ImageIDs.trim() !== '') {
             let ids = r.ImageIDs.split(',');
             ids.forEach(id => { if(id.trim() !== '') imageIdsToFetch.push(id.trim()); });
             collectedImages.push({ ward: r.Ward, room: r.Room, name: r.Name !== '-' ? r.Name : 'ไม่ระบุชื่อ', ids: ids.filter(i => i.trim() !== '') });
         }
      });
      
      let confirmBtn = document.getElementById('btn-confirm-print');
      let originalText = confirmBtn.innerHTML;
      
      if (imageIdsToFetch.length > 0) {
          confirmBtn.innerHTML = "⏳ กำลังดึงรูปจากระบบ... (รอสักครู่)";
          confirmBtn.disabled = true;
          
          google.script.run.withSuccessHandler(function(base64Map) {
              confirmBtn.innerHTML = originalText; confirmBtn.disabled = false;
              document.getElementById('printModal').style.display = 'none'; 
              
              if (base64Map.status === 'error') return handleLogout();
              generatePrintHTML(activeCases, collectedImages, base64Map.data); 
          }).withFailureHandler(function(err) {
              confirmBtn.innerHTML = originalText; confirmBtn.disabled = false;
              document.getElementById('printModal').style.display = 'none'; 
              
              alert("⚠️ เกิดข้อผิดพลาดในการโหลดรูปลงระบบพิมพ์ (ระบบจะข้ามรูปถ่ายให้อัตโนมัติ)");
              generatePrintHTML(activeCases, collectedImages, {});
          }).getImagesBase64ForPrint({ids: imageIdsToFetch, token: getToken()});
      } else {
          document.getElementById('printModal').style.display = 'none'; 
          generatePrintHTML(activeCases, [], {});
      }
    }

    function generatePrintHTML(activeCases, collectedImages, base64Map) {
      let dateRangeText = "ไม่มีข้อมูลวันที่";
      let validDates = activeCases.map(r => r.AdmitDate).filter(d => d && d !== '-');
      
      if (validDates.length > 0) {
        let parsedDates = validDates.map(d => new Date(d)).filter(d => !isNaN(d.getTime()));
        if(parsedDates.length > 0) {
            parsedDates.sort((a, b) => a.getTime() - b.getTime());
            let formatD = (dObj) => String(dObj.getDate()).padStart(2, '0') + "/" + String(dObj.getMonth() + 1).padStart(2, '0') + "/" + dObj.getFullYear();
            let formatT = (dObj) => String(dObj.getHours()).padStart(2, '0') + ":" + String(dObj.getMinutes()).padStart(2, '0') + " น.";
            dateRangeText = `${formatD(parsedDates[0])} - ${formatD(parsedDates[parsedDates.length - 1])} (${formatT(parsedDates[parsedDates.length - 1])})`;
        }
      }
      
      let allWardsOrder = ['WARD7', 'WARD8', 'WARD9', 'WARD10', 'WARD16', 'ICU', 'CCU', 'IICU', 'NEURO UNITS', 'VP-WARD5', 'VP-WARD6'];
      let html = `<div style="padding: 10px; color: #000;">`;
      
      html += `<div style="text-align:center; margin-bottom: 15px;">
                 <h2 style="margin:0; font-size: 20px; color: #000;">📋 รายชื่อผู้ป่วยค้างตรวจ MedRec (Admit: ${dateRangeText})</h2>
               </div>`;
      
      html += buildPrintTable(activeCases, allWardsOrder);
      
      if (collectedImages.length > 0) {
          let flatImages = [];
          collectedImages.forEach(item => {
              item.ids.forEach((id, idx) => {
                  flatImages.push({
                      src: base64Map[id] || '', id: id, name: item.name, ward: item.ward, room: item.room, idx: idx + 1, total: item.ids.length
                  });
              });
          });

          for (let i = 0; i < flatImages.length; i += 4) {
              html += `<div class="page-break"></div>`;
              html += `<div style="text-align:center; margin-bottom: 10px;">
                         <h2 style="margin:0; font-size: 16px; color: #000;">📸 เอกสารเพิ่มเติม: รูปถ่ายรายการยาผู้ป่วย (ชุดที่ ${Math.floor(i/4) + 1})</h2>
                       </div>`;
              html += `<div style="display: flex; flex-direction: column; width: 100%;">`;
              
              let chunk = flatImages.slice(i, i + 4);
              chunk.forEach(img => {
                  let imgTag = img.src ? `<img src="${img.src}" alt="รูปยา" crossorigin="anonymous" style="max-width:100%; height:46mm; object-fit:contain; margin:0 auto; display:block;">` 
                                       : `<div style="height:46mm; display:flex; align-items:center; justify-content:center; border:1px solid #ccc; background:#f9f9f9; color:red; font-size:12px;">รูปไม่สมบูรณ์หรือไม่พบไฟล์รหัส: ${escapeHtml(img.id)}</div>`;
                  
                  html += `<div class="print-image-card" style="width: 100%; height: 60mm; border: 1px solid #000; padding: 5px; text-align: center; margin-bottom: 4mm; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between;">
                             ${imgTag}
                             <div style="font-size: 12px; border-top: 1px dashed #000; padding-top: 4px; line-height: 1.2; text-align: left; padding-left: 5px;">
                               <strong>ห้อง: ${escapeHtml(img.room)}</strong> | ผู้ป่วย: <span style="color:#000;">${escapeHtml(img.name)}</span> | <span style="font-size:11px;">วอร์ด: ${escapeHtml(img.ward)} (รูปที่ ${img.idx}/${img.total})</span>
                             </div>
                           </div>`;
              });
              html += `</div>`;
          }
      }
      
      html += `</div>`;
      document.getElementById('print-section').innerHTML = html;
      
      setTimeout(() => { window.print(); }, 600);
    }

    function buildPrintTable(data, wards) {
      let html = `<table class="print-table">
                    <thead>
                      <tr>
                        <th style="width: 8%; text-align:center;">ห้อง</th>
                        <th style="width: 11%; text-align:center;">HN</th>
                        <th style="width: 16%;">ชื่อ-สกุล</th>
                        <th style="width: 15%;">ประวัติแพ้</th>
                        <th style="width: 30%;">รายการยา</th>
                        <th style="width: 10%; text-align:center;">สถานะ</th>
                        <th style="width: 10%;">หมายเหตุ</th>
                      </tr>
                    </thead>
                    <tbody>`;
      
      let hasData = false;
      wards.forEach(w => {
        let wData = data.filter(r => r.Ward === w);
        if(wData.length > 0) {
          hasData = true;
          html += `<tr class="ward-header-row">
                     <td colspan="7" style="font-weight: bold; text-align: left; padding-left: 12px; border-bottom: 2px solid #000; border-top: 2px solid #000; color: #000; background-color: #fff !important; font-size: 14px;">🏥 ${w}</td>
                   </tr>`;
                   
          wData.sort((a, b) => String(a.Room).localeCompare(String(b.Room), undefined, {numeric: true, sensitivity: 'base'}));
          
          wData.forEach(r => {
            let statusText = r.Status === 'ต้องตามต่อ' ? `⚠️ ตามต่อ<br><span style="font-size:11px;">(${escapeHtml(r.FollowUpReason || '-')})</span>` : `⏳ รอตรวจ`;
            let allergyText = (r.Allergy && r.Allergy !== 'ไม่มี') ? `<strong style="color:#000;">${escapeHtml(r.Allergy)}</strong>` : `-`;
            let medText = r.MedStatus ? escapeHtml(r.MedStatus).replace(new RegExp('\\n', 'g'), '<br>') : '-';
            
            if (r.ImageIDs && r.ImageIDs.trim() !== '') {
                medText += `<br><span style="font-weight:bold; color:#000; font-size:11px;">[ 📸 มีรูปยาแนบ ท้ายเอกสาร ]</span>`;
            }

            html += `<tr>
                       <td style="text-align:center;">${escapeHtml(r.Room)}</td>
                       <td style="text-align:center;">${r.HN !== '-' ? escapeHtml(r.HN) : ''}</td>
                       <td>${r.Name !== '-' ? escapeHtml(r.Name) : ''}</td>
                       <td>${allergyText}</td>
                       <td style="font-size: 11px; line-height: 1.3;">${medText}</td>
                       <td style="text-align:center;">${statusText}</td>
                       <td></td> </tr>`;
          });
        }
      });
      
      if(!hasData) { html += `<tr><td colspan="7" style="text-align:center; padding: 16px;">-- ไม่มีเคสค้างตรวจในกลุ่มวอร์ดนี้ --</td></tr>`; }
      html += `</tbody></table>`;
      return html;
    }
