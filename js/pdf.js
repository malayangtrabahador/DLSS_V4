// pdf.js – New Module: Pure-browser PDF Staking Report
// Uses canvas → dataURL → assembled into a multi-page PDF byte stream

const PDF_PAGE_W = 595, PDF_PAGE_H = 842; // A4 at 72dpi
const PDF_MARGIN = 50;
const PDF_CONTENT_W = PDF_PAGE_W - PDF_MARGIN*2;

function renderPDFPage() {
  const container = document.getElementById('pdfContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24" stroke="var(--teal-400)" fill="none" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>
      <div class="empty-title">No project selected</div>
    </div>`;
    return;
  }
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          PDF Staking Report
        </div>
      </div>
      <div class="card-body">
        <div class="form-label">Report Sections</div>
        <div style="display:flex;flex-direction:column;gap:9px;margin-bottom:16px">
          ${[
            ['pdfCover',    'Cover Page & Project Info', true],
            ['pdfMap',      'Route Map (Sketch)',        true],
            ['pdfPoles',    'Pole Schedule',             true],
            ['pdfSpans',    'Span Report',               true],
            ['pdfAngles',   'Angle & Deflection Report', true],
            ['pdfGuys',     'Guying Report',             true],
            ['pdfBOM',      'Bill of Materials (BOM)',   true],
          ].map(([id,label,chk])=>`
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
              <input type="checkbox" id="${id}" ${chk?'checked':''} style="width:15px;height:15px;accent-color:var(--teal-600)">
              <span class="text-sm">${label}</span>
            </label>`).join('')}
        </div>
        <button class="btn btn-primary btn-block" onclick="generatePDF()" id="pdfGenBtn">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Generate &amp; Download PDF
        </button>
        <div style="margin-top:12px;padding:10px 12px;background:var(--teal-50);border-radius:var(--radius-sm);font-size:12px;color:var(--teal-800);line-height:1.6">
          <strong>Note:</strong> The PDF is generated entirely in the browser — no internet required.<br>
          Open in any PDF viewer or print directly from your phone.
        </div>
      </div>
    </div>
    <div style="height:80px"></div>`;
}

async function generatePDF() {
  const btn = document.getElementById('pdfGenBtn');
  btn.textContent = 'Generating…'; btn.disabled = true;
  try {
    const routeData = await getAllRoutesWithPoles(activeProject.id);
    const pages = [];

    if (document.getElementById('pdfCover')?.checked)   pages.push(...buildCoverPage());
    if (document.getElementById('pdfMap')?.checked)      pages.push(...await buildMapPage(routeData));
    if (document.getElementById('pdfPoles')?.checked)    pages.push(...buildPoleSchedule(routeData));
    if (document.getElementById('pdfSpans')?.checked)    pages.push(...buildSpanReport(routeData));
    if (document.getElementById('pdfAngles')?.checked)   pages.push(...buildAngleReport(routeData));
    if (document.getElementById('pdfGuys')?.checked)     pages.push(...buildGuyingReport(routeData));
    if (document.getElementById('pdfBOM')?.checked)      pages.push(...buildBOMReport(routeData));

    const pdfBytes = assemblePDF(pages);
    const fname = (activeProject.projectName||'DLSS').replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_-]/g,'')+'_Staking_Report.pdf';
    triggerDownload(new Blob([pdfBytes],{type:'application/pdf'}), fname);
    showToast('PDF downloaded!');
  } catch(e) {
    console.error(e); showToast('PDF error: '+e.message);
  }
  btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Generate &amp; Download PDF`;
  btn.disabled = false;
}

// ── Page builder helpers ─────────────────────────────────────────────────────
// Each builder returns array of { canvas } objects (one per page)

function makeCanvas(w=PDF_PAGE_W, h=PDF_PAGE_H) {
  const c = document.createElement('canvas');
  c.width = w*2; c.height = h*2; // 2x for sharpness
  const ctx = c.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h);
  return { c, ctx, w, h };
}

function drawPageHeader(ctx, title, pageNum, totalPages) {
  // LEYECO IV green header bar
  ctx.fillStyle='#0F6E56'; ctx.fillRect(0,0,PDF_PAGE_W,36);
  ctx.fillStyle='#fff'; ctx.font='bold 13px Arial,sans-serif'; ctx.textAlign='left';
  ctx.fillText('LEYECO IV – DLSS',PDF_MARGIN,23);
  ctx.font='11px Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillText(title,PDF_PAGE_W/2,23);
  ctx.textAlign='right';
  ctx.fillText(`Page ${pageNum}`,PDF_PAGE_W-PDF_MARGIN,23);
  ctx.fillStyle='#1D9E75'; ctx.fillRect(0,36,PDF_PAGE_W,2);
}

function drawPageFooter(ctx, proj) {
  const y = PDF_PAGE_H-26;
  ctx.fillStyle='#e8e8e8'; ctx.fillRect(0,y-4,PDF_PAGE_W,1);
  ctx.fillStyle='#888'; ctx.font='9px Arial,sans-serif'; ctx.textAlign='left';
  ctx.fillText(`Project: ${proj.projectName}  |  Feeder: ${proj.feeder||'—'}  |  Engineer: ${proj.engineer||'—'}`,PDF_MARGIN,y+8);
  ctx.textAlign='right';
  ctx.fillText(new Date().toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'}),PDF_PAGE_W-PDF_MARGIN,y+8);
}

function buildCoverPage() {
  const {c,ctx,w,h} = makeCanvas();
  const proj = activeProject;
  // Header band
  ctx.fillStyle='#0F6E56'; ctx.fillRect(0,0,w,120);
  ctx.fillStyle='#fff'; ctx.font='bold 28px Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillText('DISTRIBUTION LINE SURVEY',w/2,52);
  ctx.fillText('& STAKING REPORT',w/2,85);
  ctx.font='13px Arial,sans-serif'; ctx.fillStyle='rgba(255,255,255,0.8)';
  ctx.fillText('DLSS v2.0 – LEYECO IV',w/2,108);

  // Cooperative logo placeholder
  ctx.fillStyle='#0F6E56'; ctx.beginPath(); ctx.arc(w/2,210,55,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 18px Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillText('LEYECO IV',w/2,205); ctx.font='10px Arial,sans-serif'; ctx.fillText('ELECTRIC COOPERATIVE',w/2,222);

  // Project info box
  ctx.fillStyle='#f5f5f5'; ctx.beginPath(); ctx.roundRect(PDF_MARGIN,280,PDF_CONTENT_W,220,8); ctx.fill();
  ctx.strokeStyle='#0F6E56'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(PDF_MARGIN,280,PDF_CONTENT_W,220,8); ctx.stroke();

  const fields = [
    ['PROJECT NAME', proj.projectName],
    ['PROJECT NO.', proj.projectNo||'—'],
    ['FEEDER', proj.feeder||'—'],
    ['BARANGAY', proj.barangay||'—'],
    ['MUNICIPALITY', proj.municipality||'—'],
    ['ENGINEER', proj.engineer||'—'],
    ['DATE SURVEYED', proj.dateSurveyed||'—'],
    ['DOCUMENT DATE', new Date().toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})],
  ];
  fields.forEach(([label, val], i) => {
    const row = 300 + i*25;
    ctx.fillStyle='#5F5E5A'; ctx.font='9px Arial,sans-serif'; ctx.textAlign='left';
    ctx.fillText(label, PDF_MARGIN+16, row+2);
    ctx.fillStyle='#1a1a1a'; ctx.font='bold 12px Arial,sans-serif';
    ctx.fillText(val||'—', PDF_MARGIN+150, row+2);
    if(i<fields.length-1){ ctx.fillStyle='#e0e0e0'; ctx.fillRect(PDF_MARGIN+8,row+10,PDF_CONTENT_W-16,1); }
  });

  drawPageFooter(ctx, proj);
  return [{c}];
}

async function buildMapPage(routeData) {
  const {c,ctx,w,h} = makeCanvas();
  drawPageHeader(ctx,'Route Map & Staking Sketch',1,1);
  drawPageFooter(ctx, activeProject);

  // Draw sketch into this canvas section
  const sketchH = h-120;
  const offscreen = document.createElement('canvas');
  offscreen.width  = PDF_CONTENT_W*2; offscreen.height = sketchH*2;
  const octx = offscreen.getContext('2d'); octx.scale(2,2);
  octx.fillStyle='#fff'; octx.fillRect(0,0,PDF_CONTENT_W,sketchH);

  const allPoles = routeData.flatMap(rd => rd.analysis ? rd.analysis.poles : []);
  if (allPoles.length >= 2) {
    const MARGIN=40, POLE_R=5, GUY_LEN=20;
    const lats=allPoles.map(p=>p.latitude), lngs=allPoles.map(p=>p.longitude);
    const minLat=Math.min(...lats),maxLat=Math.max(...lats),minLng=Math.min(...lngs),maxLng=Math.max(...lngs);
    const dLat=maxLat-minLat||0.0001, dLng=maxLng-minLng||0.0001;
    const cosLat=Math.cos(((minLat+maxLat)/2)*Math.PI/180);
    const dLngM=dLng*cosLat, aspect=dLat/dLngM;
    const drawW=PDF_CONTENT_W-MARGIN*2, drawH=Math.min(drawW*aspect, sketchH-MARGIN*2);
    const toXY=(lat,lng)=>({x:MARGIN+((lng-minLng)/dLng)*drawW, y:MARGIN+(1-(lat-minLat)/dLat)*drawH});
    const ROUTE_COLORS=['#0F6E56','#185FA5','#BA7517','#639922'];
    routeData.forEach(({route,analysis},ri)=>{
      if(!analysis||analysis.poles.length<2) return;
      const {poles,spans,poleData}=analysis;
      const pts=poles.map(p=>({...toXY(p.latitude,p.longitude),pole:p}));
      const lc=ROUTE_COLORS[ri%ROUTE_COLORS.length];
      octx.strokeStyle=lc; octx.lineWidth=1.5; octx.lineJoin='round';
      octx.setLineDash(route.routeType==='Main Line'?[]:[5,3]);
      octx.beginPath(); pts.forEach((pt,i)=>i===0?octx.moveTo(pt.x,pt.y):octx.lineTo(pt.x,pt.y)); octx.stroke();
      octx.setLineDash([]);
      octx.font='8px Arial,sans-serif'; octx.textAlign='center'; octx.fillStyle=lc;
      spans.forEach(s=>{
        const p1=pts[s.fromIdx],p2=pts[s.toIdx];
        const mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2,dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.sqrt(dx*dx+dy*dy)||1;
        const ox=mx+(-dy/len)*12,oy=my+(dx/len)*12;
        octx.fillText(s.dist.toFixed(0)+'m',ox,oy+3);
      });
      const PCLR={Tangent:lc,Angle:'#BA7517','Dead-end':'#E24B4A',Transformer:'#639922',Tapping:'#185FA5',Riser:'#5F5E5A'};
      pts.forEach((pt,i)=>{
        const pd=poleData[i];
        const clr=PCLR[pd.pole.poleType]||lc;
        octx.beginPath(); octx.arc(pt.x,pt.y,POLE_R,0,Math.PI*2);
        octx.fillStyle=clr; octx.fill(); octx.strokeStyle='#fff'; octx.lineWidth=1; octx.stroke();
        octx.font='bold 7px Arial,sans-serif'; octx.textAlign='center'; octx.fillStyle=clr;
        const ly=(i%2===0)?pt.y-POLE_R-5:pt.y+POLE_R+10;
        octx.fillText(pt.pole.poleNo,pt.x,ly);
        if(pd.needsGuy&&pd.autoBearing!==null){
          const br=pd.autoBearing*Math.PI/180;
          const ex=pt.x+Math.sin(br)*GUY_LEN, ey=pt.y-Math.cos(br)*GUY_LEN;
          octx.setLineDash([3,2]); octx.strokeStyle='#E24B4A'; octx.lineWidth=1;
          octx.beginPath(); octx.moveTo(pt.x,pt.y); octx.lineTo(ex,ey); octx.stroke();
          octx.setLineDash([]);
        }
      });
    });
    ctx.drawImage(offscreen, PDF_MARGIN*2, 76, PDF_CONTENT_W, sketchH);
  }
  return [{c}];
}

function buildPoleSchedule(routeData) {
  const pages=[];
  let {c,ctx,w,h}=makeCanvas(); let y=52; let pageNum=1;
  drawPageHeader(ctx,'Pole Schedule',pageNum++,99);

  const newPage=()=>{
    drawPageFooter(ctx,activeProject); pages.push({c});
    ({c,ctx,w,h}=makeCanvas()); y=52;
    drawPageHeader(ctx,'Pole Schedule (cont.)',pageNum++,99);
  };

  const cols=[60,60,80,80,90,80,60,80];
  const headers=['Pole No','Type','Class','Height','Material','Status','Elev(m)','Remarks'];
  const drawRow=(row,isHeader)=>{
    if(y>h-50) newPage();
    ctx.fillStyle=isHeader?'#0F6E56':y%2===0?'#f8f8f8':'#fff';
    ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,isHeader?20:18);
    ctx.fillStyle=isHeader?'#fff':'#1a1a1a';
    ctx.font=`${isHeader?'bold ':''} ${isHeader?9:8.5}px Arial,sans-serif`;
    let x=PDF_MARGIN+4;
    row.forEach((cell,i)=>{
      ctx.textAlign='left';
      ctx.fillText(String(cell||'—').substring(0,cols[i]>60?20:12),x,y+(isHeader?14:13));
      x+=cols[i];
    });
    ctx.strokeStyle='#ddd'; ctx.lineWidth=0.5;
    ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,isHeader?20:18);
    y+=isHeader?20:18;
  };

  drawRow(headers,true);
  routeData.forEach(({route,analysis})=>{
    if(!analysis) return;
    if(y>h-60) newPage();
    ctx.fillStyle='#E1F5EE';
    ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,16);
    ctx.fillStyle='#085041'; ctx.font='bold 9px Arial,sans-serif'; ctx.textAlign='left';
    ctx.fillText('Route: '+route.routeName+' ('+route.routeType+')',PDF_MARGIN+6,y+11);
    ctx.strokeStyle='#9FE1CB'; ctx.lineWidth=0.5; ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,16);
    y+=16;
    analysis.poles.forEach(p=>{
      drawRow([p.poleNo,p.poleType,p.poleClass||'—',p.poleHeight||'—',p.poleMaterial||'—',p.constrStatus||'Proposed',(p.elevation||0).toFixed(1),p.remarks||''],false);
    });
  });
  drawPageFooter(ctx,activeProject); pages.push({c}); return pages;
}

function buildSpanReport(routeData) {
  const pages=[]; let {c,ctx}=makeCanvas(); let y=52; let pageNum=1;
  drawPageHeader(ctx,'Span Report',pageNum++,99);
  const newPage=()=>{ drawPageFooter(ctx,activeProject);pages.push({c});({c,ctx}=makeCanvas());y=52;drawPageHeader(ctx,'Span Report (cont.)',pageNum++,99); };

  let grandTotal=0;
  routeData.forEach(({route,analysis})=>{
    if(!analysis||analysis.poles.length<2) return;
    const {spans,total,avg,longest,ruling}=analysis;
    grandTotal+=total;
    if(y>PDF_PAGE_H-120) newPage();
    ctx.fillStyle='#0F6E56'; ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,20);
    ctx.fillStyle='#fff'; ctx.font='bold 10px Arial,sans-serif'; ctx.textAlign='left';
    ctx.fillText(route.routeName+' — '+total.toFixed(0)+' m ('+( total/1000).toFixed(3)+' km)',PDF_MARGIN+8,y+14);
    y+=20;
    const sumRow=(label,val)=>{ ctx.fillStyle='#f0f9f6';ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W/2,16);ctx.fillStyle='#085041';ctx.font='9px Arial,sans-serif';ctx.textAlign='left';ctx.fillText(label,PDF_MARGIN+6,y+11);ctx.textAlign='right';ctx.fillText(val,PDF_MARGIN+PDF_CONTENT_W/2-6,y+11);y+=16; };
    sumRow('Average Span',avg.toFixed(1)+' m'); sumRow('Longest Span',longest.toFixed(1)+' m'); sumRow('Ruling Span',ruling.toFixed(1)+' m');
    // Table
    const H=['From','To','Distance','Bearing','Direction'];
    const drawSR=(row,isH)=>{
      if(y>PDF_PAGE_H-50) newPage();
      ctx.fillStyle=isH?'#1D9E75':y%2===0?'#fafafa':'#fff';
      ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16);
      ctx.fillStyle=isH?'#fff':'#333'; ctx.font=`${isH?'bold ':''} ${isH?9:8.5}px Arial,sans-serif`;
      const colW=[100,100,100,100,95];
      let x=PDF_MARGIN+4;
      row.forEach((cell,i)=>{ ctx.textAlign='left';ctx.fillText(String(cell||''),x,y+(isH?13:12));x+=colW[i]; });
      ctx.strokeStyle='#ddd';ctx.lineWidth=0.5;ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16); y+=isH?18:16;
    };
    drawSR(H,true);
    spans.forEach(s=>drawSR([s.from,s.to,s.dist.toFixed(1)+' m',s.bearing.toFixed(1)+'°',bearingToCompass(s.bearing)],false));
    y+=8;
  });
  if(routeData.length>1){
    ctx.fillStyle='#085041';ctx.font='bold 11px Arial,sans-serif';ctx.textAlign='left';
    ctx.fillText('PROJECT TOTAL LENGTH: '+(grandTotal/1000).toFixed(3)+' km',PDF_MARGIN,y+14); y+=24;
  }
  drawPageFooter(ctx,activeProject); pages.push({c}); return pages;
}

function buildAngleReport(routeData) {
  const pages=[]; let {c,ctx}=makeCanvas(); let y=52; let pageNum=1;
  drawPageHeader(ctx,'Angle & Deflection Report',pageNum++,99);
  const newPage=()=>{ drawPageFooter(ctx,activeProject);pages.push({c});({c,ctx}=makeCanvas());y=52;drawPageHeader(ctx,'Angle Report (cont.)',pageNum++,99); };

  routeData.forEach(({route,analysis})=>{
    if(!analysis||analysis.poles.length<2) return;
    const {poleData,spans}=analysis;
    if(y>PDF_PAGE_H-80) newPage();
    ctx.fillStyle='#0F6E56';ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,20);
    ctx.fillStyle='#fff';ctx.font='bold 10px Arial,sans-serif';ctx.textAlign='left';
    ctx.fillText(route.routeName,PDF_MARGIN+8,y+14); y+=20;
    const drawAR=(row,isH)=>{
      if(y>PDF_PAGE_H-50) newPage();
      ctx.fillStyle=isH?'#1D9E75':y%2===0?'#fafafa':'#fff';
      ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16);
      ctx.fillStyle=isH?'#fff':'#333'; ctx.font=`${isH?'bold ':''} ${isH?9:8.5}px Arial,sans-serif`;
      const cw=[70,70,70,70,75,120];
      let x=PDF_MARGIN+4;
      row.forEach((v,i)=>{ ctx.textAlign='left';ctx.fillText(String(v||''),x,y+(isH?13:12));x+=cw[i]; });
      ctx.strokeStyle='#ddd';ctx.lineWidth=0.5;ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16); y+=isH?18:16;
    };
    drawAR(['Pole No','Type','Span In','Span Out','Deflection','Recommendation'],true);
    poleData.forEach((pd,i)=>{
      const spIn=i>0?spans[i-1].dist.toFixed(1)+' m':'—';
      const spOut=i<spans.length?spans[i].dist.toFixed(1)+' m':'—';
      const rec=pd.isEnd?'Dead-end Construction':pd.rule.guy!=='None'?pd.rule.guy+' Guy ('+( pd.autoBearing!==null?pd.autoBearing.toFixed(0)+'°':'')+')':'No guying required';
      drawAR([pd.pole.poleNo,pd.pole.poleType,spIn,spOut,pd.isEnd?'End':pd.deflection.toFixed(1)+'°',rec],false);
    });
    y+=8;
  });
  drawPageFooter(ctx,activeProject); pages.push({c}); return pages;
}

function buildGuyingReport(routeData) {
  const pages=[]; let {c,ctx}=makeCanvas(); let y=52; let pageNum=1;
  drawPageHeader(ctx,'Guying Report',pageNum++,99);
  const newPage=()=>{ drawPageFooter(ctx,activeProject);pages.push({c});({c,ctx}=makeCanvas());y=52;drawPageHeader(ctx,'Guying Report (cont.)',pageNum++,99); };

  routeData.forEach(({route,analysis})=>{
    if(!analysis) return;
    const guyPoles=analysis.poleData.filter(pd=>pd.needsGuy);
    if(!guyPoles.length) return;
    if(y>PDF_PAGE_H-80) newPage();
    ctx.fillStyle='#0F6E56';ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,20);
    ctx.fillStyle='#fff';ctx.font='bold 10px Arial,sans-serif';ctx.textAlign='left';
    ctx.fillText(route.routeName,PDF_MARGIN+8,y+14); y+=20;
    const drawGR=(row,isH)=>{
      if(y>PDF_PAGE_H-50) newPage();
      ctx.fillStyle=isH?'#1D9E75':y%2===0?'#fafafa':'#fff';
      ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16);
      ctx.fillStyle=isH?'#fff':'#333'; ctx.font=`${isH?'bold ':''} ${isH?9:8.5}px Arial,sans-serif`;
      const cw=[70,80,80,80,90,95];
      let x=PDF_MARGIN+4;
      row.forEach((v,i)=>{ ctx.textAlign='left';ctx.fillText(String(v||''),x,y+(isH?13:12));x+=cw[i]; });
      ctx.strokeStyle='#ddd';ctx.lineWidth=0.5;ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?18:16); y+=isH?18:16;
    };
    drawGR(['Pole No','Deflection','Guy Type','No. Guys','Direction','Anchor Dist'],true);
    guyPoles.forEach(pd=>{
      const isEnd=pd.isEnd;
      const guyType=isEnd?'Dead-end Backstay':pd.rule.guy+' Guy';
      const nGuys=isEnd?1:pd.rule.guy==='Double'?2:1;
      const dir=pd.autoBearing!==null?pd.autoBearing.toFixed(0)+'° ('+bearingToCompass(pd.autoBearing)+')':isEnd?'Backstay':'—';
      drawGR([pd.pole.poleNo,isEnd?'End':pd.deflection.toFixed(1)+'°',guyType,nGuys,dir,'~27 m (std)'],false);
    });
    y+=8;
  });
  drawPageFooter(ctx,activeProject); pages.push({c}); return pages;
}

function buildBOMReport(routeData) {
  const pages=[]; let {c,ctx}=makeCanvas(); let y=52; let pageNum=1;
  drawPageHeader(ctx,'Bill of Materials (BOM)',pageNum++,99);

  // Tally materials across all routes
  const bom = {};
  const add=(item,qty,unit)=>{ if(!bom[item]) bom[item]={qty:0,unit}; bom[item].qty+=qty; };

  routeData.forEach(({analysis})=>{
    if(!analysis) return;
    const {poleData,spans,poles}=analysis;
    // Poles
    const polesByType={};
    poles.forEach(p=>{ polesByType[p.poleType]=(polesByType[p.poleType]||0)+1; });
    Object.entries(polesByType).forEach(([type,qty])=>add('Poles – '+type,qty,'pc'));
    // Pole materials
    const byMat={};
    poles.forEach(p=>{ const m=p.poleMaterial||'Unknown'; byMat[m]=(byMat[m]||0)+1; });
    Object.entries(byMat).forEach(([m,qty])=>add('Pole ('+m+')',qty,'pc'));
    // Guys
    const guyPoles=poleData.filter(pd=>pd.needsGuy);
    const singleGuys=guyPoles.filter(pd=>!pd.isEnd&&pd.rule.guy==='Single').length;
    const doubleGuys=guyPoles.filter(pd=>!pd.isEnd&&pd.rule.guy==='Double').length;
    const deadEnds=poleData.filter(pd=>pd.isEnd).length;
    const totalGuys=singleGuys+doubleGuys*2+deadEnds;
    if(totalGuys>0){
      add('Down-guy Assembly (3/8" GS Wire)',totalGuys,'set');
      add('Guy Anchor (Screw/Log)',totalGuys,'pc');
      add('Guy Clamp',totalGuys*2,'pc');
      add('Turnbuckle (3/8")',totalGuys,'pc');
      add('Guard Pipe (Yellow)',totalGuys,'pc');
    }
    // Conductors based on total span length
    const totalM=spans.reduce((s,sp)=>s+sp.dist,0);
    add('ACSR Conductor (varies)',Math.ceil(totalM/100)*100,'m');
    // Transformers
    const txCount=poles.filter(p=>p.poleType==='Transformer').length;
    if(txCount){
      add('Transformer (kVA per design)',txCount,'unit');
      add('Cut-out Fuse (100A)',txCount*3,'pc');
      add('Surge Arrester (18kV)',txCount*3,'pc');
      add('Grounding Rod (5/8"x10ft)',txCount*2,'pc');
    }
    // Crossarms (all poles)
    add('Crossarm Assembly (8ft)',poles.length,'set');
    add('Crossarm Brace',poles.length*2,'pc');
    add('Pin Insulator (ANSI 55-4)',poles.length*3,'pc');
    add('Clevis Hook Bolt',poles.length*6,'pc');
  });

  const drawBR=(row,isH)=>{
    if(y>PDF_PAGE_H-50){ drawPageFooter(ctx,activeProject);pages.push({c});({c,ctx}=makeCanvas());y=52;drawPageHeader(ctx,'BOM (cont.)',pageNum++,99); }
    ctx.fillStyle=isH?'#0F6E56':y%2===0?'#fafafa':'#fff';
    ctx.fillRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?20:18);
    ctx.fillStyle=isH?'#fff':'#333'; ctx.font=`${isH?'bold ':''} ${isH?10:9}px Arial,sans-serif`;
    const cw=[340,80,75];
    let x=PDF_MARGIN+6;
    row.forEach((v,i)=>{ ctx.textAlign=i>0?'center':'left';ctx.fillText(String(v||''),i>0?x+cw[i]/2:x,y+(isH?14:13));x+=cw[i]; });
    ctx.strokeStyle='#ddd';ctx.lineWidth=0.5;ctx.strokeRect(PDF_MARGIN,y,PDF_CONTENT_W,isH?20:18); y+=isH?20:18;
  };

  ctx.fillStyle='#555';ctx.font='10px Arial,sans-serif';ctx.textAlign='left';
  ctx.fillText('Project: '+activeProject.projectName+' | Feeder: '+(activeProject.feeder||'—'),PDF_MARGIN,y+12); y+=24;
  drawBR(['Description','Qty','Unit'],true);
  Object.entries(bom).forEach(([item,{qty,unit}])=>drawBR([item,qty,unit],false));

  drawPageFooter(ctx,activeProject); pages.push({c}); return pages;
}

// ── PDF binary assembler ─────────────────────────────────────────────────────
function assemblePDF(pages) {
  const enc = new TextEncoder();
  const offsets = [];
  let body = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';

  const obj = (n,content) => { offsets[n]=body.length; body+=`${n} 0 obj\n${content}\nendobj\n`; };

  // Each page: canvas → JPEG data → image XObject + page object
  const W=PDF_PAGE_W, H=PDF_PAGE_H;
  const imgObjStart = 4;
  const pageObjStart = imgObjStart + pages.length;
  const pageRefs = [];

  pages.forEach((pg,i) => {
    const imgData = pg.c.toDataURL('image/jpeg',0.92).split(',')[1];
    const imgBytes = Uint8Array.from(atob(imgData), ch => ch.charCodeAt(0));
    const imgLen = imgBytes.length;
    const imgN = imgObjStart + i;
    offsets[imgN] = body.length;
    const imgHeader = `${imgN} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W*2} /Height ${H*2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgLen} >>\nstream\n`;
    body += imgHeader;
    // Append binary — convert to string carefully
    let imgStr=''; for(let b=0;b<imgBytes.length;b++) imgStr+=String.fromCharCode(imgBytes[b]);
    body += imgStr + '\nendstream\nendobj\n';

    const pageN = pageObjStart + i;
    pageRefs.push(pageN);
    offsets[pageN] = body.length;
    body += `${pageN} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${pageN+pages.length} 0 R /Resources << /XObject << /Im${i} ${imgN} 0 R >> >> >>\nendobj\n`;
  });

  // Content streams (draw image scaled to page)
  const contentStart = pageObjStart + pages.length;
  pages.forEach((pg,i) => {
    const csN = contentStart + i;
    const stream = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    offsets[csN]=body.length;
    body+=`${csN} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`;
  });

  const nextN = contentStart + pages.length;

  // Catalog
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  // Pages
  const kids = pageRefs.map(n=>`${n} 0 R`).join(' ');
  obj(2,`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  // Info
  const now = new Date();
  const ds = `D:${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  obj(3,`<< /Title (DLSS Staking Report) /Author (LEYECO IV DLSS v2.0) /CreationDate (${ds}) >>`);

  // xref
  const xrefPos = body.length;
  const allObjs = [0,...Object.entries(offsets).filter(([k])=>k>0).sort((a,b)=>Number(a[0])-Number(b[0]))];
  body += `xref\n0 ${nextN}\n0000000000 65535 f \n`;
  for(let n=1;n<nextN;n++){
    const off=offsets[n]||0;
    body+=String(off).padStart(10,'0')+' 00000 n \n';
  }
  body+=`trailer\n<< /Size ${nextN} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  // Encode to Uint8Array preserving binary
  const out=new Uint8Array(body.length);
  for(let i=0;i<body.length;i++) out[i]=body.charCodeAt(i)&0xFF;
  return out;
}
