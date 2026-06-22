// export.js – Module 11 v2: Multi-Route Google Earth KML/KMZ Export

function renderExport() {
  const container = document.getElementById('exportContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24" stroke="var(--teal-400)" fill="none" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg></div>
      <div class="empty-title">No project selected</div>
    </div>`;
    return;
  }
  getAllRoutesWithPoles(activeProject.id).then(routeData => {
    const totalPoles = routeData.reduce((s,rd)=>s+rd.poleCount,0);
    let totalLen = 0;
    routeData.forEach(rd=>{ if(rd.analysis) totalLen+=rd.analysis.total; });

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>
            Google Earth Export
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat-card"><div class="stat-label">Total Length</div><div class="stat-value" style="font-size:18px">${(totalLen/1000).toFixed(3)}<span class="stat-unit"> km</span></div></div>
          <div class="stat-card"><div class="stat-label">Routes</div><div class="stat-value" style="font-size:18px">${routeData.length}</div></div>
          <div class="stat-card"><div class="stat-label">Total Poles</div><div class="stat-value" style="font-size:18px">${totalPoles}</div></div>
          <div class="stat-card"><div class="stat-label">Project</div><div class="stat-value" style="font-size:14px;line-height:1.3">${escHtml(activeProject.feeder||'—')}</div></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title" style="font-size:13px">Export Layers</div></div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px">
          ${['inclPoles:Pole markers (colored by type)','inclLine:Route lines (per route color)','inclGuys:Guy wire directions','inclSpanLabels:Span length labels','inclTransformers:Transformer pole markers','inclAnchors:Guy anchor point markers'].map(item=>{
            const [id,label]=item.split(':');
            return `<label style="display:flex;align-items:center;gap:10px;cursor:pointer">
              <input type="checkbox" id="${id}" checked style="width:16px;height:16px;accent-color:var(--teal-600)">
              <span class="text-sm">${label}</span>
            </label>`;
          }).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px">
          <button class="btn btn-primary btn-block" onclick="exportKML()">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download KML
            <span style="font-size:11px;opacity:.8;font-weight:400">(Google Earth / Maps)</span>
          </button>
          <button class="btn btn-secondary btn-block" onclick="exportKMZ()">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download KMZ
            <span style="font-size:11px;opacity:.7;font-weight:400">(Compressed)</span>
          </button>
          <div style="padding:10px 12px;background:var(--teal-50);border-radius:var(--radius-sm);font-size:12px;color:var(--teal-800);line-height:1.7">
            <strong>How to open:</strong><br>
            • <strong>Google Earth Pro (PC):</strong> File → Open → KML/KMZ<br>
            • <strong>Google Earth mobile:</strong> Share → Open with Google Earth<br>
            • <strong>Google My Maps:</strong> Import → select KML
          </div>
        </div>
      </div>
      <div style="height:80px"></div>`;
  });
}

