/**
 * BANGJACK CONTROL CENTER — DATABASE BACKEND v1
 * Spreadsheet-bound Apps Script
 *
 * Jalankan setupDatabase() sekali dari editor Apps Script.
 * Jangan deploy sebagai Web App sebelum pengujian selesai.
 */

const CONFIG = {
  VERSION: "1.0.0",
  PROJECT_SHEET: "Projects",
  LOG_SHEET: "Activity_Log",
  IDEAS_SHEET: "Ideas",
  PRODUCTION_SHEET: "Production",
  QC_SHEET: "Quality_Control",
  DRIVE_SHEET: "Drive_Archive",
  DOCUMENT_SHEET: "Project_Documents",
  EVALUATION_SHEET: "Production_Evaluations",
  EVALUATION_HEADERS: ["id","projectId","version","qualityScore","strengths","obstacles","lessons","nextActions","createdAt"],
  DOCUMENT_HEADERS: ["id","projectId","documentType","title","documentId","url","createdAt","updatedAt"],
  DRIVE_HEADERS: ["projectId","projectName","rootFolderId","rootFolderUrl","briefFolderId","scriptFolderId","visualFolderId","audioFolderId","videoFolderId","qcFolderId","createdAt","updatedAt"],
  OWNER_PROPERTY: "OWNER_EMAIL",
  PROJECT_HEADERS: [
    "id",
    "name",
    "type",
    "status",
    "dueDate",
    "notes",
    "createdAt",
    "updatedAt"
  ],
  LOG_HEADERS: [
    "timestamp",
    "action",
    "projectId",
    "details"
  ],
  IDEA_HEADERS: ["id","title","topic","format","status","brief","createdAt","updatedAt"],
  PRODUCTION_HEADERS: ["id","projectId","scriptStatus","visualStatus","audioStatus","videoStatus","productionStatus","notes","updatedAt"],
  QC_HEADERS: ["id","projectId","version","scriptQC","visualQC","audioQC","decision","notes","updatedAt"],
  STATUSES: ["Rencana", "Berjalan", "Ditunda", "Selesai"],
  TYPES: [
    "Video panjang",
    "YouTube Shorts",
    "Musik",
    "Fakta / Sejarah",
    "Lainnya"
  ]
};

/**
 * JALANKAN SEKALI dari editor Apps Script.
 * Membuat sheet database tanpa menghapus data sheet yang sudah ada.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error("Spreadsheet aktif tidak ditemukan.");
  }

  const ownerEmail = Session.getEffectiveUser().getEmail();

  if (!ownerEmail) {
    throw new Error(
      "Email pemilik tidak terbaca. Jalankan fungsi ini dari akun pemilik spreadsheet."
    );
  }

  PropertiesService.getScriptProperties()
    .setProperty(CONFIG.OWNER_PROPERTY, ownerEmail.toLowerCase());

  ensureSheet_(ss, CONFIG.PROJECT_SHEET, CONFIG.PROJECT_HEADERS);
  ensureSheet_(ss, CONFIG.LOG_SHEET, CONFIG.LOG_HEADERS);
  ensureSheet_(ss, CONFIG.IDEAS_SHEET, CONFIG.IDEA_HEADERS);
  ensureSheet_(ss, CONFIG.PRODUCTION_SHEET, CONFIG.PRODUCTION_HEADERS);
  ensureSheet_(ss, CONFIG.QC_SHEET, CONFIG.QC_HEADERS);
  ensureSheet_(ss, CONFIG.DRIVE_SHEET, CONFIG.DRIVE_HEADERS);
  ensureSheet_(ss, CONFIG.DOCUMENT_SHEET, CONFIG.DOCUMENT_HEADERS);
  ensureSheet_(ss, CONFIG.EVALUATION_SHEET, CONFIG.EVALUATION_HEADERS);

  return {
    success: true,
    message: "Database BangJack Control Center berhasil disiapkan.",
    spreadsheet: ss.getName(),
    owner: ownerEmail,
    sheets: [CONFIG.PROJECT_SHEET, CONFIG.LOG_SHEET, CONFIG.IDEAS_SHEET, CONFIG.PRODUCTION_SHEET, CONFIG.QC_SHEET, CONFIG.DRIVE_SHEET, CONFIG.DOCUMENT_SHEET]
  };
}

/**
 * Endpoint baca / pemeriksaan koneksi.
 * Contoh: ?action=health
 * Contoh: ?action=listProjects
 * Mendukung JSONP melalui parameter callback.
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  // Endpoint lama dipertahankan untuk health check dan pembacaan kompatibilitas.
  if (params.action) {
    try {
      authorize_();
      let result;
      if (params.action === "health") {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        result = { success:true, version:CONFIG.VERSION, spreadsheet:ss.getName(), timestamp:new Date().toISOString() };
      } else if (params.action === "listProjects") {
        result = { success:true, projects:getProjects_() };
      } else {
        throw new Error("Action GET tidak dikenal.");
      }
      return output_(result, params.callback);
    } catch (error) {
      return output_({success:false,error:error.message}, params.callback);
    }
  }
  // Aplikasi utama dijalankan di dalam domain Apps Script agar google.script.run aman.
  authorize_();
  return HtmlService.createTemplateFromFile("Index")
    .evaluate()
    .setTitle("BangJack Control Center")
    .addMetaTag("viewport", "width=device-width, initial-scale=1, viewport-fit=cover");
}

/** Memasukkan file HTML pendukung ke halaman utama. */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/** API yang dipanggil dari Index.html melalui google.script.run. */
function apiListProjects() {
  authorize_();
  return {success:true, projects:getProjects_()};
}

