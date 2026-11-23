const fs = require('fs');
const path = require('path');

const filePath = '/home/abdelarhman/Desktop/RIWAQ/marketing/comparison.html';
let html = fs.readFileSync(filePath, 'utf8');

// 1. Add CSS for Publishing Tracker
const trackerCss = `
/* ==========================================
   Publishing Tracker Styles
   ========================================== */
.campaign-tracker-bar {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 18px;
  padding: 20px 28px;
  margin-bottom: 28px;
  box-shadow: 0 4px 20px -5px rgba(0,0,0,0.05);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
}
.tracker-info {
  display: flex;
  align-items: center;
  gap: 14px;
}
.tracker-icon {
  font-size: 32px;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
}
.tracker-title {
  display: block;
  font-size: 19px;
  font-weight: 900;
  color: #0F172A;
  margin-bottom: 3px;
}
.tracker-sub {
  font-size: 14px;
  color: #64748B;
  font-weight: 600;
}
.tracker-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.stat-pill {
  padding: 10px 18px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 90px;
}
.published-stat {
  background: #ECFDF5;
  border: 1.5px solid #A7F3D0;
}
.published-stat .stat-num {
  font-family: 'Space Mono', monospace;
  font-size: 20px;
  font-weight: 900;
  color: #059669;
}
.published-stat .stat-label {
  font-size: 12px;
  font-weight: 800;
  color: #047857;
}
.pending-stat {
  background: #FFFBEB;
  border: 1.5px solid #FDE68A;
}
.pending-stat .stat-num {
  font-family: 'Space Mono', monospace;
  font-size: 20px;
  font-weight: 900;
  color: #D97706;
}
.pending-stat .stat-label {
  font-size: 12px;
  font-weight: 800;
  color: #B45309;
}
.total-stat {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
}
.total-stat .stat-num {
  font-family: 'Space Mono', monospace;
  font-size: 20px;
  font-weight: 900;
  color: #475569;
}
.total-stat .stat-label {
  font-size: 12px;
  font-weight: 800;
  color: #64748B;
}
.btn-reset-tracker {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  color: #64748B;
  font-family: 'Cairo', sans-serif;
  font-size: 13px;
  font-weight: 800;
  padding: 10px 16px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-reset-tracker:hover {
  background: #FEE2E2;
  border-color: #FCA5A5;
  color: #DC2626;
}

/* Card Published States */
.card {
  position: relative;
  transition: all 0.25s ease;
}
.card.is-published {
  border-color: #10B981 !important;
  box-shadow: 0 10px 30px -10px rgba(16, 185, 129, 0.25) !important;
}
.card-img-wrap {
  position: relative;
}
.published-badge-ribbon {
  display: none;
  position: absolute;
  top: 20px;
  right: 20px;
  background: #059669;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 900;
  padding: 6px 14px;
  border-radius: 999px;
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.35);
  z-index: 10;
  letter-spacing: 0.3px;
}
.card.is-published .published-badge-ribbon {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Status Row inside Card Body */
.card-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 10px;
  flex-wrap: wrap;
}
.card-top-row .style-badge {
  margin-bottom: 0 !important;
}

/* Toggle Checkbox Button */
.btn-publish-toggle {
  background: #FFFFFF;
  border: 1.5px solid #CBD5E1;
  color: #475569;
  font-family: 'Cairo', sans-serif;
  font-size: 13px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
  user-select: none;
}
.btn-publish-toggle:hover {
  border-color: #2563EB;
  color: #2563EB;
  background: #EFF6FF;
}
.checkbox-icon {
  width: 18px;
  height: 18px;
  border: 2px solid #94A3B8;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: transparent;
  background: #FFFFFF;
  transition: all 0.2s ease;
}
.btn-publish-toggle.active {
  background: #ECFDF5 !important;
  border-color: #10B981 !important;
  color: #059669 !important;
}
.btn-publish-toggle.active .checkbox-icon {
  background: #059669;
  border-color: #059669;
  color: #FFFFFF;
  font-weight: 900;
}
`;

if (!html.includes('.campaign-tracker-bar')) {
  html = html.replace('</style>', `${trackerCss}\n</style>`);
}

// 2. Replace Filter Bar and Add Tracker Bar
const oldFilterBarRegex = /<div class="filter-bar">[\s\S]*?<\/div>/i;

