// poles.js – Module 2 v2: Enhanced GPS Pole Capture
let gpsWatchId = null;
let currentGPS = null;
let selectedPoleType = 'Tangent';

const POLE_TYPES = ['Tangent','Angle','Dead-end','Transformer','Tapping','Riser'];

// Philippine standards (from projects.js globals)
function buildSelectOptions(arr, selected) {
  return arr.map(v => `<option value="${escHtml(v)}" ${v===selected?'selected':''}>${escHtml(v)}</option>`).join('');
}

// ── Open Add/Edit Pole Modal ─────────────────────────────────────────────────
function openPoleModal(pole) {
  if (!activeProject) { showToast('Select a project first'); return; }
  if (!activeRoute)   { showToast('Select a route first'); return; }

  const editing = !!pole;
  document.getElementById('editPoleId').value  = editing ? pole.id : '';
  document.getElementById('poleModalTitle').textContent = editing ? 'Edit Pole' : 'Add Pole';

  // Auto-generate pole number
  if (!editing) {
    PolesDB.getByRoute(activeRoute.id).then(poles => {
      const n = poles.length + 1;
      const prefix = activeRoute.routeId || 'P';
      document.getElementById('polePoleNo').value = prefix + '-' + String(n).padStart(3,'0');
      document.getElementById('polePoleNo').readOnly = false;
    });
    document.getElementById('poleLat').value   = '';
    document.getElementById('poleLng').value   = '';
    document.getElementById('poleElev').value  = '';
    document.getElementById('poleRemarks').value = '';
    document.getElementById('polePoleClass').value    = PH_POLE_CLASS[1];
    document.getElementById('polePoleHeight').value   = PH_POLE_HEIGHT[1];
    document.getElementById('polePoleMaterial').value = PH_POLE_MATERIAL[3];
    document.getElementById('poleConstrStatus').value = CONSTR_STATUS[0];
    selectPoleTypeChip('Tangent');
    startGPS();
  } else {
    document.getElementById('polePoleNo').value       = pole.poleNo;
    document.getElementById('polePoleNo').readOnly    = false;
    document.getElementById('poleLat').value          = pole.latitude;
    document.getElementById('poleLng').value          = pole.longitude;
    document.getElementById('poleElev').value         = pole.elevation || '';
    document.getElementById('poleRemarks').value      = pole.remarks  || '';
    document.getElementById('polePoleClass').value    = pole.poleClass    || PH_POLE_CLASS[1];
    document.getElementById('polePoleHeight').value   = pole.poleHeight   || PH_POLE_HEIGHT[1];
    document.getElementById('polePoleMaterial').value = pole.poleMaterial || PH_POLE_MATERIAL[3];
    document.getElementById('poleConstrStatus').value = pole.constrStatus || CONSTR_STATUS[0];
    selectPoleTypeChip(pole.poleType || 'Tangent');
    setGPSStatus('manual', pole.latitude, pole.longitude);
  }

  // Show/hide tap button based on pole type
  updateTapButton();
  document.getElementById('poleModal').classList.add('open');
}

function updateTapButton() {
  const isTapping = selectedPoleType === 'Tapping';
  const tapBtn = document.getElementById('createTapBtn');
  if (tapBtn) tapBtn.style.display = isTapping ? 'flex' : 'none';
}

// ── GPS ──────────────────────────────────────────────────────────────────────
function onGPSSuccess(pos) {
  currentGPS = pos.coords;
  const { latitude: lat, longitude: lng, accuracy: acc, altitude } = pos.coords;
  const latEl = document.getElementById('poleLat');
  const lngEl = document.getElementById('poleLng');
  const elevEl = document.getElementById('poleElev');
  if (latEl) latEl.value = lat.toFixed(7);
  if (lngEl) lngEl.value = lng.toFixed(7);
  if (elevEl && altitude !== null) elevEl.value = altitude.toFixed(1);
  setGPSStatus('fixed', lat, lng, acc);
}