function apiSaveProject(project) {
  authorize_();
  return saveProjectWithDrive_(project || {});
}

function apiDeleteProject(id) {
  authorize_();
  return deleteProject_(id);
}

function apiListIdeas() {
  authorize_();
  return {success:true, ideas:getIdeas_()};
}
function apiSaveIdea(idea) {
  authorize_();
  return saveIdea_(idea || {});
}
function apiDeleteIdea(id) {
  authorize_();
  return deleteIdea_(id);
}
function apiListProduction() { authorize_(); return {success:true, items:getProduction_()}; }
function apiSaveProduction(item) { authorize_(); return saveProduction_(item || {}); }
function apiListQC() { authorize_(); return {success:true, items:getQC_()}; }
function apiSaveQC(item) { authorize_(); return saveQC_(item || {}); }
function apiListDriveArchives() { authorize_(); return {success:true, items:getDriveArchives_()}; }
function apiCreateProjectDrive(projectId) { authorize_(); return createProjectDrive_(projectId); }
function apiListProjectDocuments() { authorize_(); return {success:true, documents:getProjectDocuments_()}; }
function apiSaveProjectDocument(item) { authorize_(); return saveProjectDocument_(item || {}); }
function apiListEvaluations() { authorize_(); return {success:true, items:getEvaluations_()}; }
function apiSaveEvaluation(item) { authorize_(); return saveEvaluation_(item || {}); }

/**
 * Endpoint simpan / hapus proyek.
 *
 * Payload:
 * {"action":"saveProject","project":{"name":"Contoh"}}
 * {"action":"deleteProject","id":"ID_PROYEK"}
 */
function doPost(e) {
  try {
    authorize_();

    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("Data permintaan kosong.");
    }

    const payload = JSON.parse(e.postData.contents);
    let result;

    if (payload.action === "saveProject") {
      result = saveProjectWithDrive_(payload.project || {});

    } else if (payload.action === "deleteProject") {
      result = deleteProject_(payload.id);

    } else {
      throw new Error("Action POST tidak dikenal.");
    }

    return output_(result);

  } catch (error) {
    return output_({
      success: false,
      error: error.message
    });
  }
}

/* =========================
   PROJECT DATABASE
========================= */

function getProjects_() {
  const sheet = getSheet_(CONFIG.PROJECT_SHEET);
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) return [];

  const headers = values[0].map(String);

  return values.slice(1)
    .filter(row => row[0])
    .map(row => {
      const item = {};

      headers.forEach((header, index) => {
        item[header] = normalizeValue_(row[index]);
      });

      return item;
    });
}

