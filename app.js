const titles={dashboard:"Dashboard",projects:"Proyek",ideas:"Ide & Brief",production:"Produksi Konten",quality:"QC & Evaluasi",youtube:"YouTube",archive:"Arsip",settings:"Pengaturan"};
const content=document.getElementById("content");
const STORAGE_KEY="bangjack_control_center_projects_v1";
const API_URL="https://script.google.com/macros/s/AKfycbx2C4WUex5CBMpMEfgbqhPR6rq13-PXI2gXmtC4Pgb527yQfLzI_Uo-3UHcrY6xK2w/exec";
let projects=loadProjects();
let cloudReadStatus="Memuat data Google Sheets…";
let cloudSyncPromise=null;

function loadProjects(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveProjects(){localStorage.setItem(STORAGE_KEY,JSON.stringify(projects))}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtDate(v){if(!v)return "—";const d=new Date(v.length===10?v+"T00:00:00":v);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}
function updateDashboard(){const el=document.getElementById("activeCount");if(el)el.textContent=String(projects.filter(p=>p.status!=="Selesai").length).padStart(2,"0")}

function fetchCloudProjects(){
 return new Promise((resolve,reject)=>{
  const callback="bjcc_"+Date.now()+"_"+Math.random().toString(36).slice(2);
  const script=document.createElement("script");
  const timer=setTimeout(()=>finish(new Error("Waktu koneksi habis.")),12000);
  function finish(error,data){
   clearTimeout(timer);delete window[callback];script.remove();
   if(error)reject(error);else resolve(data);
  }
  window[callback]=data=>finish(null,data);
  script.onerror=()=>finish(new Error("Tidak dapat menghubungi Google Sheets."));
  script.src=API_URL+"?action=listProjects&callback="+callback;
  document.head.appendChild(script);
 });
}

function syncProjectsFromCloud(){
 if(cloudSyncPromise)return cloudSyncPromise;
 cloudSyncPromise=fetchCloudProjects().then(data=>{
  if(!data||data.success!==true||!Array.isArray(data.projects))throw new Error("Respons database tidak valid.");
  const local=loadProjects(),cloud=data.projects;
  const byId=new Map();
  cloud.forEach(p=>{if(p&&p.id)byId.set(String(p.id),p)});
  local.forEach(p=>{if(p&&p.id&&!byId.has(String(p.id)))byId.set(String(p.id),p)});
  projects=Array.from(byId.values());
  saveProjects();
  cloudReadStatus="Google Sheets terhubung · "+cloud.length+" data cloud";
  updateDashboard();
  if(document.querySelector('[data-page="projects"]')?.classList.contains("active"))renderProjects();
  return true;
 }).catch(err=>{
  cloudReadStatus="Google Sheets belum terbaca · Menampilkan data lokal";
  console.warn("BangJack cloud read:",err);
  if(document.querySelector('[data-page="projects"]')?.classList.contains("active"))renderProjects();
  return false;
 }).finally(()=>{cloudSyncPromise=null});
 return cloudSyncPromise;
}

function page(name){
 document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
 document.getElementById("pageTitle").textContent=titles[name]||"Dashboard";
 closeMenu();
 if(name==="dashboard"){location.hash="";updateDashboard();return}
 location.hash=name;
 if(name==="projects"){renderProjects();return}
 const views={
 ideas:["Tuangkan ide","Tulis apa pun yang ada di kepala. Tidak perlu rapi.","Form ide dan penerjemah kebutuhan masuk tahap berikutnya."],
 production:["Produksi konten","Alur naskah, visual, audio, dan video.","Integrasi mesin produksi menunggu audit backend."],
 quality:["QC & Evaluasi","Catat pemeriksaan, revisi, dan keputusan akhir.","Modul QC akan dihubungkan ke alur Gemini–GPT."],
 youtube:["Distribusi YouTube","Pengelolaan publikasi dan evaluasi channel.","Integrasi YouTube/vidIQ belum diaktifkan."],
 archive:["Arsip","Dokumen, versi naskah, dan aset produksi.","Arsip akan menggunakan Google Drive setelah koneksi disiapkan."],
 settings:["Pengaturan","Preferensi aplikasi dan koneksi layanan.","Kunci API tidak akan disimpan di browser atau APK."]
 };
 const v=views[name]||views.ideas;
 content.innerHTML=`<div class="welcome"><div><div class="eyebrow red">BANGJACK AI STUDIO</div><h1>${v[0]}</h1><p>${v[1]}</p></div><div class="welcome-mark">BJ</div></div><div class="notice"><b>Belum diaktifkan</b><p>${v[2]}</p></div><button class="quick-card back-card" onclick="page('dashboard')"><strong>← Kembali ke Dashboard</strong></button>`;
}

function renderProjects(){
 const active=projects.filter(p=>p.status!=="Selesai").length;
 content.innerHTML=`<div class="page-intro"><div><div class="eyebrow red">WORKSPACE / MANAGEMENT</div><h1>Daftar Proyek</h1><p>Catat dan pantau semua proyek konten BangJack.</p></div><button class="primary-btn" id="addProjectBtn">＋ Proyek Baru</button></div>
 <div class="project-stats"><div class="stat"><span>TOTAL PROYEK</span><strong>${projects.length}</strong></div><div class="stat"><span>SEDANG BERJALAN</span><strong>${active}</strong></div><div class="stat"><span>SELESAI</span><strong>${projects.filter(p=>p.status==="Selesai").length}</strong></div></div>
 <div class="project-toolbar"><input id="projectSearch" type="search" placeholder="Cari nama proyek…"><select id="statusFilter"><option value="">Semua status</option><option>Rencana</option><option>Berjalan</option><option>Ditunda</option><option>Selesai</option></select></div><div id="projectList" class="project-list"></div>
 <div class="storage-note" id="storageNote">${esc(cloudReadStatus)} · Perubahan proyek dari aplikasi masih tersimpan di perangkat ini.</div>
 <div id="projectModal" class="modal-backdrop" hidden><form id="projectForm" class="project-modal"><div class="modal-head"><div><div class="eyebrow red">PROJECT SETUP</div><h2 id="modalTitle">Buat Proyek</h2></div><button type="button" class="icon-btn" id="closeModal" aria-label="Tutup">×</button></div>
 <input type="hidden" id="projectId"><label>Nama proyek *</label><input id="projectName" maxlength="90" required placeholder="Contoh: Horor Pendakian Sabana Lawu">
 <label>Jenis konten</label><select id="projectType"><option>Video panjang</option><option>YouTube Shorts</option><option>Musik</option><option>Fakta / Sejarah</option><option>Lainnya</option></select>
 <label>Status</label><select id="projectStatus"><option>Rencana</option><option>Berjalan</option><option>Ditunda</option><option>Selesai</option></select>
 <label>Target selesai</label><input id="projectDue" type="date"><label>Catatan</label><textarea id="projectNotes" rows="3" maxlength="500" placeholder="Arahan atau catatan singkat…"></textarea>
 <div class="modal-actions"><button type="button" class="secondary-btn" id="cancelModal">Batal</button><button class="primary-btn" type="submit">Simpan Proyek</button></div></form></div>`;
 document.getElementById("addProjectBtn").addEventListener("click",()=>openProjectModal());
 document.getElementById("closeModal").addEventListener("click",closeProjectModal);
 document.getElementById("cancelModal").addEventListener("click",closeProjectModal);
 document.getElementById("projectForm").addEventListener("submit",saveProject);
 document.getElementById("projectSearch").addEventListener("input",renderProjectList);
 document.getElementById("statusFilter").addEventListener("change",renderProjectList);
 renderProjectList();
}

function renderProjectList(){
 const q=document.getElementById("projectSearch").value.toLowerCase(),f=document.getElementById("statusFilter").value;
 const list=projects.filter(p=>(!f||p.status===f)&&(!q||p.name.toLowerCase().includes(q)||p.notes.toLowerCase().includes(q)));
 const el=document.getElementById("projectList");
 if(!list.length){
  el.innerHTML=`<div class="empty-state"><div class="empty-symbol">▣</div><h3>${projects.length?"Tidak ada hasil":"Belum ada proyek"}</h3><p>${projects.length?"Coba ubah kata pencarian atau filter.":"Buat proyek pertama untuk mulai mengatur pekerjaan konten."}</p><button class="primary-btn" id="emptyAddBtn">＋ Buat Proyek</button></div>`;
  const b=document.getElementById("emptyAddBtn");if(b)b.addEventListener("click",()=>openProjectModal());return
 }
 el.innerHTML=list.map(p=>`<article class="project-card"><div class="project-card-top"><span class="status-pill status-${p.status.toLowerCase()}">${esc(p.status)}</span><span class="project-date">Dibuat ${fmtDate(p.createdAt)}</span></div><h3>${esc(p.name)}</h3><div class="project-meta">${esc(p.type)} ${p.dueDate?"· Target "+fmtDate(p.dueDate):""}</div>${p.notes?`<p class="project-notes">${esc(p.notes)}</p>`:""}<div class="project-actions"><button class="secondary-btn" data-edit="${p.id}">Edit</button><button class="danger-btn" data-delete="${p.id}">Hapus</button></div></article>`).join("");
 el.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>openProjectModal(b.dataset.edit)));
 el.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteProject(b.dataset.delete)));
}

