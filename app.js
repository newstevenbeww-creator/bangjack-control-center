const titles={dashboard:"Dashboard",projects:"Proyek",ideas:"Ide & Brief",production:"Produksi Konten",quality:"QC & Evaluasi",youtube:"YouTube",archive:"Arsip",settings:"Pengaturan"};
const content=document.getElementById("content");
function page(name){
 document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
 document.getElementById("pageTitle").textContent=titles[name]||"Dashboard";
 if(name==="dashboard"){location.hash="";return;}
 const views={
 projects:["Daftar pekerjaan","Tempat mengatur status, prioritas, dan langkah berikutnya.","Modul manajemen proyek akan diaktifkan pada tahap berikutnya."],
 ideas:["Tuangkan ide","Tulis apa pun yang ada di kepala. Tidak perlu rapi.","Form ide dan penerjemah kebutuhan masuk tahap 2."],
 production:["Produksi konten","Alur naskah, visual, audio, dan video.","Integrasi mesin produksi menunggu audit backend."],
 quality:["QC & Evaluasi","Catat pemeriksaan, revisi, dan keputusan akhir.","Modul QC akan dihubungkan ke alur Gemini–GPT yang sudah ada."],
 youtube:["Distribusi YouTube","Pengelolaan publikasi dan evaluasi channel.","Integrasi YouTube/vidIQ belum diaktifkan."],
 archive:["Arsip","Dokumen, versi naskah, dan aset produksi.","Arsip akan menggunakan Google Drive setelah koneksi disiapkan."],
 settings:["Pengaturan","Preferensi aplikasi dan koneksi layanan.","Kunci API tidak akan disimpan di browser atau APK."]
 };
 const v=views[name]; content.innerHTML=`<div class="welcome"><div><div class="eyebrow red">BANGJACK AI STUDIO</div><h1>${v[0]}</h1><p>${v[1]}</p></div><div class="welcome-mark">BJ</div></div><div class="notice"><b>Belum diaktifkan</b><p>${v[2]}</p></div><button class="quick-card" style="margin-top:16px;min-height:auto" onclick="page('dashboard')"><strong>← Kembali ke Dashboard</strong></button>`;
 location.hash=name;
 closeMenu();
}
function closeMenu(){document.getElementById("sidebar").classList.remove("open");document.getElementById("scrim").classList.remove("show")}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>page(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>page(b.dataset.go)));
document.getElementById("menuBtn").addEventListener("click",()=>{document.getElementById("sidebar").classList.add("open");document.getElementById("scrim").classList.add("show")});
document.getElementById("scrim").addEventListener("click",closeMenu);
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