function saveProjectWithDrive_(project) {
  const saved = saveProject_(project);
  if (!saved || !saved.success || !saved.project || !saved.project.id) return saved;

  try {
    const archives = getDriveArchives_();
    const exists = archives.some(item => String(item.projectId) === String(saved.project.id));
    if (!exists) {
      saved.archive = createProjectDrive_(saved.project.id).archive;
    }
  } catch (error) {
    // Project data is already saved. Report archive failure separately.
    saved.archiveError = error.message;
  }

  return saved;
}

function saveProject_(project) {
  const name = String(project.name || "").trim();

  if (!name) {
    throw new Error("Nama proyek wajib diisi.");
  }

  if (name.length > 90) {
    throw new Error("Nama proyek maksimal 90 karakter.");
  }

  const type = CONFIG.TYPES.includes(project.type)
    ? project.type
    : "Video panjang";

  const status = CONFIG.STATUSES.includes(project.status)
    ? project.status
    : "Rencana";

  const dueDate = String(project.dueDate || "");

  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    throw new Error("Format target tanggal tidak valid.");
  }

  const notes = String(project.notes || "").trim();

  if (notes.length > 3000) {
    throw new Error("Brief proyek maksimal 3.000 karakter.");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet_(CONFIG.PROJECT_SHEET);
    const rows = sheet.getDataRange().getValues();

    const id = String(project.id || Utilities.getUuid());
    const now = new Date();
    let rowNumber = -1;
    let createdAt = project.createdAt || now.toISOString().slice(0, 10);

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === id) {
        rowNumber = i + 1;
        createdAt = normalizeValue_(rows[i][6]) || createdAt;
        break;
      }
    }

    const record = [
      id,
      safeCell_(name),
      type,
      status,
      dueDate,
      safeCell_(notes),
      createdAt,
      now.toISOString()
    ];

    if (rowNumber > 0) {
      sheet.getRange(rowNumber, 1, 1, record.length)
        .setValues([record]);
    } else {
      sheet.appendRow(record);
    }

    logActivity_(
      rowNumber > 0 ? "UPDATE_PROJECT" : "CREATE_PROJECT",
      id,
      name
    );

    return {
      success: true,
      project: {
        id,
        name,
        type,
        status,
        dueDate,
        notes,
        createdAt,
        updatedAt: now.toISOString()
      }
    };

  } finally {
    lock.releaseLock();
  }
}

function deleteProject_(id) {
  id = String(id || "").trim();

  if (!id) {
    throw new Error("ID proyek tidak ditemukan.");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet_(CONFIG.PROJECT_SHEET);
    const rows = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === id) {
        const projectName = String(rows[i][1]);
        sheet.deleteRow(i + 1);

        logActivity_("DELETE_PROJECT", id, projectName);

        return {
          success: true,
          deletedId: id
        };
      }
    }

    throw new Error("Proyek tidak ditemukan.");

  } finally {
    lock.releaseLock();
  }
}


