// projects.js – Module 1 v2: Project + Route Management
let activeProject = null;
let activeRoute   = null;

// ── Philippine pole standards ────────────────────────────────────────────────
const PH_POLE_CLASS    = ['Class 1','Class 2','Class 3','Class 4','Class 5','Class 6','Class 7'];
const PH_POLE_HEIGHT   = ['7.5m (25ft)','9.0m (30ft)','10.5m (35ft)','12.0m (40ft)','13.5m (45ft)','15.0m (50ft)'];
const PH_POLE_MATERIAL = ['Wood (Molave)','Wood (Yakal)','Wood (Apitong)','Concrete (Spun)','Concrete (Solid)','Steel (Tubular)','Steel (Angle)','Fiberglass'];
const CONSTR_STATUS    = ['Proposed','For Approval','Approved','Staked','Constructed','Energized'];
const ROUTE_TYPES      = ['Main Line','Lateral','Tap Line','Feeder Extension','Service Drop'];

// ── PROJECT CRUD ─────────────────────────────────────────────────────────────
function openProjectModal(project) {
  const editing = !!project;
  document.getElementById('editProjectId').value = editing ? project.id : '';
  document.getElementById('projectModalTitle').textContent = editing ? 'Edit Project' : 'New Project';
  ['ProjectNo','ProjectName','Barangay','Municipality','Feeder','Engineer'].forEach(f => {
    document.getElementById('p'+f).value = editing ? (project[f.charAt(0).toLowerCase()+f.slice(1)]||'') : '';
  });
  document.getElementById('pDate').value = editing ? (project.dateSurveyed||'') : new Date().toISOString().split('T')[0];
  document.getElementById('projectModal').classList.add('open');
}

function saveProject() {
  const id   = document.getElementById('editProjectId').value;
  const name = document.getElementById('pProjectName').value.trim();
  if (!name) { showToast('Project name is required'); return; }
  const obj = {
    projectNo:    document.getElementById('pProjectNo').value.trim(),
    projectName:  name,
    barangay:     document.getElementById('pBarangay').value.trim(),
    municipality: document.getElementById('pMunicipality').value.trim(),
    feeder:       document.getElementById('pFeeder').value.trim(),
    engineer:     document.getElementById('pEngineer').value.trim(),
    dateSurveyed: document.getElementById('pDate').value,
    updatedAt:    new Date().toISOString()
  };
  if (id) { obj.id = Number(id); }
  else    { obj.createdAt = new Date().toISOString(); }
  ProjectsDB.save(obj).then(newId => {
    closeModal('projectModal');
    if (!id) {
      obj.id = newId;
      // Auto-create Main Line route for new projects
      const mainRoute = {
        projectId:    newId,
        routeId:      'R01',
        routeName:    'Main Line',
        routeType:    'Main Line',
        parentRouteId: null,
        tapFromPoleId: null,
        createdAt:    new Date().toISOString()
      };
      RoutesDB.save(mainRoute).then(rid => {
        mainRoute.id = rid;
        setActiveProject(obj, mainRoute);
      });
    } else {
      showToast('Project updated');
      renderProjects();
    }
  });
}