function openProjectModal(id){
 const p=projects.find(x=>x.id===id);document.getElementById("projectForm").reset();
 document.getElementById("projectId").value=p?.id||"";
 document.getElementById("projectName").value=p?.name||"";
 document.getElementById("projectType").value=p?.type||"Video panjang";
 document.getElementById("projectStatus").value=p?.status||"Rencana";
 document.getElementById("projectDue").value=p?.dueDate||"";
 document.getElementById("projectNotes").value=p?.notes||"";
 document.getElementById("modalTitle").textContent=p?"Edit Proyek":"Buat Proyek";
 document.getElementById("projectModal").hidden=false;
 document.getElementById("projectName").focus();
}
function closeProjectModal(){document.getElementById("projectModal").hidden=true}

function saveProject(e){
 e.preventDefault();
 const id=document.getElementById("projectId").value,old=projects.find(p=>p.id===id);
 const item={
  id:id||("p_"+Date.now()),
  name:document.getElementById("projectName").value.trim(),
  type:document.getElementById("projectType").value,
  status:document.getElementById("projectStatus").value,
  dueDate:document.getElementById("projectDue").value,
  notes:document.getElementById("projectNotes").value.trim(),
  createdAt:old?.createdAt||new Date().toISOString().slice(0,10)
 };
 if(!item.name)return;
 if(old)projects=projects.map(p=>p.id===id?item:p);else projects.unshift(item);
 try{saveProjects()}catch{alert("Penyimpanan browser penuh atau diblokir. Proyek belum tersimpan.");return}
 closeProjectModal();renderProjects();updateDashboard();
}
function deleteProject(id){
 const p=projects.find(x=>x.id===id);
 if(!p||!confirm("Hapus proyek "+p.name+"?"))return;
 projects=projects.filter(x=>x.id!==id);saveProjects();renderProjects();updateDashboard();
}
function closeMenu(){
 document.getElementById("sidebar").classList.remove("open");
 document.getElementById("scrim").classList.remove("show");
}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>page(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>page(b.dataset.go)));
document.getElementById("menuBtn").addEventListener("click",()=>{
 document.getElementById("sidebar").classList.add("open");
 document.getElementById("scrim").classList.add("show");
});
document.getElementById("scrim").addEventListener("click",closeMenu);
updateDashboard();
syncProjectsFromCloud();
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}

