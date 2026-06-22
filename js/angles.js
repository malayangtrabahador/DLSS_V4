// angles.js – Module 4/5 v2: Angle Detection + Guy Recommendations (per route)

function renderAngles() {
  const container = document.getElementById('anglesContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M3 19L12 5l9 14"/></svg></div>
      <div class="empty-title">No project selected</div>
    </div>`;
    return;
  }

  getAllRoutesWithPoles(activeProject.id).then(routeData => {
    let html = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19L12 5l9 14"/><line x1="5" y1="15" x2="19" y2="15"/></svg>
            Angle &amp; Guy Analysis
          </div>
        </div>
      </div>`;

    routeData.forEach(({ route, analysis, poleCount }) => {
      html += `<div class="section-label">${escHtml(route.routeName)} <span class="badge badge-gray" style="font-size:10px">${escHtml(route.routeType)}</span></div>`;

      if (!analysis || poleCount < 2) {
        html += `<div class="card" style="margin-top:0"><div style="padding:12px 16px;font-size:13px;color:var(--text-muted)">Need at least 2 poles to analyse angles.</div></div>`;
        return;
      }

      const { poleData, spans } = analysis;
      const guyCount    = poleData.filter(p=>p.rule.guy!=='None'&&!p.isEnd).length;
      const deadEndCount= poleData.filter(p=>p.rule.guy==='Dead-end'&&!p.isEnd).length;
      const endPoles    = poleData.filter(p=>p.isEnd).length;
      const totalGuys   = poleData.filter(p=>p.rule.guy==='Double'&&!p.isEnd).length*2 +
                          poleData.filter(p=>p.rule.guy==='Single'&&!p.isEnd).length;

      html += `
        <div class="card" style="margin-top:0">
          <div class="stat-grid" style="padding:10px 14px">
            <div class="stat-card"><div class="stat-label">Angle Poles</div><div class="stat-value" style="font-size:18px;color:var(--amber-600)">${guyCount}</div></div>
            <div class="stat-card"><div class="stat-label">Dead-ends</div><div class="stat-value" style="font-size:18px;color:var(--red-600)">${deadEndCount+endPoles}</div></div>
            <div class="stat-card"><div class="stat-label">Total Guys</div><div class="stat-value" style="font-size:18px">${totalGuys}</div></div>
            <div class="stat-card"><div class="stat-label">Anchors</div><div class="stat-value" style="font-size:18px">${guyCount+endPoles}</div></div>
          </div>
        </div>`;

      // Per-pole cards
      poleData.forEach((pd,i) => {
        const isEnd = pd.isEnd;
        const hasGuy = pd.rule.guy !== 'None';
        const cardBg = isEnd ? 'var(--red-50)' : hasGuy ? 'var(--amber-50)' : '#fff';
        const spanIn  = i > 0 ? spans[i-1].dist.toFixed(1)+' m' : '—';
        const spanOut = i < spans.length ? spans[i].dist.toFixed(1)+' m' : '—';

        let guyBlock = '';
        if (isEnd) {
          guyBlock = `<div class="angle-rec" style="border-color:var(--red-400);background:var(--red-50)">
            <strong style="color:var(--red-600)">Dead-end Construction</strong>
            <span class="text-sm text-muted">${i===0?'Starting':'Ending'} pole — back-stay required</span>
          </div>`;
        } else if (!hasGuy) {
          guyBlock = `<div class="angle-rec" style="border-color:var(--teal-300);background:var(--teal-50)">
            <strong style="color:var(--teal-600)">✓ No guying required</strong>
            <span class="text-sm text-muted">Deflection ${pd.deflection.toFixed(1)}° — tangent</span>
          </div>`;
        } else {
          const autoDir = pd.autoBearing !== null ? `${pd.autoBearing.toFixed(0)}° (${bearingToCompass(pd.autoBearing)})` : '—';
          guyBlock = `
            <div class="angle-rec" style="border-color:var(--amber-400);background:var(--amber-50)">
              <strong style="color:var(--amber-600)">${pd.rule.guy} Guy</strong>
              <span class="text-sm text-muted">${pd.rule.desc}</span>
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap">
                <span class="text-sm text-muted">Auto direction:</span>
                <span class="badge badge-amber" style="font-size:11px">${autoDir}</span>
              </div>
            </div>
            <div style="margin-top:8px">
              <div class="form-label" style="font-size:11px">Manual Guy Direction Override</div>
              <div style="display:flex;gap:6px;align-items:center">
                <input class="form-control" type="number" min="0" max="360" step="1"
                  id="guyOverride_${pd.pole.id}"
                  placeholder="Auto: ${pd.autoBearing!==null?pd.autoBearing.toFixed(0):'—'}°"
                  style="max-width:120px;font-size:13px"
                  onchange="saveGuyOverride(${pd.pole.id}, this.value, ${activeProject.id})">
                <span class="text-sm text-muted">° bearing</span>
                <input class="form-control" type="number" min="1" max="50" step="0.5"
                  id="anchorOffset_${pd.pole.id}"
                  placeholder="Anchor dist (m)"
                  style="max-width:130px;font-size:13px"
                  onchange="saveGuyOverride(${pd.pole.id}, null, ${activeProject.id}, this.value)">
              </div>
            </div>`;
        }

        html += `
          <div class="card" style="margin-top:6px;background:${cardBg}">
            <div style="padding:10px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border)">
              <div style="display:flex;align-items:center;gap:8px">
                <div style="width:28px;height:28px;border-radius:50%;background:${isEnd?'var(--red-100)':hasGuy?'var(--amber-100)':'var(--teal-50)'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:${isEnd?'var(--red-800)':hasGuy?'var(--amber-800)':'var(--teal-800)'}">${i+1}</div>
                <div>
                  <div style="font-size:14px;font-weight:600">${escHtml(pd.pole.poleNo)}</div>
                  <div class="text-sm text-muted">${escHtml(pd.pole.poleType)} · ${escHtml(pd.pole.poleHeight||'')}</div>
                </div>
              </div>
              <div>${isEnd
                ? '<span class="badge badge-red">End pole</span>'
                : pd.deflection < 5
                  ? '<span class="badge badge-teal">Tangent</span>'
                  : `<span class="badge badge-amber">${pd.deflection.toFixed(1)}°</span>`}
              </div>
            </div>
            <div style="padding:8px 14px;display:grid;grid-template-columns:1fr 1fr;gap:6px;border-bottom:1px solid var(--border)">
              <div><div class="stat-label">Span In</div><div style="font-size:13px;font-weight:500">${spanIn}</div></div>
              <div><div class="stat-label">Span Out</div><div style="font-size:13px;font-weight:500">${spanOut}</div></div>
              ${pd.inB!==null?`<div><div class="stat-label">Bearing In</div><div style="font-size:13px">${pd.inB.toFixed(1)}° ${bearingToCompass(pd.inB)}</div></div>`:'<div></div>'}
              ${pd.outB!==null?`<div><div class="stat-label">Bearing Out</div><div style="font-size:13px">${pd.outB.toFixed(1)}° ${bearingToCompass(pd.outB)}</div></div>`:'<div></div>'}
            </div>
            <div style="padding:10px 14px">${guyBlock}</div>
          </div>`;
      });

      // Guy wire schedule table
      const guyPoles = poleData.filter(p=>p.rule.guy!=='None'||p.isEnd);
      if (guyPoles.length) {
        html += `
          <div class="card" style="margin-top:6px;overflow-x:auto">
            <div class="card-header"><div class="card-title" style="font-size:13px">Guy Wire Schedule — ${escHtml(route.routeName)}</div></div>
            <table class="span-table">
              <thead><tr><th>Pole</th><th>Deflection</th><th>Guy Type</th><th>Direction</th><th>Anchor Dist</th></tr></thead>
              <tbody>
                ${guyPoles.map(pd=>{
                  const isEnd=pd.isEnd;
                  const dir = pd.autoBearing!==null ? `${pd.autoBearing.toFixed(0)}° (${bearingToCompass(pd.autoBearing)})` : isEnd?'Back-stay':'—';
                  return `<tr>
                    <td class="mono">${escHtml(pd.pole.poleNo)}</td>
                    <td class="mono">${isEnd?'—':pd.deflection.toFixed(1)+'°'}</td>
                    <td><span class="badge ${isEnd?'badge-red':pd.rule.badge}">${isEnd?'Dead-end':pd.rule.guy+' Guy'}</span></td>
                    <td class="mono" style="font-size:11px">${dir}</td>
                    <td class="mono" style="font-size:11px" id="anchorCell_${pd.pole.id}">—</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>`;
      }
    });

    html += `<div style="height:80px"></div>`;
    container.innerHTML = html;

    // Load saved guy overrides
    loadGuyOverrides();
  });
}

function saveGuyOverride(poleId, bearingVal, projectId, anchorVal) {
  GuysDB.getByPole(poleId).then(existing => {
    const guy = existing[0] || { poleId, projectId };
    if (bearingVal !== null && bearingVal !== undefined && bearingVal !== '')
      guy.manualBearing = parseFloat(bearingVal);
    if (anchorVal !== null && anchorVal !== undefined && anchorVal !== '')
      guy.anchorOffset = parseFloat(anchorVal);
    guy.updatedAt = new Date().toISOString();
    GuysDB.save(guy).then(() => showToast('Guy direction saved'));
  });
}

function loadGuyOverrides() {
  if (!activeProject) return;
  GuysDB.getByProject(activeProject.id).then(guys => {
    guys.forEach(g => {
      const bInput = document.getElementById('guyOverride_'+g.poleId);
      const aInput = document.getElementById('anchorOffset_'+g.poleId);
      const aCell  = document.getElementById('anchorCell_'+g.poleId);
      if (bInput && g.manualBearing) bInput.value = g.manualBearing;
      if (aInput && g.anchorOffset)  aInput.value = g.anchorOffset;
      if (aCell  && g.anchorOffset)  aCell.textContent = g.anchorOffset + ' m';
    });
  });
}