/* =========================
   IDEAS & BRIEF DATABASE
========================= */
function getIdeas_() {
  const sheet = getSheet_(CONFIG.IDEAS_SHEET);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(row => row[0]).map(row => {
    const item = {};
    headers.forEach((header, index) => item[header] = normalizeValue_(row[index]));
    return item;
  });
}
function saveIdea_(idea) {
  const title = String(idea.title || "").trim();
  if (!title) throw new Error("Judul ide wajib diisi.");
  if (title.length > 120) throw new Error("Judul maksimal 120 karakter.");
  const topic = String(idea.topic || "").trim();
  const format = ["Video panjang","YouTube Shorts","Musik","Fakta / Sejarah","Lainnya"].includes(idea.format) ? idea.format : "Video panjang";
  const status = ["Inbox","Dikembangkan","Siap jadi brief","Ditolak"].includes(idea.status) ? idea.status : "Inbox";
  const brief = String(idea.brief || "").trim();
  if (topic.length > 160 || brief.length > 3000) throw new Error("Topik maksimal 160 dan brief maksimal 3.000 karakter.");
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(CONFIG.IDEAS_SHEET);
    const rows = sheet.getDataRange().getValues();
    const id = String(idea.id || Utilities.getUuid());
    const now = new Date().toISOString();
    let rowNumber = -1, createdAt = idea.createdAt || now;
    for (let i=1;i<rows.length;i++) if (String(rows[i][0])===id) { rowNumber=i+1; createdAt=normalizeValue_(rows[i][6])||createdAt; break; }
    const record=[id,safeCell_(title),safeCell_(topic),format,status,safeCell_(brief),createdAt,now];
    if(rowNumber>0) sheet.getRange(rowNumber,1,1,record.length).setValues([record]); else sheet.appendRow(record);
    logActivity_(rowNumber>0?"UPDATE_IDEA":"CREATE_IDEA",id,title);
    return {success:true,idea:{id,title,topic,format,status,brief,createdAt,updatedAt:now}};
  } finally { lock.releaseLock(); }
}
function deleteIdea_(id) {
  id=String(id||"").trim();
  if(!id) throw new Error("ID ide tidak ditemukan.");
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sheet=getSheet_(CONFIG.IDEAS_SHEET), rows=sheet.getDataRange().getValues();
    for(let i=1;i<rows.length;i++) if(String(rows[i][0])===id) {
      const title=String(rows[i][1]); sheet.deleteRow(i+1);
      logActivity_("DELETE_IDEA",id,title); return {success:true,deletedId:id};
    }
    throw new Error("Ide tidak ditemukan.");
  } finally { lock.releaseLock(); }
}


function getProduction_(){const sh=getSheet_(CONFIG.PRODUCTION_SHEET),v=sh.getDataRange().getValues();if(v.length<2)return [];const h=v[0].map(String);return v.slice(1).filter(r=>r[0]).map(r=>{const x={};h.forEach((k,i)=>x[k]=normalizeValue_(r[i]));return x;});}
function getProductionStatusFromStages_(item){
  const keys=["scriptStatus","visualStatus","audioStatus","videoStatus"];
  const stages=keys.map(k=>item[k]||"Belum mulai").filter(v=>v!=="Tidak diperlukan");
  if(!stages.length)return "Belum mulai";
  const started=stages.some(v=>v==="Dikerjakan"||v==="Selesai");
  if(!started)return "Belum mulai";
  return stages.every(v=>v==="Selesai")?"Siap QC":"Berjalan";
}
function saveProduction_(item){
  const projectId=String(item.projectId||"").trim();
  if(!projectId)throw new Error("Proyek wajib dipilih.");
  const project=getProjects_().find(p=>String(p.id)===projectId);
  if(!project)throw new Error("Proyek tidak ditemukan.");
  const stages=["scriptStatus","visualStatus","audioStatus","videoStatus"];
  const allowed=["Belum mulai","Dikerjakan","Selesai","Tidak diperlukan"];
  stages.forEach(k=>{if(!allowed.includes(item[k]))item[k]="Belum mulai";});
  let status=getProductionStatusFromStages_(item);
  const notes=String(item.notes||"").trim();
  if(notes.length>2000)throw new Error("Catatan maksimal 2.000 karakter.");
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try{
    const sh=getSheet_(CONFIG.PRODUCTION_SHEET),rows=sh.getDataRange().getValues();
    let row=-1,id=String(item.id||Utilities.getUuid());
    for(let i=1;i<rows.length;i++)if(String(rows[i][1])===projectId){row=i+1;id=String(rows[i][0]);break;}
    if(row>0&&status==="Siap QC"&&String(rows[row-1][6])==="Selesai")status="Selesai";
    const now=new Date().toISOString();
    const record=[id,projectId,item.scriptStatus,item.visualStatus,item.audioStatus,item.videoStatus,status,safeCell_(notes),now];
    if(row>0)sh.getRange(row,1,1,record.length).setValues([record]);else sh.appendRow(record);
    logActivity_("UPDATE_PRODUCTION",projectId,project.name+" · "+status);
    return {success:true,item:{id,projectId,scriptStatus:item.scriptStatus,visualStatus:item.visualStatus,audioStatus:item.audioStatus,videoStatus:item.videoStatus,productionStatus:status,notes,updatedAt:now}};
  }finally{lock.releaseLock();}
}