const newTrackerAndFilterBarHtml = `
  <!-- CAMPAIGN PUBLISHING TRACKER -->
  <div class="campaign-tracker-bar">
    <div class="tracker-info">
      <div class="tracker-icon">🚀</div>
      <div>
        <span class="tracker-title">متابعة خطة النشر الإعلاني</span>
        <span class="tracker-sub">علّم على أي بوستر بمجرد نشره لتجنب التكرار وتتبع خطتك (يُحفظ تلقائياً في متصفحك)</span>
      </div>
    </div>
    <div class="tracker-stats">
      <div class="stat-pill published-stat">
        <span class="stat-num" id="stat-published-count">0</span>
        <span class="stat-label">تم نشرها ✓</span>
      </div>
      <div class="stat-pill pending-stat">
        <span class="stat-num" id="stat-pending-count">24</span>
        <span class="stat-label">متبقية للنشر ⏳</span>
      </div>
      <div class="stat-pill total-stat">
        <span class="stat-num">24</span>
        <span class="stat-label">إجمالي البوسترات</span>
      </div>
      <button class="btn-reset-tracker" onclick="resetPublishedTracker()" title="إعادة ضبط الكل كغير منشور">🔄 تصفير النشر</button>
    </div>
  </div>

  <div class="filter-bar">
    <button class="filter-btn active" data-filter="all" onclick="filterGallery('all')">عرض الكل (24)</button>
    <button class="filter-btn" data-filter="grid-sec" onclick="filterGallery('grid-sec')">📐 النمط الشبكي (11)</button>
    <button class="filter-btn" data-filter="manifesto-sec" onclick="filterGallery('manifesto-sec')">📰 المانيفستو (13)</button>
    <button class="filter-btn" data-filter="published" onclick="filterGallery('published')" style="border-color:#10B981; color:#059669;">🟢 المنشور فقط (<span id="btn-pub-count">0</span>)</button>
    <button class="filter-btn" data-filter="pending" onclick="filterGallery('pending')" style="border-color:#F59E0B; color:#D97706;">⏳ المتبقي فقط (<span id="btn-unpub-count">24</span>)</button>
  </div>
`;

html = html.replace(oldFilterBarRegex, newTrackerAndFilterBarHtml);

// 3. Update each Card with data-poster-id, ribbon, and status row toggle
const posterIds = {
  'poster-3a-anti-piracy.png': 'p-3a',
  'poster-3b-exam-system.png': 'p-3b',
  'poster-3c-instant-payout.png': 'p-3c',
  'poster-3d-assistant-control.png': 'p-3d',
  'poster-3e-module-sales.png': 'p-3e',
  'poster-3f-coupons-discounts.png': 'p-3f',
  'poster-3g-lesson-discussions.png': 'p-3g',
  'poster-3h-lesson-attachments.png': 'p-3h',
  'poster-3i-student-progress.png': 'p-3i',
  'poster-3j-support-tickets.png': 'p-3j',
  'style-3-architectural-grid.png': 'p-3-found',
  'poster-4a-financial-arithmetic.png': 'p-4a',
  'poster-4b-data-privacy.png': 'p-4b',
  'poster-4c-institutional-leap.png': 'p-4c',
  'poster-4d-free-trap.png': 'p-4d',
  'poster-4e-digital-asset.png': 'p-4e',
  'poster-4f-student-experience.png': 'p-4f',
  'poster-4g-free-trial.png': 'p-4g',
  'poster-4h-premium-positioning.png': 'p-4h',
  'poster-4i-goodbye-center-drama.png': 'p-4i',
  'poster-4j-google-seo.png': 'p-4j',
  'poster-4k-student-reviews.png': 'p-4k',
  'poster-4l-egp-pricing.png': 'p-4l',
  'style-4-editorial-manifesto.png': 'p-4-found'
};

for (const [imgName, id] of Object.entries(posterIds)) {
  // Regex to match the card containing imgName
  // We want to transform:
  // <div class="card">
  //   <div class="card-img-wrap">
  //     <img src="imgName" ...>
  //   </div>
  //   <div class="card-body">
  //     <div>
  //       <span class="style-badge ...">...</span>
  
  const cardRegex = new RegExp(
    `(<div class=["']card["'])(\\s*>\\s*<div class=["']card-img-wrap["']>\\s*<img[^>]*src=["']${imgName}["'][^>]*>\\s*<\\/div>\\s*<div class=["']card-body["']>\\s*<div>\\s*)(<span class=["']style-badge[^"']*["']>[^<]*<\\/span>)`,
    'i'
  );

  const match = html.match(cardRegex);
  if (match) {
    const replacement = `<div class="card" data-poster-id="${id}">
        <div class="card-img-wrap">
          <div class="published-badge-ribbon">✓ تم النشر</div>
          <img src="${imgName}">
        </div>
        <div class="card-body">
          <div>
            <div class="card-top-row">
              ${match[3]}
              <button class="btn-publish-toggle" onclick="togglePublish('${id}')">
                <span class="checkbox-icon">✓</span>
                <span class="publish-label">تحديد كـ تم النشر</span>
              </button>
            </div>`;
    
    html = html.replace(cardRegex, replacement);
    console.log(`Updated card for: ${imgName} (ID: ${id})`);
  } else {
    console.warn(`Card not matched for replacement: ${imgName}`);
  }
}