function onGPSError(err) {
  switch (err.code) {
    case 1: setGPSStatus('denied');      break;
    case 2: setGPSStatus('unavailable'); break;
    case 3:
      navigator.geolocation.getCurrentPosition(onGPSSuccess,
        () => setGPSStatus('timeout'),
        { enableHighAccuracy: false, maximumAge: 30000, timeout: 10000 });
      break;
    default: setGPSStatus('error');
  }
}

function startGPS() {
  if (!navigator.geolocation) { setGPSStatus('unsupported'); return; }
  if (!window.isSecureContext) { setGPSStatus('insecure');   return; }
  stopGPS();
  setGPSStatus('acquiring');
  // Step 1: fast low-accuracy fix
  navigator.geolocation.getCurrentPosition(
    pos => {
      onGPSSuccess(pos);
      // Step 2: refine with high-accuracy watch
      gpsWatchId = navigator.geolocation.watchPosition(
        onGPSSuccess, onGPSError,
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    },
    () => {
      gpsWatchId = navigator.geolocation.watchPosition(
        onGPSSuccess, onGPSError,
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    },
    { enableHighAccuracy: false, maximumAge: 60000, timeout: 5000 }
  );
}

function stopGPS() {
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
}

function setGPSStatus(state, lat, lng, acc) {
  const row  = document.getElementById('gpsStatus');
  const dot  = document.getElementById('gpsDot');
  const text = document.getElementById('gpsText');
  if (!row || !dot || !text) return;
  dot.className  = 'gps-dot';
  dot.style.background = '';
  row.style.background = 'var(--teal-50)';
  const M = {
    acquiring:   { bg:'var(--teal-50)',  dot:'var(--amber-400)', pulse:true,  html:'Acquiring GPS\u2026 <span style="color:var(--text-muted);font-size:11px">or type coordinates below</span>' },
    fixed:       { bg:'var(--teal-50)',  dot:'var(--teal-400)',  pulse:false, html:`\u2713 GPS fixed \u00b7 \u00b1${acc?Math.round(acc):'?'}m \u00b7 ${lat?lat.toFixed(5):''}, ${lng?lng.toFixed(5):''}` },
    manual:      { bg:'#E6F1FB',         dot:'var(--blue-400)',  pulse:false, html:'Manual coordinates entered' },
    insecure:    { bg:'var(--amber-50)', dot:'var(--amber-400)', pulse:false, html:'<strong style="color:var(--amber-600)">Needs HTTPS</strong> \u2014 deploy to GitHub Pages, or type coordinates below' },
    denied:      { bg:'var(--red-50)',   dot:'var(--red-400)',   pulse:false, html:'<strong style="color:var(--red-600)">Location blocked</strong> \u2014 Chrome \u2699 \u2192 Site Settings \u2192 Allow Location, then tap \u27f3' },
    unavailable: { bg:'var(--amber-50)', dot:'var(--amber-400)', pulse:true,  html:'<strong style="color:var(--amber-600)">No signal</strong> \u2014 move outdoors or enter manually' },
    timeout:     { bg:'var(--amber-50)', dot:'var(--amber-400)', pulse:false, html:'<strong style="color:var(--amber-600)">GPS timed out</strong> \u2014 check Android Location setting' },
    unsupported: { bg:'var(--red-50)',   dot:'var(--red-400)',   pulse:false, html:'GPS not supported \u2014 enter coordinates manually' },
    error:       { bg:'var(--amber-50)', dot:'var(--amber-400)', pulse:false, html:'GPS error \u2014 enter coordinates manually' },
  };
  const cfg = M[state] || M.error;
  row.style.background = cfg.bg;
  dot.style.background = cfg.dot;
  if (cfg.pulse) dot.classList.add('acquiring');
  text.innerHTML = cfg.html;
}

// ── Chip selection ───────────────────────────────────────────────────────────
function selectChip(el, type) {
  document.querySelectorAll('#poleTypeChips .chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedPoleType = type;
  updateTapButton();
}
function selectPoleTypeChip(type) {
  selectedPoleType = type;
  document.querySelectorAll('#poleTypeChips .chip').forEach(c =>
    c.classList.toggle('selected', c.dataset.type === type));
  updateTapButton();
}

// ── Save Pole ────────────────────────────────────────────────────────────────
function savePole() {
  const lat = parseFloat(document.getElementById('poleLat').value);
  const lng = parseFloat(document.getElementById('poleLng').value);
  if (isNaN(lat) || isNaN(lng)) { showToast('GPS coordinates required'); return; }
  const id     = document.getElementById('editPoleId').value;
  const poleNo = document.getElementById('polePoleNo').value.trim() || 'P-???';

  const obj = {
    projectId:    activeProject.id,
    routeId:      activeRoute.id,
    poleNo,
    latitude:     lat,
    longitude:    lng,
    elevation:    parseFloat(document.getElementById('poleElev').value) || 0,
    poleType:     selectedPoleType,
    poleClass:    document.getElementById('polePoleClass').value,
    poleHeight:   document.getElementById('polePoleHeight').value,
    poleMaterial: document.getElementById('polePoleMaterial').value,
    constrStatus: document.getElementById('poleConstrStatus').value,
    remarks:      document.getElementById('poleRemarks').value.trim(),
  };
  if (id) {
    obj.id = Number(id);
    PolesDB.save(obj).then(() => {
      stopGPS(); closeModal('poleModal');
      showToast('Pole updated'); renderPoles(); renderSpans();
    });
  } else {
    PolesDB.getByRoute(activeRoute.id).then(poles => {
      obj.sequence  = poles.length + 1;
      obj.capturedAt = new Date().toISOString();
      PolesDB.save(obj).then(() => {
        stopGPS(); closeModal('poleModal');
        showToast('Pole saved \u2013 ' + poleNo); renderPoles(); renderSpans();
      });
    });
  }
}

// ── Render Poles Page ────────────────────────────────────────────────────────
function renderPoles() {
  const container = document.getElementById('polesContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="22"/><path d="M8 6h8M9 10h6M10 14h4"/></svg></div>
      <div class="empty-title">No project selected</div>
      <div class="empty-sub">Go to Projects and tap a project to activate it</div>
      <button class="btn btn-primary mt-2" onclick="switchPage('projects',document.querySelectorAll('.nav-item')[0])">Go to Projects</button>
    </div>`;
    return;
  }
  if (!activeRoute) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="22"/><path d="M8 6h8M9 10h6M10 14h4"/></svg></div>
      <div class="empty-title">No route selected</div>
      <div class="empty-sub">Select a route from the Projects tab</div>
    </div>`;
    return;
  }

  PolesDB.getByRoute(activeRoute.id).then(poles => {
    poles.sort((a,b) => (a.sequence||0)-(b.sequence||0));
    const typeColors = { Tangent:'badge-teal', Angle:'badge-amber', 'Dead-end':'badge-red', Transformer:'badge-green', Tapping:'badge-blue', Riser:'badge-gray' };
    const statusColors = { Proposed:'badge-gray', 'For Approval':'badge-amber', Approved:'badge-teal', Staked:'badge-blue', Constructed:'badge-green', Energized:'badge-teal' };

    let html = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${escHtml(activeProject.projectName)}</div>
            <div style="font-size:12px;color:var(--teal-600);margin-top:2px">
              Route: <strong>${escHtml(activeRoute.routeName)}</strong>
              <span class="badge badge-gray" style="margin-left:4px;font-size:10px">${escHtml(activeRoute.routeType)}</span>
            </div>
          </div>
          <span class="badge badge-teal">${poles.length} pole${poles.length!==1?'s':''}</span>
        </div>
      </div>`;

    if (!poles.length) {
      html += `<div class="empty-state">
        <div class="empty-icon"><svg viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="22"/><path d="M8 6h8M9 10h6M10 14h4"/></svg></div>
        <div class="empty-title">No poles on this route</div>
        <div class="empty-sub">Tap + to capture the first GPS pole</div>
      </div>`;
    } else {
      html += `<div class="section-label">Poles — ${escHtml(activeRoute.routeName)}</div><div class="card" style="margin-top:0">`;
      poles.forEach((p,i) => {
        const isTap = p.poleType === 'Tapping';
        html += `
          <div class="list-item">
            <div style="width:30px;height:30px;border-radius:50%;background:var(--teal-50);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--teal-800);flex-shrink:0">${i+1}</div>
            <div class="list-body">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <span style="font-size:14px;font-weight:600">${escHtml(p.poleNo)}</span>
                <span class="badge ${typeColors[p.poleType]||'badge-gray'}" style="font-size:10px">${escHtml(p.poleType)}</span>
                <span class="badge ${statusColors[p.constrStatus]||'badge-gray'}" style="font-size:10px">${escHtml(p.constrStatus||'Proposed')}</span>
              </div>
              <div class="list-sub">${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)} · elev ${(p.elevation||0).toFixed(1)}m</div>
              <div class="list-sub">${escHtml(p.poleHeight||'')} · ${escHtml(p.poleClass||'')} · ${escHtml(p.poleMaterial||'')}</div>
              ${p.remarks ? `<div class="list-sub" style="color:var(--amber-600)">${escHtml(p.remarks)}</div>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">
              <button class="btn btn-sm btn-secondary" onclick="openPoleModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit</button>
              <div style="display:flex;gap:3px">
                <button class="btn btn-sm btn-secondary" style="padding:3px 7px;font-size:13px;line-height:1" title="Move up" onclick="reorderPole(${p.id},'up')" ${i===0?'disabled':''}>▲</button>
                <button class="btn btn-sm btn-secondary" style="padding:3px 7px;font-size:13px;line-height:1" title="Move down" onclick="reorderPole(${p.id},'down')" ${i===poles.length-1?'disabled':''}>▼</button>
              </div>
              ${isTap ? `<button class="btn btn-sm btn-primary" style="font-size:10px" onclick="createTapRoute(${p.id},'${escHtml(p.poleNo)}')">Tap ›</button>` : ''}
              <button class="btn btn-sm btn-danger" onclick="confirmDeletePole(${p.id})">Del</button>
            </div>
          </div>`;
      });
      html += `</div>`;
    }
    html += `<div style="height:80px"></div>`;
    container.innerHTML = html;
  });
}

