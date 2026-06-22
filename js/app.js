// app.js – DLSS v2.0 Shell & Navigation

function switchPage(name, navEl) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if (navEl) navEl.classList.add('active');
  const renders = {
    projects: renderProjects, poles: renderPoles,    spans: renderSpans,
    angles:   renderAngles,   sketch: renderSketch,  export: renderExport,
    pdf:      renderPDFPage
  };
  if (renders[name]) renders[name]();
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
  if (id==='poleModal') stopGPS();
}

let _toast=null;
function showToast(msg) {
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.add('show');
  clearTimeout(_toast); _toast=setTimeout(()=>t.classList.remove('show'),2400);
}

function escHtml(str) {
  if(!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function goToExport() { switchPage('export',null); }
function goToPDF()    { switchPage('pdf',null); }

document.addEventListener('DOMContentLoaded', ()=>{
  document.querySelectorAll('.modal-overlay').forEach(ov=>{
    ov.addEventListener('click', e=>{
      if(e.target===ov){ const id=ov.id; if(id==='poleModal') stopGPS(); closeModal(id); }
    });
  });
  renderProjects(); renderPoles();
});