function getQC_(){
  const sh=getSheet_(CONFIG.QC_SHEET),v=sh.getDataRange().getValues();
  if(v.length<2)return [];
  const h=v[0].map(String);
  return v.slice(1).filter(r=>r[0]).map(r=>{const x={};h.forEach((k,i)=>x[k]=normalizeValue_(r[i]));return x;});
}
function saveQC_(item){
  const projectId=String(item.projectId||"").trim();
  if(!projectId)throw new Error("Proyek wajib dipilih.");
  const project=getProjects_().find(p=>String(p.id)===projectId);
  if(!project)throw new Error("Proyek tidak ditemukan.");
  const version=String(item.version||"").trim();
  if(!version||version.length>60)throw new Error("Versi konten wajib diisi (maksimal 60 karakter).");
  const allowed=["Belum diperiksa","Lulus","Revisi"];
  ["scriptQC","visualQC","audioQC"].forEach(k=>{if(!allowed.includes(item[k]))throw new Error("Status pemeriksaan tidak valid.");});
  const decision=["Belum diputuskan","Lulus QC","Perlu revisi"].includes(item.decision)?item.decision:"Belum diputuskan";
  if(decision==="Lulus QC" && ["scriptQC","visualQC","audioQC"].some(k=>item[k]!=="Lulus")) throw new Error("QC belum bisa diluluskan. Pemeriksaan Naskah, Visual, dan Audio harus semuanya berstatus Lulus.");
  const notes=String(item.notes||"").trim();
  if(notes.length>3000)throw new Error("Catatan QC maksimal 3.000 karakter.");
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const sh=getSheet_(CONFIG.QC_SHEET),rows=sh.getDataRange().getValues();
    const id=String(item.id||Utilities.getUuid()),now=new Date().toISOString();
    const productionSheet=getSheet_(CONFIG.PRODUCTION_SHEET),productionRows=productionSheet.getDataRange().getValues();
    let productionRow=-1,stageData=null;
    for(let i=1;i<productionRows.length;i++){
      if(String(productionRows[i][1])!==projectId)continue;
      productionRow=i+1;
      stageData={scriptStatus:productionRows[i][2],visualStatus:productionRows[i][3],audioStatus:productionRows[i][4],videoStatus:productionRows[i][5]};
      break;
    }
    if(decision==="Lulus QC"&&productionRow>0&&getProductionStatusFromStages_(stageData)!=="Siap QC")throw new Error("QC belum bisa diluluskan. Selesaikan semua tahap produksi wajib terlebih dahulu.");
    const record=[id,projectId,safeCell_(version),item.scriptQC,item.visualQC,item.audioQC,decision,safeCell_(notes),now];
    sh.appendRow(record);
    if(productionRow>0){
      const productionStatus=decision==="Lulus QC"?"Selesai":decision==="Perlu revisi"?"Berjalan":getProductionStatusFromStages_(stageData);
      productionSheet.getRange(productionRow,7).setValue(productionStatus);
      productionSheet.getRange(productionRow,9).setValue(now);
    }
    logActivity_("QC_REVIEW",projectId,project.name+" · "+version+" · "+decision);
    return {success:true,item:{id,projectId,version,scriptQC:item.scriptQC,visualQC:item.visualQC,audioQC:item.audioQC,decision,notes,updatedAt:now}};
  }finally{lock.releaseLock();}
}


/* =========================
   PRODUCTION EVALUATION
========================= */
function getEvaluations_() {
  const sh = getSheet_(CONFIG.EVALUATION_SHEET);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(row => row[0]).map(row => {
    const item = {};
    headers.forEach((key, index) => item[key] = normalizeValue_(row[index]));
    return item;
  });
}

