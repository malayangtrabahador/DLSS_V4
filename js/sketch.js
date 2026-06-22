// sketch.js – Module 10 v2: Multi-Route Staking Sketch Generator

// ── Overlay toggles (persisted across redraws) ───────────────────────────────
let sketchShowGuys   = true;
let sketchShowAngles = true;

function toggleSketchLayer(layer) {
  if (layer === 'guys')   sketchShowGuys   = !sketchShowGuys;
  if (layer === 'angles') sketchShowAngles = !sketchShowAngles;
  _syncToggleButtons();
  getAllRoutesWithPoles(activeProject.id).then(drawMultiRouteCanvas);
}

function _syncToggleButtons() {
  const gBtn = document.getElementById('toggleGuysBtn');
  const aBtn = document.getElementById('toggleAnglesBtn');
  if (gBtn) {
    gBtn.textContent = sketchShowGuys ? '🔴 Hide Guys' : '🔴 Show Guys';
    gBtn.style.opacity = sketchShowGuys ? '1' : '0.5';
  }
  if (aBtn) {
    aBtn.textContent = sketchShowAngles ? '📐 Hide Angles' : '📐 Show Angles';
    aBtn.style.opacity = sketchShowAngles ? '1' : '0.5';
  }
}

function renderSketch() {
  const container = document.getElementById('sketchContent');
  if (!activeProject) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12h8M12 8l4 4-4 4"/></svg></div>
      <div class="empty-title">No project selected</div>
    </div>`;
    return;
  }
  getAllRoutesWithPoles(activeProject.id).then(routeData => {
    const hasData = routeData.some(rd => rd.poleCount >= 2);
    if (!hasData) {
      container.innerHTML = `<div class="empty-state">
        <div class="empty-icon"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/></svg></div>
        <div class="empty-title">Need at least 2 poles</div>
        <div class="empty-sub">Capture GPS poles to generate the staking sketch</div>
      </div>`;
      return;
    }
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12h8M12 8l4 4-4 4"/></svg>
            Staking Sketch
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button id="toggleGuysBtn"   class="btn btn-sm btn-secondary" onclick="toggleSketchLayer('guys')">🔴 Hide Guys</button>
            <button id="toggleAnglesBtn" class="btn btn-sm btn-secondary" onclick="toggleSketchLayer('angles')">📐 Hide Angles</button>
            <button class="btn btn-sm btn-secondary" onclick="downloadSketch()">⬇ PNG</button>
          </div>
        </div>
        <div style="padding:8px;background:var(--gray-50);overflow-x:auto">
          <canvas id="sketchCanvas" style="display:block;max-width:100%;border-radius:var(--radius-sm)"></canvas>
        </div>
      </div>
      <div class="card" style="margin-top:8px">
        <div class="card-header"><div class="card-title" style="font-size:13px">Legend</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 16px">
          <div style="display:flex;align-items:center;gap:8px"><div style="width:20px;height:3px;background:#0F6E56"></div><span class="text-sm text-muted">Main line</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:20px;height:2px;background:#185FA5;border-top:2px dashed #185FA5"></div><span class="text-sm text-muted">Tap / lateral</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:20px;height:2px;background:#E24B4A;border-top:2px dashed #E24B4A"></div><span class="text-sm text-muted">Guy wire</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:11px;height:11px;border-radius:50%;background:#0F6E56;flex-shrink:0"></div><span class="text-sm text-muted">Tangent</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:11px;height:11px;border-radius:50%;background:#BA7517;flex-shrink:0"></div><span class="text-sm text-muted">Angle</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:11px;height:11px;border-radius:50%;background:#E24B4A;flex-shrink:0"></div><span class="text-sm text-muted">Dead-end</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:11px;height:11px;border-radius:50%;background:#639922;flex-shrink:0"></div><span class="text-sm text-muted">Transformer</span></div>
          <div style="display:flex;align-items:center;gap:8px"><div style="width:11px;height:11px;border-radius:2px;background:#185FA5;flex-shrink:0"></div><span class="text-sm text-muted">Tapping</span></div>
        </div>
      </div>
      <div style="height:80px"></div>`;
    _syncToggleButtons();
    requestAnimationFrame(() => drawMultiRouteCanvas(routeData));
  });
}