function renderProjects() {
  ProjectsDB.getAll().then(projects => {
    const container = document.getElementById('projectList');
    if (!projects.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h7"/><circle cx="17" cy="17" r="4"/><path d="M19 15.5v1.5l1 1"/></svg></div>
          <div class="empty-title">No projects yet</div>
          <div class="empty-sub">Tap + to create your first survey project</div>
        </div>`;
      return;
    }
    projects.sort((a,b) => new Date(b.createdAt||0) - new Date(a.createdAt||0));
    Promise.all(projects.map(p => RoutesDB.getByProject(p.id))).then(routesArr => {
      container.innerHTML = projects.map((p,i) => {
        const routes = routesArr[i] || [];
        const isActive = activeProject && activeProject.id === p.id;
        return `
          <div class="list-item" onclick="selectProject(${p.id})">
            <div class="list-icon teal">
              <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
            </div>
            <div class="list-body">
              <div class="list-title">${escHtml(p.projectName)} ${isActive ? '<span class="badge badge-teal">Active</span>' : ''}</div>
              <div class="list-sub">${p.projectNo||''} · ${p.feeder||''} · ${routes.length} route${routes.length!==1?'s':''}</div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();openProjectModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit</button>
              <button class="btn btn-sm btn-danger"    onclick="event.stopPropagation();confirmDeleteProject(${p.id})">Del</button>
            </div>
          </div>
          ${isActive ? renderRoutesInline(routes, p) : ''}`;
      }).join('');
    });
  });
}

function renderRoutesInline(routes, project) {
  if (!routes.length) return '';
  const sorted = [...routes].sort((a,b) => (a.id||0)-(b.id||0));
  return `
    <div style="background:var(--teal-50);border-left:3px solid var(--teal-400);margin:0 16px 4px 16px;border-radius:0 var(--radius-sm) var(--radius-sm) 0;padding:8px 12px">
      <div style="font-size:11px;font-weight:600;color:var(--teal-800);margin-bottom:6px;text-transform:uppercase;letter-spacing:.5px">Routes</div>
      ${sorted.map(r => {
        const isActiveR = activeRoute && activeRoute.id === r.id;
        return `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;cursor:pointer" onclick="event.stopPropagation();setActiveRoute(${r.id})">
          <div style="width:6px;height:6px;border-radius:50%;background:${isActiveR?'var(--teal-600)':'var(--gray-200)'}"></div>
          <span style="font-size:13px;font-weight:${isActiveR?'600':'400'};color:${isActiveR?'var(--teal-800)':'var(--text)'}">
            ${escHtml(r.routeName)}
          </span>
          <span class="badge badge-gray" style="font-size:10px">${escHtml(r.routeType)}</span>
          ${isActiveR ? '<span class="badge badge-teal" style="font-size:10px">Active</span>' : ''}
          <button class="btn btn-sm btn-secondary" style="padding:2px 7px;font-size:11px;margin-left:auto" onclick="event.stopPropagation();openRouteModal(${r.id})">Edit</button>
          ${sorted.length > 1 ? `<button class="btn btn-sm btn-danger" style="padding:2px 7px;font-size:11px" onclick="event.stopPropagation();confirmDeleteRoute(${r.id})">Del</button>` : ''}
        </div>`;
      }).join('')}
      <button class="btn btn-sm btn-primary" style="margin-top:8px;width:100%;font-size:12px" onclick="event.stopPropagation();openRouteModal(null)">
        + Add Route
      </button>
    </div>`;
}

function selectProject(id) {
  ProjectsDB.get(id).then(p => {
    RoutesDB.getByProject(id).then(routes => {
      const mainRoute = routes.find(r => !r.parentRouteId) || routes[0];
      setActiveProject(p, mainRoute);
    });
  });
}

function setActiveProject(project, route) {
  activeProject = project;
  activeRoute   = route || null;
  document.getElementById('activeProjectBadge').textContent = project.projectName;
  document.getElementById('activeRouteBadge').textContent   = route ? route.routeName : 'No route';
  renderProjects();
  renderPoles();
  renderSpans();
  switchPage('poles', document.querySelectorAll('.nav-item')[1]);
  showToast('Active: ' + project.projectName + (route ? ' › ' + route.routeName : ''));
}

function setActiveRoute(routeId) {
  RoutesDB.get(routeId).then(route => {
    activeRoute = route;
    document.getElementById('activeRouteBadge').textContent = route.routeName;
    renderProjects();
    renderPoles();
    renderSpans();
    showToast('Route: ' + route.routeName);
  });
}

function showProjectPicker() { switchPage('projects', document.querySelectorAll('.nav-item')[0]); }

function confirmDeleteProject(id) {
  document.getElementById('confirmMsg').textContent = 'Delete this project? All routes and poles will also be deleted.';
  document.getElementById('confirmOkBtn').onclick = async () => {
    const routes = await RoutesDB.getByProject(id);
    for (const r of routes) {
      const poles = await PolesDB.getByRoute(r.id);
      for (const p of poles) await PolesDB.delete(p.id);
      await RoutesDB.delete(r.id);
    }
    await ProjectsDB.delete(id);
    if (activeProject && activeProject.id === id) {
      activeProject = null; activeRoute = null;
      document.getElementById('activeProjectBadge').textContent = 'No project';
      document.getElementById('activeRouteBadge').textContent   = 'No route';
    }
    closeModal('confirmModal'); showToast('Project deleted'); renderProjects();
  };
  document.getElementById('confirmModal').classList.add('open');
}

// ── ROUTE CRUD ───────────────────────────────────────────────────────────────
function openRouteModal(routeId) {
  if (!activeProject) { showToast('Select a project first'); return; }
  document.getElementById('editRouteId').value = routeId || '';
  if (routeId) {
    RoutesDB.get(routeId).then(r => {
      document.getElementById('routeModalTitle').textContent = 'Edit Route';
      document.getElementById('rRouteId').value   = r.routeId   || '';
      document.getElementById('rRouteName').value = r.routeName || '';
      document.getElementById('rRouteType').value = r.routeType || 'Main Line';
      document.getElementById('routeModal').classList.add('open');
    });
  } else {
    document.getElementById('routeModalTitle').textContent = 'Add Route';
    RoutesDB.getByProject(activeProject.id).then(routes => {
      document.getElementById('rRouteId').value   = 'R' + String(routes.length+1).padStart(2,'0');
      document.getElementById('rRouteName').value = '';
      document.getElementById('rRouteType').value = 'Lateral';
      document.getElementById('routeModal').classList.add('open');
    });
  }
}

function saveRoute() {
  if (!activeProject) return;
  const id   = document.getElementById('editRouteId').value;
  const name = document.getElementById('rRouteName').value.trim();
  if (!name) { showToast('Route name is required'); return; }
  const obj = {
    projectId:     activeProject.id,
    routeId:       document.getElementById('rRouteId').value.trim(),
    routeName:     name,
    routeType:     document.getElementById('rRouteType').value,
    parentRouteId: null,
    tapFromPoleId: null,
    updatedAt:     new Date().toISOString()
  };
  if (id) { obj.id = Number(id); }
  else    { obj.createdAt = new Date().toISOString(); }
  RoutesDB.save(obj).then(newId => {
    if (!id) obj.id = newId;
    closeModal('routeModal');
    showToast(id ? 'Route updated' : 'Route added');
    renderProjects();
    if (!id) setActiveRoute(obj.id);
  });
}

function confirmDeleteRoute(id) {
  document.getElementById('confirmMsg').textContent = 'Delete this route? All poles on this route will also be deleted.';
  document.getElementById('confirmOkBtn').onclick = async () => {
    const poles = await PolesDB.getByRoute(id);
    for (const p of poles) await PolesDB.delete(p.id);
    await RoutesDB.delete(id);
    if (activeRoute && activeRoute.id === id) {
      RoutesDB.getByProject(activeProject.id).then(routes => {
        activeRoute = routes[0] || null;
        document.getElementById('activeRouteBadge').textContent = activeRoute ? activeRoute.routeName : 'No route';
      });
    }
    closeModal('confirmModal'); showToast('Route deleted'); renderProjects();
  };
  document.getElementById('confirmModal').classList.add('open');
}

// Called from tapping pole flow
function createTapRoute(fromPoleId, fromPoleNo) {
  if (!activeProject) return;
  RoutesDB.getByProject(activeProject.id).then(routes => {
    const tapObj = {
      projectId:     activeProject.id,
      routeId:       'TAP' + String(routes.length+1).padStart(2,'0'),
      routeName:     'Tap from ' + fromPoleNo,
      routeType:     'Tap Line',
      parentRouteId: activeRoute ? activeRoute.id : null,
      tapFromPoleId: fromPoleId,
      createdAt:     new Date().toISOString()
    };
    RoutesDB.save(tapObj).then(rid => {
      tapObj.id = rid;
      closeModal('poleModal');
      showToast('Tap route created — now capturing from ' + fromPoleNo);
      setActiveRoute(rid);
      renderProjects();
      renderPoles();
    });
  });
}