function saveEvaluation_(item) {
  const projectId = String(item.projectId || "").trim();
  if (!projectId) throw new Error("Proyek wajib dipilih.");
  const project = getProjects_().find(p => String(p.id) === projectId);
  if (!project) throw new Error("Proyek tidak ditemukan.");

  const production = getProduction_().find(p => String(p.projectId) === projectId);
  if (!production || String(production.productionStatus) !== "Selesai") {
    throw new Error("Evaluasi hanya bisa dibuat setelah proyek berstatus Selesai.");
  }

  const latestQC = getQC_()
    .filter(q => String(q.projectId) === projectId)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  if (!latestQC || latestQC.decision !== "Lulus QC") {
    throw new Error("Evaluasi hanya bisa dibuat setelah QC terakhir berstatus Lulus QC.");
  }

  const version = String(item.version || latestQC.version || "").trim();
  const score = Number(item.qualityScore);
  if (!version || version.length > 60) throw new Error("Versi konten wajib diisi (maksimal 60 karakter).");
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new Error("Nilai kualitas harus 1 sampai 5.");

  const fields = ["strengths", "obstacles", "lessons", "nextActions"];
  const limits = {strengths:2000, obstacles:2000, lessons:2000, nextActions:2000};
  const values = {};
  fields.forEach(key => {
    values[key] = String(item[key] || "").trim();
    if (values[key].length > limits[key]) throw new Error("Setiap catatan evaluasi maksimal 2.000 karakter.");
  });
  if (!values.strengths && !values.obstacles && !values.lessons && !values.nextActions) {
    throw new Error("Isi minimal satu catatan evaluasi.");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_(CONFIG.EVALUATION_SHEET);
    const id = Utilities.getUuid();
    const now = new Date().toISOString();
    sh.appendRow([id, projectId, safeCell_(version), score, safeCell_(values.strengths), safeCell_(values.obstacles), safeCell_(values.lessons), safeCell_(values.nextActions), now]);
    logActivity_("PRODUCTION_EVALUATION", projectId, project.name + " · " + version + " · " + score + "/5");
    return {success:true, item:{id, projectId, version, qualityScore:score, strengths:values.strengths, obstacles:values.obstacles, lessons:values.lessons, nextActions:values.nextActions, createdAt:now}};
  } finally {
    lock.releaseLock();
  }
}

/* =========================
   GOOGLE DRIVE PROJECT ARCHIVE
========================= */

/**
 * Membaca indeks arsip proyek dari sheet Drive_Archive.
 */
function getDriveArchives_() {
  const sheet = getSheet_(CONFIG.DRIVE_SHEET);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(String);
  return values.slice(1)
    .filter(row => row[0])
    .map(row => {
      const item = {};
      headers.forEach((header, index) => {
        item[header] = normalizeValue_(row[index]);
      });
      return item;
    });
}

/**
 * Membuat folder induk dan enam subfolder untuk satu proyek.
 * Aman dijalankan ulang: folder yang sudah ada akan digunakan kembali.
 */