async function buildKML() {
  const routeData = await getAllRoutesWithPoles(activeProject.id);
  const proj = activeProject;
  const esc  = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const inclPoles       = document.getElementById('inclPoles')?.checked ?? true;
  const inclLine        = document.getElementById('inclLine')?.checked ?? true;
  const inclGuys        = document.getElementById('inclGuys')?.checked ?? true;
  const inclSpanLabels  = document.getElementById('inclSpanLabels')?.checked ?? true;
  const inclTransformers= document.getElementById('inclTransformers')?.checked ?? true;
  const inclAnchors     = document.getElementById('inclAnchors')?.checked ?? true;

  const ROUTE_KML_COLORS = ['ff56CA5D','ff9A3FD5','ff17C5FA','ff39B34A','ff0A82E6','ffE58A2A'];

  let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${esc(proj.projectName)}</name>
  <description>${esc(proj.projectNo+' | '+proj.feeder+' | Engineer: '+proj.engineer+' | Surveyed: '+(proj.dateSurveyed||''))}</description>
  <open>1</open>
  <Style id="sTangent"><IconStyle><color>ff56CA5D</color><scale>0.9</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle><LabelStyle><color>ff56CA5D</color><scale>0.7</scale></LabelStyle></Style>
  <Style id="sAngle"><IconStyle><color>ff17C5FA</color><scale>1.0</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle><LabelStyle><color>ff17C5FA</color><scale>0.7</scale></LabelStyle></Style>
  <Style id="sDeadEnd"><IconStyle><color>ff4A4BE2</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle><LabelStyle><color>ff4A4BE2</color><scale>0.8</scale></LabelStyle></Style>
  <Style id="sTransformer"><IconStyle><color>ff39B34A</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/square.png</href></Icon></IconStyle><LabelStyle><color>ff39B34A</color><scale>0.8</scale></LabelStyle></Style>
  <Style id="sTapping"><IconStyle><color>ff0A82E6</color><scale>1.0</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/triangle.png</href></Icon></IconStyle><LabelStyle><color>ff0A82E6</color><scale>0.7</scale></LabelStyle></Style>
  <Style id="sGuy"><LineStyle><color>ff4A4BE2</color><width>1.5</width></LineStyle></Style>
  <Style id="sAnchor"><IconStyle><color>ff4A4BE2</color><scale>0.7</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/cross-hairs.png</href></Icon></IconStyle></Style>
  <Style id="sSpanLabel"><IconStyle><scale>0</scale><Icon><href></href></Icon></IconStyle><LabelStyle><color>ff00aa00</color><scale>0.65</scale></LabelStyle></Style>`;

  for (let ri=0; ri<routeData.length; ri++) {
    const { route, analysis } = routeData[ri];
    if (!analysis) continue;
    const { poles, spans, poleData } = analysis;
    const routeColor = ROUTE_KML_COLORS[ri % ROUTE_KML_COLORS.length];

    kml += `\n  <Folder><name>${esc(route.routeName)} (${esc(route.routeType)})</name><open>1</open>`;

    // Poles
    if (inclPoles) {
      kml += `\n    <Folder><name>Poles</name>`;
      poleData.forEach(pd => {
        const p = pd.pole;
        const isTx = p.poleType==='Transformer';
        const isTap= p.poleType==='Tapping';
        const styleId = pd.isEnd?'sDeadEnd':pd.deflection>=5?'sAngle':isTx?'sTransformer':isTap?'sTapping':'sTangent';
        if (isTx && !inclTransformers) return;
        kml += `\n      <Placemark>
        <name>${esc(p.poleNo)}</name>
        <description><![CDATA[<b>${esc(p.poleNo)}</b> — ${esc(p.poleType)}<br/>
Class: ${esc(p.poleClass||'—')}<br/>Height: ${esc(p.poleHeight||'—')}<br/>Material: ${esc(p.poleMaterial||'—')}<br/>
Status: ${esc(p.constrStatus||'Proposed')}<br/>Deflection: ${pd.isEnd?'End':pd.deflection.toFixed(1)+'°'}<br/>
Guy: ${pd.isEnd?'Dead-end':pd.rule.guy!=='None'?pd.rule.guy+' Guy':'None'}<br/>
Lat: ${p.latitude.toFixed(7)} Lng: ${p.longitude.toFixed(7)} Elev: ${(p.elevation||0).toFixed(1)}m<br/>
${p.remarks?'Remarks: '+esc(p.remarks):''}]]></description>
        <styleUrl>#${styleId}</styleUrl>
        <Point><altitudeMode>relativeToGround</altitudeMode>
          <coordinates>${p.longitude.toFixed(7)},${p.latitude.toFixed(7)},${(p.elevation||0).toFixed(1)}</coordinates>
        </Point></Placemark>`;
      });
      kml += `\n    </Folder>`;
    }

    // Route line
    if (inclLine && poles.length >= 2) {
      const coords = poles.map(p=>`${p.longitude.toFixed(7)},${p.latitude.toFixed(7)},${(p.elevation||0).toFixed(1)}`).join('\n          ');
      kml += `\n    <Placemark><name>${esc(route.routeName)}</name>
      <styleUrl>#sLine_${ri}</styleUrl>
      <Style><LineStyle><color>${routeColor}</color><width>${route.routeType==='Main Line'?3:2}</width></LineStyle></Style>
      <LineString><altitudeMode>relativeToGround</altitudeMode><tessellate>1</tessellate>
        <coordinates>${coords}</coordinates>
      </LineString></Placemark>`;
    }

    // Span labels
    if (inclSpanLabels) {
      spans.forEach(s=>{
        const p1=poles[s.fromIdx],p2=poles[s.toIdx];
        const midLat=(p1.latitude+p2.latitude)/2, midLng=(p1.longitude+p2.longitude)/2;
        const midElev=((p1.elevation||0)+(p2.elevation||0))/2;
        kml += `\n    <Placemark><name>${s.dist.toFixed(1)} m</name>
      <description>${esc(s.from+'–'+s.to)}: ${s.dist.toFixed(2)}m | ${s.bearing.toFixed(1)}° ${bearingToCompass(s.bearing)}</description>
      <styleUrl>#sSpanLabel</styleUrl>
      <Point><altitudeMode>relativeToGround</altitudeMode>
        <coordinates>${midLng.toFixed(7)},${midLat.toFixed(7)},${midElev.toFixed(1)}</coordinates>
      </Point></Placemark>`;
      });
    }

    // Guy wires + anchors
    if (inclGuys) {
      const GD = 0.00025; // ~27m in degrees
      poleData.filter(pd=>pd.needsGuy).forEach(pd=>{
        const p=pd.pole;
        const bearings=[];
        if(pd.isEnd){
          const pIdx=pd.index;
          if(pIdx===0&&poles.length>1) bearings.push((computeBearing(poles[0].latitude,poles[0].longitude,poles[1].latitude,poles[1].longitude)+180)%360);
          else if(pIdx===poles.length-1&&poles.length>1) bearings.push(computeBearing(poles[pIdx].latitude,poles[pIdx].longitude,poles[pIdx-1].latitude,poles[pIdx-1].longitude));
        } else if(pd.autoBearing!==null){
          if(pd.rule.guy==='Single') bearings.push(pd.autoBearing);
          else { bearings.push((pd.autoBearing-15+360)%360); bearings.push((pd.autoBearing+15)%360); }
        }
        bearings.forEach((bearing,bi)=>{
          const br=bearing*Math.PI/180, cosLat=Math.cos(p.latitude*Math.PI/180);
          const aLat=p.latitude+GD*Math.cos(br), aLng=p.longitude+GD*Math.sin(br)/cosLat;
          kml += `\n    <Placemark><name>Guy@${esc(p.poleNo)}${bearings.length>1?' #'+(bi+1):''}</name>
      <description>${pd.isEnd?'Backstay':pd.rule.guy+' Guy'} | ${bearing.toFixed(0)}° (${bearingToCompass(bearing)})</description>
      <styleUrl>#sGuy</styleUrl>
      <LineString><tessellate>1</tessellate>
        <coordinates>${p.longitude.toFixed(7)},${p.latitude.toFixed(7)},0 ${aLng.toFixed(7)},${aLat.toFixed(7)},0</coordinates>
      </LineString></Placemark>`;
          if(inclAnchors){
            kml += `\n    <Placemark><name>Anchor@${esc(p.poleNo)}</name>
      <styleUrl>#sAnchor</styleUrl>
      <Point><coordinates>${aLng.toFixed(7)},${aLat.toFixed(7)},0</coordinates></Point></Placemark>`;
          }
        });
      });
    }
    kml += `\n  </Folder>`;
  }

  kml += `\n</Document>\n</kml>`;
  return kml;
}

async function exportKML() {
  if(!activeProject){showToast('No active project');return;}
  const kml=await buildKML();
  const fname=(activeProject.projectName||'dlss').replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_-]/g,'')+'_poles.kml';
  triggerDownload(new Blob([kml],{type:'application/vnd.google-earth.kml+xml'}),fname);
  showToast('KML downloaded');
}

async function exportKMZ() {
  if(!activeProject){showToast('No active project');return;}
  const kml=await buildKML();
  const kmlBytes=new TextEncoder().encode(kml);
  const zip=buildZip('doc.kml',kmlBytes);
  const fname=(activeProject.projectName||'dlss').replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_-]/g,'')+'_poles.kmz';
  triggerDownload(new Blob([zip],{type:'application/vnd.google-earth.kmz'}),fname);
  showToast('KMZ downloaded');
}

function triggerDownload(blob,filename){
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=filename; document.body.appendChild(a); a.click();
  setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1000);
}

function buildZip(filename,data){
  const enc=new TextEncoder(), nameBytes=enc.encode(filename), nameLen=nameBytes.length, dataLen=data.length;
  const crc=crc32(data), now=new Date();
  const dosDate=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|(now.getDate());
  const dosTime=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  const lfh=new Uint8Array(30+nameLen); const lv=new DataView(lfh.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0,true);lv.setUint16(8,0,true);
  lv.setUint16(10,dosTime,true);lv.setUint16(12,dosDate,true);lv.setUint32(14,crc,true);
  lv.setUint32(18,dataLen,true);lv.setUint32(22,dataLen,true);lv.setUint16(26,nameLen,true);lv.setUint16(28,0,true);
  lfh.set(nameBytes,30);
  const cdr=new Uint8Array(46+nameLen); const cv=new DataView(cdr.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0,true);
  cv.setUint16(10,0,true);cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);
  cv.setUint32(20,dataLen,true);cv.setUint32(24,dataLen,true);cv.setUint16(28,nameLen,true);
  cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);
  cv.setUint32(38,0,true);cv.setUint32(42,0,true);cdr.set(nameBytes,46);
  const eocd=new Uint8Array(22); const ev=new DataView(eocd.buffer);
  const cdrOffset=lfh.length+dataLen;
  ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,1,true);
  ev.setUint16(10,1,true);ev.setUint32(12,cdr.length,true);ev.setUint32(16,cdrOffset,true);ev.setUint16(20,0,true);
  const total=new Uint8Array(lfh.length+dataLen+cdr.length+eocd.length);
  let pos=0; total.set(lfh,pos);pos+=lfh.length; total.set(data,pos);pos+=dataLen;
  total.set(cdr,pos);pos+=cdr.length; total.set(eocd,pos); return total;
}

function crc32(data){
  let crc=0xFFFFFFFF;
  const t=crc32.table||(crc32.table=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);t[i]=c;}return t;})());
  for(let i=0;i<data.length;i++) crc=t[(crc^data[i])&0xFF]^(crc>>>8);
  return(crc^0xFFFFFFFF)>>>0;
}