function confirmDeletePole(id) {
  document.getElementById('confirmMsg').textContent = 'Delete this pole?';
  document.getElementById('confirmOkBtn').onclick = () => {
    PolesDB.delete(id).then(() => {
      PolesDB.getByRoute(activeRoute.id).then(poles => {
        poles.sort((a,b)=>(a.sequence||0)-(b.sequence||0));
        return Promise.all(poles.map((p,i) => PolesDB.save({...p, sequence:i+1})));
      }).then(() => { closeModal('confirmModal'); showToast('Pole deleted'); renderPoles(); renderSpans(); });
    });
  };
  document.getElementById('confirmModal').classList.add('open');
}

// ── Reorder Poles ────────────────────────────────────────────────────────────
function reorderPole(id, direction) {
  if (!activeRoute) return;
  PolesDB.getByRoute(activeRoute.id).then(poles => {
    poles.sort((a,b) => (a.sequence||0)-(b.sequence||0));
    const idx = poles.findIndex(p => p.id === id);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= poles.length) return;
    // Swap sequence numbers
    const seqA = poles[idx].sequence;
    const seqB = poles[swapIdx].sequence;
    poles[idx].sequence    = seqB;
    poles[swapIdx].sequence = seqA;
    Promise.all([
      PolesDB.save(poles[idx]),
      PolesDB.save(poles[swapIdx])
    ]).then(() => {
      renderPoles();
      renderSpans();
      showToast('Pole order updated');
    });
  });
}
