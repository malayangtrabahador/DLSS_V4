// spans.js – Module 3 v2: Route-grouped Span Calculator

async function getAllRoutesWithPoles(projectId) {
  const routes = await RoutesDB.getByProject(projectId);
  routes.sort((a,b)=>(a.id||0)-(b.id||0));
  const result = [];
  for (const r of routes) {
    const poles = await PolesDB.getByRoute(r.id);
    poles.sort((a,b)=>(a.sequence||0)-(b.sequence||0));
    result.push({ route:r, analysis: poles.length>=2 ? analyseRoute(poles) : null, poleCount:poles.length });
  }
  return result;
}

function renderSpans() {
  const container = document.getElementById('spansContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg></div>
      <div class="empty-title">No project selected</div>
    </div>`;
    return;
  }

  getAllRoutesWithPoles(activeProject.id).then(routeData => {
    if (!routeData.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-title">No routes found</div></div>`;
      return;
    }

    let projectTotal = 0;
    routeData.forEach(rd => { if(rd.analysis) projectTotal += rd.analysis.total; });

    let html = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>
            Span Summary
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-label">Project Total</div>
            <div class="stat-value">${(projectTotal/1000).toFixed(3)}<span class="stat-unit"> km</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Routes</div>
            <div class="stat-value">${routeData.length}</div>
          </div>
        </div>
      </div>`;

    routeData.forEach(({ route, analysis, poleCount }) => {
      const routeTypeColor = { 'Main Line':'var(--teal-600)', 'Lateral':'var(--blue-600)', 'Tap Line':'var(--amber-600)', 'Feeder Extension':'var(--teal-600)', 'Service Drop':'var(--gray-600)' };
      const color = routeTypeColor[route.routeType] || 'var(--teal-600)';
      const isActiveR = activeRoute && activeRoute.id === route.id;

      html += `
        <div class="section-label" style="display:flex;align-items:center;justify-content:space-between">
          <span>${escHtml(route.routeName)}</span>
          <span class="badge badge-gray" style="font-size:10px">${escHtml(route.routeType)}</span>
        </div>`;

      if (!analysis || poleCount < 2) {
        html += `<div class="card" style="margin-top:0"><div style="padding:14px 16px;font-size:13px;color:var(--text-muted)">${poleCount < 2 ? 'Need at least 2 poles to compute spans.' : 'No poles on this route.'}</div></div>`;
        return;
      }

      const { spans, total, avg, longest, longestIdx, ruling } = analysis;

      html += `
        <div class="card" style="margin-top:0">
          <div class="stat-grid" style="padding:12px 14px">
            <div class="stat-card">
              <div class="stat-label">Route Length</div>
              <div class="stat-value" style="font-size:18px">${total.toFixed(0)}<span class="stat-unit"> m</span></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Avg Span</div>
              <div class="stat-value" style="font-size:18px">${avg.toFixed(1)}<span class="stat-unit"> m</span></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Longest</div>
              <div class="stat-value" style="font-size:18px;color:var(--amber-600)">${longest.toFixed(1)}<span class="stat-unit"> m</span></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Ruling Span</div>
              <div class="stat-value" style="font-size:18px">${ruling.toFixed(1)}<span class="stat-unit"> m</span></div>
            </div>
          </div>
          <div style="overflow-x:auto;padding:0 2px 4px">
            <table class="span-table" style="min-width:300px">
              <thead><tr>
                <th>Span</th><th>Distance</th><th>Bearing</th><th>Dir</th>
              </tr></thead>
              <tbody>
                ${spans.map((s,i) => `<tr class="${i===longestIdx?'span-highlight':''}">
                  <td class="mono">${escHtml(s.from)}–${escHtml(s.to)}</td>
                  <td class="mono"><strong>${s.dist.toFixed(1)} m</strong>${i===longestIdx?' <span class="badge badge-amber" style="font-size:10px">Longest</span>':''}</td>
                  <td class="mono">${s.bearing.toFixed(1)}°</td>
                  <td style="color:var(--text-muted)">${bearingToCompass(s.bearing)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div style="padding:10px 14px;font-size:12px;color:var(--text-muted)">
            ${longest>60?'⚠ Longest span exceeds 60m — review sag/clearance':longest>50?'⚠ Longest span >50m — verify clearance':'✓ All spans within standard range'}
          </div>
        </div>`;
    });

    html += `<div style="height:80px"></div>`;
    container.innerHTML = html;
  });
}