function drawMultiRouteCanvas(routeData) {
  const canvas = document.getElementById('sketchCanvas');
  if (!canvas) return;
  const DPR = window.devicePixelRatio || 1;
  const MARGIN = 64, POLE_R = 7, GUY_LEN = 40;

  const allPoles = routeData.flatMap(rd => rd.analysis ? rd.analysis.poles : []);
  if (!allPoles.length) return;

  const lats = allPoles.map(p=>p.latitude);
  const lngs = allPoles.map(p=>p.longitude);
  const minLat=Math.min(...lats), maxLat=Math.max(...lats);
  const minLng=Math.min(...lngs), maxLng=Math.max(...lngs);
  const dLat=maxLat-minLat||0.0001, dLng=maxLng-minLng||0.0001;
  const cosLat=Math.cos(((minLat+maxLat)/2)*Math.PI/180);
  const dLngM=dLng*cosLat, aspect=dLat/dLngM;
  const containerW = canvas.parentElement.clientWidth || 360;
  const W = Math.max(containerW-16, 300);
  const drawW=W-MARGIN*2, drawH=Math.max(Math.min(drawW*aspect,420),160);
  const H=drawH+MARGIN*2;
  canvas.width=W*DPR; canvas.height=H*DPR;
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  const ctx=canvas.getContext('2d');
  ctx.scale(DPR,DPR);

  // Background + grid
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#eeeeec'; ctx.lineWidth=0.5;
  for(let x=MARGIN;x<=W-MARGIN;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=MARGIN;y<=H-MARGIN;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}

  // Convert geographic coords to canvas XY.
  // Lat increases northward → canvas Y decreases (up).
  // Lng increases eastward  → canvas X increases (right). ✓
  function toXY(lat,lng){
    return {
      x: MARGIN + ((lng - minLng) / dLng) * drawW,
      y: MARGIN + (1 - (lat - minLat) / dLat) * drawH
    };
  }

  // Convert a compass bearing to a canvas unit vector (dx, dy).
  // Bearing 0°(N)  → canvas (0,  -1)  [up]
  // Bearing 90°(E) → canvas (1,   0)  [right]
  // Bearing 180°(S)→ canvas (0,  +1)  [down]
  // Bearing 270°(W)→ canvas (-1,  0)  [left]
  function bearingToVec(deg) {
    const r = deg * Math.PI / 180;
    return { dx: Math.sin(r), dy: -Math.cos(r) };
  }

  // Draw the deadman anchor symbol directly in canvas XY — no rotate() calls.
  // Parameters:
  //   cx, cy   : anchor point on canvas (tip of guy wire)
  //   dx, dy   : unit vector pointing FROM pole TO anchor (guy wire direction)
  //              The stem extends in this same direction (deeper into ground).
  //              The T-head arc is perpendicular, convex face toward pole.
  function drawAnchor(cx, cy, dx, dy) {
    // Perpendicular unit vector (rotate 90° CCW: px=-dy, py=dx)
    const px = -dy, py = dx;

    const STEM    = 14;   // rod length beyond anchor point
    const HEAD_W  = 10;   // half-width of T-head
    const HEAD_SAG =  5;  // how much the arc bows (toward the pole side)

    // Stem tip: extends in the guy wire direction beyond the anchor point
    const sx = cx + dx * STEM;
    const sy = cy + dy * STEM;

    // T-head endpoints: perpendicular to guy wire, centred on anchor point
    const ax = cx + px * HEAD_W,  ay = cy + py * HEAD_W;   // left end
    const bx = cx - px * HEAD_W,  by = cy - py * HEAD_W;   // right end

    // Arc control point: bows TOWARD the pole (opposite to dx,dy direction)
    // so convex face of arc faces the incoming guy wire ✓
    const qx = cx - dx * HEAD_SAG;
    const qy = cy - dy * HEAD_SAG;

    ctx.strokeStyle = '#E24B4A';
    ctx.lineWidth   = 1.8;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    // 1. Curved T-head
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(qx, qy, bx, by);
    ctx.stroke();

    // 2. Stem (anchor rod going into ground)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, sy);
    ctx.stroke();
  }

  const ROUTE_COLORS     = ['#0F6E56','#185FA5','#BA7517','#639922','#A32D2D','#5F5E5A'];
  const routeLineStyles  = { 'Main Line':[], 'Lateral':[6,3], 'Tap Line':[6,3], 'Feeder Extension':[], 'Service Drop':[4,4] };

  // ── Draw each route ────────────────────────────────────────────────────────
  routeData.forEach(({ route, analysis }, ri) => {
    if (!analysis || analysis.poles.length < 2) return;
    const { poles, spans, poleData } = analysis;
    const pts       = poles.map(p => ({ ...toXY(p.latitude, p.longitude), pole: p }));
    const lineColor = ROUTE_COLORS[ri % ROUTE_COLORS.length];
    const dashPat   = routeLineStyles[route.routeType] || [];

    // ── Span lines (pole 1 → 2 → … → N) ─────────────────────────────────
    ctx.strokeStyle = lineColor; ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.setLineDash(dashPat);
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i+1].x, pts[i+1].y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // ── Span distance labels ──────────────────────────────────────────────
    ctx.font = `10px -apple-system,sans-serif`; ctx.textAlign = 'center';
    spans.forEach(s => {
      const p1 = pts[s.fromIdx], p2 = pts[s.toIdx];
      const mx = (p1.x+p2.x)/2, my = (p1.y+p2.y)/2;
      const ddx = p2.x-p1.x, ddy = p2.y-p1.y, len = Math.sqrt(ddx*ddx+ddy*ddy)||1;
      const ox = mx + (-ddy/len)*14, oy = my + (ddx/len)*14;
      const label = s.dist.toFixed(1)+' m', tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.roundRect(ox-tw/2-3, oy-7, tw+6, 13, 3); ctx.fill();
      ctx.fillStyle = lineColor; ctx.fillText(label, ox, oy+3);
    });

    // ── Guy wires & anchors ───────────────────────────────────────────────
    if (sketchShowGuys) {
      poleData.forEach((pd, i) => {
        if (!pd.needsGuy) return;
        const pt = pts[i];

        // Collect guy bearing(s) for this pole
        const bearings = [];
        if (pd.isEnd) {
          // End pole backstay: away from the line
          if (i === 0 && poles.length > 1)
            bearings.push((computeBearing(poles[0].latitude, poles[0].longitude,
                                          poles[1].latitude, poles[1].longitude) + 180) % 360);
          else if (i === poles.length - 1 && poles.length > 1)
            bearings.push(computeBearing(poles[i].latitude, poles[i].longitude,
                                         poles[i-1].latitude, poles[i-1].longitude));
        } else if (pd.autoBearing !== null) {
          if (pd.rule.guy === 'Single')
            bearings.push(pd.autoBearing);
          else {
            bearings.push((pd.autoBearing - 15 + 360) % 360);
            bearings.push((pd.autoBearing + 15) % 360);
          }
        }

        bearings.forEach(bearing => {
          // Convert bearing to canvas direction vector
          const { dx, dy } = bearingToVec(bearing);

          // Anchor point = pole + GUY_LEN in that direction
          const ax = pt.x + dx * GUY_LEN;
          const ay = pt.y + dy * GUY_LEN;

          // Guy wire: dashed line from pole to anchor
          ctx.setLineDash([5, 3]);
          ctx.strokeStyle = '#E24B4A'; ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(ax, ay); ctx.stroke();
          ctx.setLineDash([]);

          // Anchor symbol at (ax, ay), oriented along (dx, dy)
          drawAnchor(ax, ay, dx, dy);
        });
      });
    }

    // ── Route name label ──────────────────────────────────────────────────
    if (pts.length > 0) {
      const pt = pts[0];
      ctx.font = `bold 10px -apple-system,sans-serif`; ctx.textAlign = 'left';
      const rl = route.routeName, tw = ctx.measureText(rl).width;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(pt.x+10, pt.y-8, tw+8, 14);
      ctx.fillStyle = lineColor; ctx.fillText(rl, pt.x+14, pt.y+3);
    }

    // ── Poles ─────────────────────────────────────────────────────────────
    const POLE_CLR = {
      Tangent: lineColor, Angle: '#BA7517', 'Dead-end': '#E24B4A',
      Transformer: '#639922', Tapping: '#185FA5', Riser: '#5F5E5A'
    };
    pts.forEach((pt, i) => {
      const pd  = poleData[i];
      const clr = POLE_CLR[pd.pole.poleType] || lineColor;
      const isEnd = pd.isEnd, hasGuy = pd.needsGuy, isTap = pd.pole.poleType === 'Tapping';

      // Halo ring for end/angle poles
      if (isEnd || hasGuy) {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, POLE_R+4, 0, Math.PI*2);
        ctx.fillStyle = isEnd ? 'rgba(226,75,74,0.15)' : 'rgba(186,117,23,0.15)';
        ctx.fill();
      }
      // Pole circle
      ctx.beginPath(); ctx.arc(pt.x, pt.y, POLE_R, 0, Math.PI*2);
      ctx.fillStyle = clr; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

      // Square overlay for tapping poles
      if (isTap) {
        ctx.strokeStyle = '#185FA5'; ctx.lineWidth = 2;
        ctx.strokeRect(pt.x-POLE_R-2, pt.y-POLE_R-2, (POLE_R+2)*2, (POLE_R+2)*2);
      }

      // Pole number label (alternate above/below)
      ctx.font = `bold 10px -apple-system,sans-serif`; ctx.textAlign = 'center';
      const lbl = pt.pole.poleNo, tw = ctx.measureText(lbl).width;
      const ly = (i % 2 === 0) ? pt.y - POLE_R - 10 : pt.y + POLE_R + 16;
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(pt.x-tw/2-3, ly-10, tw+6, 13);
      ctx.fillStyle = clr; ctx.fillText(lbl, pt.x, ly);

      // Deflection angle label (only when angles layer is ON)
      if (sketchShowAngles && !isEnd && hasGuy && pd.deflection > 0) {
        const al = pd.deflection.toFixed(0) + '°';
        const ay = (i % 2 === 0) ? pt.y + POLE_R + 16 : pt.y - POLE_R - 10;
        ctx.font = `10px -apple-system,sans-serif`;
        ctx.fillStyle = '#BA7517'; ctx.fillText(al, pt.x, ay);
      }
    });
  });

  // ── Title block ───────────────────────────────────────────────────────────
  ctx.font = 'bold 11px -apple-system,sans-serif'; ctx.fillStyle = '#085041'; ctx.textAlign = 'left';
  ctx.fillText(activeProject.projectName, 8, 14);
  ctx.font = '10px -apple-system,sans-serif'; ctx.fillStyle = '#888780';
  ctx.fillText(`${activeProject.feeder||''} · ${routeData.length} routes · ${allPoles.length} poles`, 8, 26);

  // ── North arrow ───────────────────────────────────────────────────────────
  const nx = W-22, ny = 22;
  ctx.strokeStyle = '#444441'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(nx, ny+12); ctx.lineTo(nx, ny-12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(nx, ny-12); ctx.lineTo(nx-5, ny-4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(nx, ny-12); ctx.lineTo(nx+5, ny-4); ctx.stroke();
  ctx.font = 'bold 10px -apple-system,sans-serif'; ctx.fillStyle = '#444441'; ctx.textAlign = 'center';
  ctx.fillText('N', nx, ny+24);
}

function downloadSketch() {
  const canvas = document.getElementById('sketchCanvas');
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = (activeProject ? activeProject.projectName.replace(/\s+/g,'_') : 'sketch') + '_staking_sketch.png';
  a.href = canvas.toDataURL('image/png'); a.click();
}