function createProjectDrive_(projectId) {
  projectId = String(projectId || "").trim();
  if (!projectId) throw new Error("ID proyek tidak ditemukan.");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    const project = getProjects_().find(p => String(p.id) === projectId);
    if (!project) throw new Error("Proyek tidak ditemukan.");

    const sheet = getSheet_(CONFIG.DRIVE_SHEET);
    const rows = sheet.getDataRange().getValues();
    const headers = rows[0].map(String);
    let rowNumber = -1;
    let existing = {};

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === projectId) {
        rowNumber = i + 1;
        headers.forEach((header, index) => existing[header] = normalizeValue_(rows[i][index]));
        break;
      }
    }

    const rootName = "[BJCC] " + String(project.name).trim() + " [" + projectId + "]";
    let root = null;

    if (existing.rootFolderId) {
      try {
        root = DriveApp.getFolderById(String(existing.rootFolderId));
      } catch (ignored) {
        root = null;
      }
    }

    if (!root) {
      const matches = DriveApp.getFoldersByName(rootName);
      root = matches.hasNext() ? matches.next() : DriveApp.createFolder(rootName);
    }

    const folders = [
      ["briefFolderId", "01_Brief"],
      ["scriptFolderId", "02_Naskah"],
      ["visualFolderId", "03_Visual"],
      ["audioFolderId", "04_Audio"],
      ["videoFolderId", "05_Video"],
      ["qcFolderId", "06_QC"]
    ];

    const folderIds = {};
    folders.forEach(([key, name]) => {
      let folder = null;
      const savedId = existing[key];

      if (savedId) {
        try {
          folder = DriveApp.getFolderById(String(savedId));
        } catch (ignored) {
          folder = null;
        }
      }

      if (!folder) {
        const matches = root.getFoldersByName(name);
        folder = matches.hasNext() ? matches.next() : root.createFolder(name);
      }
      folderIds[key] = folder.getId();
    });

    const now = new Date().toISOString();
    const createdAt = existing.createdAt || now;
    const record = [
      projectId,
      safeCell_(project.name),
      root.getId(),
      root.getUrl(),
      folderIds.briefFolderId,
      folderIds.scriptFolderId,
      folderIds.visualFolderId,
      folderIds.audioFolderId,
      folderIds.videoFolderId,
      folderIds.qcFolderId,
      createdAt,
      now
    ];

    if (rowNumber > 0) {
      sheet.getRange(rowNumber, 1, 1, record.length).setValues([record]);
    } else {
      sheet.appendRow(record);
    }

    logActivity_("CREATE_DRIVE_ARCHIVE", projectId, project.name);
    return {
      success: true,
      archive: {
        projectId: projectId,
        projectName: project.name,
        rootFolderId: root.getId(),
        rootFolderUrl: root.getUrl(),
        ...folderIds,
        createdAt: createdAt,
        updatedAt: now
      }
    };
  } finally {
    lock.releaseLock();
  }
}


/* =========================
   PROJECT BRIEF & SCRIPT DOCUMENTS
========================= */
function getProjectDocuments_() {
  const sheet = getSheet_(CONFIG.DOCUMENT_SHEET);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(row => row[0]).map(row => {
    const item = {};
    headers.forEach((header, index) => item[header] = normalizeValue_(row[index]));
    return item;
  });
}

function saveProjectDocument_(item) {
  const projectId = String(item.projectId || "").trim();
  const documentType = String(item.documentType || "").trim();
  const title = String(item.title || "").trim();
  const content = String(item.content || "").trim();
  if (!projectId) throw new Error("Pilih proyek terlebih dahulu.");
  if (!["Brief", "Naskah"].includes(documentType)) throw new Error("Jenis dokumen tidak valid.");
  if (!title || title.length > 150) throw new Error("Judul dokumen wajib diisi (maksimal 150 karakter).");
  if (!content) throw new Error("Isi dokumen tidak boleh kosong.");
  if (content.length > 50000) throw new Error("Isi dokumen maksimal 50.000 karakter.");

  const project = getProjects_().find(p => String(p.id) === projectId);
  if (!project) throw new Error("Proyek tidak ditemukan.");

  let archive = getDriveArchives_().find(a => String(a.projectId) === projectId);
  if (!archive) archive = createProjectDrive_(projectId).archive;
  const folderId = documentType === "Brief" ? archive.briefFolderId : archive.scriptFolderId;
  if (!folderId) throw new Error("Folder tujuan dokumen belum tersedia.");
  const folder = DriveApp.getFolderById(String(folderId));

  const sheet = getSheet_(CONFIG.DOCUMENT_SHEET);
  const rows = sheet.getDataRange().getValues();
  const id = String(item.id || Utilities.getUuid());
  let rowNumber = -1, existing = null, createdAt = new Date().toISOString();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === id) {
      rowNumber = i + 1;
      existing = {
        projectId: String(rows[i][1]),
        documentType: String(rows[i][2]),
        documentId: String(rows[i][4]),
        createdAt: normalizeValue_(rows[i][6]) || createdAt
      };
      break;
    }
  }
  if (existing && (existing.projectId !== projectId || existing.documentType !== documentType)) {
    throw new Error("Dokumen tidak cocok dengan proyek atau jenisnya.");
  }

  let documentId = existing && existing.documentId;
  if (documentId) {
    const document = DocumentApp.openById(documentId);
    document.getBody().setText(content);
    document.saveAndClose();
    DriveApp.getFileById(documentId).setName(title);
  } else {
    const document = DocumentApp.create(title);
    document.getBody().setText(content);
    document.saveAndClose();
    documentId = document.getId();
    DriveApp.getFileById(documentId).moveTo(folder);
  }

  const now = new Date().toISOString();
  const url = "https://docs.google.com/document/d/" + documentId + "/edit";
  const record = [id, projectId, documentType, safeCell_(title), documentId, url, createdAt, now];
  if (rowNumber > 0) sheet.getRange(rowNumber, 1, 1, record.length).setValues([record]);
  else sheet.appendRow(record);
  logActivity_("SAVE_" + documentType.toUpperCase(), projectId, title);
  return {success:true, document:{id,projectId,documentType,title,documentId,url,createdAt,updatedAt:now}};
}