// 4. Update the JavaScript in comparison.html
const updatedScript = `
// ==========================================
// Publishing Tracker & Gallery Filter Logic
// ==========================================
const STORAGE_KEY = 'riwaq_published_posters_v1';
let publishedSet = new Set();
let currentFilter = 'all';

// Load published set from localStorage
function loadPublished() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      publishedSet = new Set(JSON.parse(raw));
    }
  } catch (e) {
    publishedSet = new Set();
  }
  updateAllCardsUI();
  updateStats();
}

// Save published set to localStorage
function savePublished() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...publishedSet]));
  } catch (e) {}
  updateStats();
}

// Toggle published state for a specific poster
function togglePublish(id) {
  if (publishedSet.has(id)) {
    publishedSet.delete(id);
  } else {
    publishedSet.add(id);
  }
  savePublished();
  updateCardUI(id);
  
  // Re-apply filter if in published/pending mode
  if (currentFilter === 'published' || currentFilter === 'pending') {
    filterGallery(currentFilter);
  }
}

// Update single card UI
function updateCardUI(id) {
  const card = document.querySelector(\`.card[data-poster-id="\${id}"]\`);
  if (!card) return;

  const isPub = publishedSet.has(id);
  const btn = card.querySelector('.btn-publish-toggle');
  const label = btn ? btn.querySelector('.publish-label') : null;

  if (isPub) {
    card.classList.add('is-published');
    if (btn) btn.classList.add('active');
    if (label) label.innerText = '✓ تم النشر مسبقاً';
  } else {
    card.classList.remove('is-published');
    if (btn) btn.classList.remove('active');
    if (label) label.innerText = 'تحديد كـ تم النشر';
  }
}

// Update all cards UI
function updateAllCardsUI() {
  document.querySelectorAll('.card[data-poster-id]').forEach(card => {
    const id = card.getAttribute('data-poster-id');
    updateCardUI(id);
  });
}

// Update stats numbers in header and filter buttons
function updateStats() {
  const total = 24;
  const count = publishedSet.size;
  const pending = total - count;

  const statPub = document.getElementById('stat-published-count');
  const statPending = document.getElementById('stat-pending-count');
  const btnPub = document.getElementById('btn-pub-count');
  const btnUnpub = document.getElementById('btn-unpub-count');

  if (statPub) statPub.innerText = count;
  if (statPending) statPending.innerText = pending;
  if (btnPub) btnPub.innerText = count;
  if (btnUnpub) btnUnpub.innerText = pending;
}

// Reset all published tracker
function resetPublishedTracker() {
  if (confirm('هل أنت متأكد من إعادة ضبط حالة النشر لجميع البوسترات كغير منشورة؟')) {
    publishedSet.clear();
    savePublished();
    updateAllCardsUI();
    filterGallery(currentFilter);
  }
}

// Copy ad copy text to clipboard
function copyAdText(btn) {
  const box = btn.closest('.ad-copy-box');
  const text = box.querySelector('.ad-copy-text').innerText;
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.innerHTML;
    btn.innerHTML = '✓ تم النسخ للحافظة!';
    btn.style.background = '#059669';
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.style.background = '#0F172A';
    }, 2500);
  }).catch(err => {
    alert('فشل النسخ التلقائي، يرجى التحديد والنسخ يدوياً');
  });
}

// Filter Gallery function
function filterGallery(category) {
  currentFilter = category;
  const btns = document.querySelectorAll('.filter-btn');
  btns.forEach(b => {
    if (b.getAttribute('data-filter') === category) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });

  const gridSec = document.getElementById('grid-sec');
  const manifestoSec = document.getElementById('manifesto-sec');
  const allCards = document.querySelectorAll('.card[data-poster-id]');

  if (category === 'all') {
    gridSec.style.display = 'block';
    manifestoSec.style.display = 'block';
    allCards.forEach(c => c.style.display = 'flex');
  } else if (category === 'grid-sec') {
    gridSec.style.display = 'block';
    manifestoSec.style.display = 'none';
    allCards.forEach(c => c.style.display = 'flex');
  } else if (category === 'manifesto-sec') {
    gridSec.style.display = 'none';
    manifestoSec.style.display = 'block';
    allCards.forEach(c => c.style.display = 'flex');
  } else if (category === 'published') {
    gridSec.style.display = 'block';
    manifestoSec.style.display = 'block';
    allCards.forEach(c => {
      const id = c.getAttribute('data-poster-id');
      c.style.display = publishedSet.has(id) ? 'flex' : 'none';
    });
  } else if (category === 'pending') {
    gridSec.style.display = 'block';
    manifestoSec.style.display = 'block';
    allCards.forEach(c => {
      const id = c.getAttribute('data-poster-id');
      c.style.display = !publishedSet.has(id) ? 'flex' : 'none';
    });
  }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  loadPublished();
});
`;

// Replace script block in comparison.html
const oldScriptRegex = /<script>[\s\S]*?<\/script>/i;
html = html.replace(oldScriptRegex, `<script>\n${updatedScript}\n</script>`);

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully injected publishing tracker into comparison.html!');