/* =========================
   HELPERS
========================= */

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);

  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length)
      .setValues([headers]);

    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold");

    sheet.autoResizeColumns(1, headers.length);
    return;
  }

  const existing = sheet.getRange(
    1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)
  ).getValues()[0].map(String);

  const matches = headers.every((header, index) =>
    existing[index] === header
  );

  if (!matches) {
    throw new Error(
      "Struktur sheet '" + name +
      "' berbeda. Data tidak diubah. Periksa baris pertama sheet."
    );
  }
}

function getSheet_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(name);

  if (!sheet) {
    throw new Error(
      "Sheet '" + name + "' belum ada. Jalankan setupDatabase() dahulu."
    );
  }

  return sheet;
}

function authorize_() {
  const allowedEmail = PropertiesService.getScriptProperties()
    .getProperty(CONFIG.OWNER_PROPERTY);

  // Web app harus di-deploy "Execute as me" dan "Only myself".
  // Pemeriksaan ini memastikan skrip berjalan sebagai pemilik database.
  const effectiveEmail = Session.getEffectiveUser().getEmail();

  if (!allowedEmail || !effectiveEmail) {
    throw new Error("Akun pemilik tidak dapat diverifikasi.");
  }
  if (effectiveEmail.toLowerCase() !== allowedEmail.toLowerCase()) {
    throw new Error("Akses ditolak: akun eksekusi bukan pemilik database.");
  }
}

function logActivity_(action, projectId, details) {
  const sheet = getSheet_(CONFIG.LOG_SHEET);

  sheet.appendRow([
    new Date().toISOString(),
    action,
    projectId,
    safeCell_(details)
  ]);
}

function normalizeValue_(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value == null ? "" : value;
}

function safeCell_(value) {
  const text = String(value == null ? "" : value);

  // Cegah input pengguna diperlakukan sebagai formula spreadsheet.
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function output_(data, callback) {
  const json = JSON.stringify(data);

  if (callback) {
    if (!/^[a-zA-Z_$][0-9a-zA-Z_$\.]*$/.test(callback)) {
      throw new Error("Nama callback tidak valid.");
    }

    return ContentService
      .createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}
function testDatabase() {
  const result = {
    spreadsheet: SpreadsheetApp.getActiveSpreadsheet().getName(),
    projects: getProjects_(),
    projectSheet: !!SpreadsheetApp.getActiveSpreadsheet()
      .getSheetByName("Projects"),
    logSheet: !!SpreadsheetApp.getActiveSpreadsheet()
      .getSheetByName("Activity_Log")
  };

  Logger.log(JSON.stringify(result, null, 2));
}
function testSaveProject() {
  const result = saveProject_({
    name: "TEST BACKEND",
    type: "Video panjang",
    status: "Rencana",
    dueDate: "",
    notes: "Tes koneksi BangJack Control Center"
  });

  Logger.log(JSON.stringify(result, null, 2));
}

function testDriveAccess() {
  const root = DriveApp.getRootFolder();
  const archiveSheet = getSheet_(CONFIG.DRIVE_SHEET);

  const result = {
    driveAccess: true,
    driveRoot: root.getName(),
    archiveSheet: !!archiveSheet,
    archiveRows: Math.max(0, archiveSheet.getLastRow() - 1)
  };

  Logger.log(JSON.stringify(result, null, 2));
}
