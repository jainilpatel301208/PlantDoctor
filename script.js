// ============ CONFIG ============
// Default deployed Cloudflare Worker proxy URL (see worker.js for setup steps).
// Visitors use your connected Dify agent automatically unless they enter a personal key.
const WORKER_URL = 'https://plant-doctor-proxy.plantdoctor.workers.dev';
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const JOURNAL_STORAGE_KEY = 'plantdoctor_journal_v2';
const HISTORY_STORAGE_KEY = 'plantdoctor_history_v2';
const MAX_HISTORY_ITEMS = 15;
const GBIF_PLANT_KINGDOM_KEY = 6; // Plantae

// ============ HEADLINE & HERO ENTRANCE ============
const headlineEl = document.getElementById('headline');
const headlineText = headlineEl.textContent.trim();
headlineEl.textContent = '';
headlineText.split(/\s+/).forEach((w, i) => {
  const span = document.createElement('span');
  span.className = 'bword';
  span.style.transitionDelay = (i * 80) + 'ms';
  span.textContent = w;
  headlineEl.appendChild(span);
  headlineEl.appendChild(document.createTextNode(' '));
});

window.addEventListener('load', () => {
  requestAnimationFrame(() => {
    document.querySelectorAll('.bword').forEach(w => w.classList.add('in'));
  });
  [
    ['r-badge', 180],
    ['r-sub', 420],
    ['r-cta', 640],
    ['r-stats', 820],
    ['r-trust', 980],
  ].forEach(([id, delay]) => {
    const el = document.getElementById(id);
    if (el) setTimeout(() => el.classList.add('in'), delay);
  });
});

// Intersection-triggered rise for capabilities
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      const delayMap = { 'c-eyebrow': 0, 'c-heading': 90, 'c1': 200, 'c2': 300, 'c3': 400 };
      const d = delayMap[e.target.id] || 0;
      setTimeout(() => e.target.classList.add('in'), d);
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.15 });
['c-eyebrow', 'c-heading', 'c1', 'c2', 'c3'].forEach(id => {
  const el = document.getElementById(id);
  if (el) io.observe(el);
});

// Scan tags sync with scan-line sweep (4.2s loop)
function cycleTags() {
  const tags = ['tag1', 'tag2', 'tag3'];
  const timings = [900, 1900, 2900];
  tags.forEach((id, i) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.classList.add('show');
    }, timings[i]);
  });
  setTimeout(() => {
    tags.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('show');
    });
  }, 3600);
}
cycleTags();
setInterval(cycleTags, 4200);

// ============ TOAST ============
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ============ HELPERS ============
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

// ============ STATE ============
const state = {
  attachedFile: null,
  attachedFilename: '',
  attachedIsPdf: false,
  previewDataUrl: '',
  cameraStream: null,
  conversationId: '',
  lastDiagnosis: null,
  lastPlantContext: '',
  isSampleMode: false,
  journalEntries: loadJsonStorage(JOURNAL_STORAGE_KEY, []),
  scanHistory: loadJsonStorage(HISTORY_STORAGE_KEY, []),
};

function updateCounters() {
  document.getElementById('journal-count').textContent = state.journalEntries.length;
  document.getElementById('history-count').textContent = state.scanHistory.length;
}
updateCounters();

// ============ NAVIGATION & MOBILE MENU ============
const navToggle = document.getElementById('nav-toggle');
const mobileMenu = document.getElementById('mobile-menu');

function closeMobileMenu() {
  mobileMenu.hidden = true;
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  const isOpen = !mobileMenu.hidden;
  mobileMenu.hidden = isOpen;
  navToggle.setAttribute('aria-expanded', String(!isOpen));
});

function scrollToWorkspace() {
  document.getElementById('workspace').scrollIntoView({ behavior: 'smooth' });
}

['nav-scan', 'nav-cta', 'hero-scan-btn'].forEach(id => {
  document.getElementById(id).addEventListener('click', (e) => {
    e.preventDefault();
    closeMobileMenu();
    scrollToWorkspace();
  });
});

document.getElementById('nav-capabilities').addEventListener('click', (e) => {
  e.preventDefault();
  closeMobileMenu();
  document.getElementById('capabilities').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('nav-library').addEventListener('click', (e) => { e.preventDefault(); openInfo('library'); });
document.getElementById('nav-journal').addEventListener('click', (e) => { e.preventDefault(); openInfo('journal'); });
document.getElementById('nav-history').addEventListener('click', (e) => { e.preventDefault(); openInfo('history'); });
document.getElementById('open-journal-inline').addEventListener('click', () => openInfo('journal'));
document.getElementById('open-history-inline').addEventListener('click', () => openInfo('history'));
document.getElementById('footer-privacy').addEventListener('click', (e) => { e.preventDefault(); openInfo('privacy'); });
document.getElementById('footer-terms').addEventListener('click', (e) => { e.preventDefault(); openInfo('terms'); });
document.getElementById('footer-contact').addEventListener('click', (e) => { e.preventDefault(); openInfo('contact'); });

mobileMenu.querySelectorAll('.mobile-link').forEach(item => {
  item.addEventListener('click', (e) => {
    const action = item.dataset.action;
    closeMobileMenu();
    if (action === 'scan') {
      e.preventDefault();
      scrollToWorkspace();
    } else if (action === 'capabilities') {
      e.preventDefault();
      document.getElementById('capabilities').scrollIntoView({ behavior: 'smooth' });
    } else if (action === 'library' || action === 'journal' || action === 'history') {
      openInfo(action);
    }
  });
});

// ============ 3-STEP PROGRESS GUIDE ============
function setStep(activeNum) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('step-' + n);
    el.classList.remove('active', 'done');
    if (n < activeNum) el.classList.add('done');
    else if (n === activeNum) el.classList.add('active');
  });
}

// ============ SOURCE MODE TABS ============
const modeTabs = [
  { tab: 'tab-upload', panel: 'mode-upload', mode: 'upload' },
  { tab: 'tab-camera', panel: 'mode-camera', mode: 'camera' },
  { tab: 'tab-url', panel: 'mode-url', mode: 'url' },
];

function switchInputMode(targetMode) {
  modeTabs.forEach(({ tab, panel, mode }) => {
    const active = mode === targetMode;
    const tabEl = document.getElementById(tab);
    const panelEl = document.getElementById(panel);
    tabEl.classList.toggle('active', active);
    tabEl.setAttribute('aria-selected', String(active));
    panelEl.hidden = !active;
  });
}

modeTabs.forEach(({ tab, mode }) => {
  document.getElementById(tab).addEventListener('click', () => switchInputMode(mode));
});

// ============ FILE ATTACHMENT & PREVIEW ============
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const nativeCameraInput = document.getElementById('native-camera-input');
const previewWrap = document.getElementById('preview-wrap');
const previewImg = document.getElementById('preview-img');
const pdfPreview = document.getElementById('pdf-preview');
const previewName = document.getElementById('preview-name');
const previewSize = document.getElementById('preview-size');
const analyzeBtn = document.getElementById('analyze-btn');
const resetScanBtn = document.getElementById('reset-scan-btn');

function isValidUpload(file) {
  if (!file) return false;
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const isImage = type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(name);
  const isPdf = type === 'application/pdf' || name.endsWith('.pdf');
  if (!isImage && !isPdf) {
    showToast('Please choose a JPG, PNG, WEBP image or PDF document.');
    return false;
  }
  if (file.size > MAX_FILE_BYTES) {
    showToast('File exceeds the 10 MB limit. Please upload a smaller photo or PDF.');
    return false;
  }
  return true;
}

function attachFile(blobOrFile, filename) {
  const effectiveFile = blobOrFile;
  const name = filename || effectiveFile.name || 'leaf-photo.jpg';
  if (!isValidUpload(new File([effectiveFile], name, { type: effectiveFile.type || 'image/jpeg' }))) return;

  const isPdf = effectiveFile.type === 'application/pdf' || name.toLowerCase().endsWith('.pdf');
  state.attachedFile = effectiveFile;
  state.attachedFilename = name;
  state.attachedIsPdf = isPdf;
  state.isSampleMode = false;
  state.conversationId = '';

  previewName.textContent = name;
  previewSize.textContent = formatBytes(effectiveFile.size);
  previewWrap.hidden = false;
  resetScanBtn.hidden = false;
  analyzeBtn.disabled = false;
  setStep(1);

  if (isPdf) {
    previewImg.hidden = true;
    previewImg.src = '';
    pdfPreview.hidden = false;
    state.previewDataUrl = '';
  } else {
    pdfPreview.hidden = true;
    const reader = new FileReader();
    reader.onload = (ev) => {
      state.previewDataUrl = ev.target.result;
      previewImg.src = ev.target.result;
      previewImg.hidden = false;
    };
    reader.readAsDataURL(effectiveFile);
  }
}

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput.click();
  }
});

['dragenter', 'dragover'].forEach(evt => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag');
  });
});
['dragleave', 'drop'].forEach(evt => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag');
  });
});
dropzone.addEventListener('drop', (e) => {
  const f = e.dataTransfer.files[0];
  if (f) attachFile(f, f.name);
});
fileInput.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) attachFile(f, f.name);
});
nativeCameraInput.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) attachFile(f, f.name || 'camera-leaf.jpg');
});

// ============ LIVE CAMERA MODAL ============
const cameraOverlay = document.getElementById('camera-overlay');
const cameraVideo = document.getElementById('camera-video');
const cameraCaptureBtn = document.getElementById('camera-capture-btn');
const cameraErr = document.getElementById('camera-err');

function stopCamera() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach(t => t.stop());
    state.cameraStream = null;
  }
  cameraVideo.srcObject = null;
  cameraCaptureBtn.disabled = true;
  cameraCaptureBtn.textContent = 'Initializing camera…';
}

function closeCameraModal() {
  cameraOverlay.classList.remove('open');
  document.body.style.overflow = '';
  stopCamera();
}

async function openCameraModal() {
  cameraErr.hidden = true;
  cameraCaptureBtn.disabled = true;
  cameraCaptureBtn.textContent = 'Initializing camera…';
  cameraOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraErr.textContent = 'Live browser camera is not supported here. Use Native Camera or Upload File instead.';
    cameraErr.hidden = false;
    cameraCaptureBtn.textContent = 'Camera Unavailable';
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    state.cameraStream = stream;
    cameraVideo.srcObject = stream;
    cameraVideo.onloadedmetadata = () => {
      if (cameraVideo.videoWidth > 0) {
        cameraCaptureBtn.disabled = false;
        cameraCaptureBtn.textContent = 'Capture Photo';
      }
    };
  } catch {
    cameraErr.textContent = "Couldn't access your camera. Allow camera permission, or use Native Camera / Upload File instead.";
    cameraErr.hidden = false;
    cameraCaptureBtn.textContent = 'Camera Blocked';
  }
}

document.getElementById('open-camera-modal-btn').addEventListener('click', openCameraModal);
document.getElementById('camera-modal-close').addEventListener('click', closeCameraModal);
document.getElementById('camera-cancel-btn').addEventListener('click', closeCameraModal);
cameraOverlay.addEventListener('click', (e) => { if (e.target === cameraOverlay) closeCameraModal(); });

cameraCaptureBtn.addEventListener('click', () => {
  if (!state.cameraStream || cameraVideo.videoWidth === 0 || cameraVideo.videoHeight === 0) {
    showToast('Camera feed is still loading. Try again in a moment.');
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = cameraVideo.videoWidth;
  canvas.height = cameraVideo.videoHeight;
  canvas.getContext('2d').drawImage(cameraVideo, 0, 0);
  canvas.toBlob((blob) => {
    if (!blob) {
      showToast('Could not capture photo. Please try again.');
      return;
    }
    closeCameraModal();
    attachFile(blob, 'camera-capture.png');
  }, 'image/png');
});

// ============ IMAGE URL FETCH (DIRECT + PROXY FALLBACK) ============
function extFromMime(mime) {
  if (!mime) return 'jpg';
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  return 'jpg';
}

document.getElementById('url-fetch-btn').addEventListener('click', async () => {
  const url = document.getElementById('image-url-input').value.trim();
  const errBox = document.getElementById('url-err');
  errBox.hidden = true;
  if (!url) {
    errBox.textContent = 'Paste an image URL first.';
    errBox.hidden = false;
    return;
  }

  let parsed;
  try {
    parsed = new URL(url);
    if (!/^https?:$/i.test(parsed.protocol)) throw new Error('Invalid protocol');
  } catch {
    errBox.textContent = 'Enter a valid http:// or https:// image URL.';
    errBox.hidden = false;
    return;
  }

  const fetchBtn = document.getElementById('url-fetch-btn');
  fetchBtn.disabled = true;
  fetchBtn.textContent = 'Loading…';

  try {
    let blob;
    try {
      const directRes = await fetch(parsed.href);
      if (!directRes.ok) throw new Error('Direct fetch returned ' + directRes.status);
      blob = await directRes.blob();
    } catch {
      const proxyRes = await fetch(getActiveBaseUrl() + '/fetch-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: parsed.href }),
      });
      if (!proxyRes.ok) throw new Error('Could not fetch image (' + proxyRes.status + ')');
      blob = await proxyRes.blob();
    }

    if (!blob.type || !blob.type.startsWith('image/')) {
      throw new Error('That link did not return a supported image.');
    }
    const ext = extFromMime(blob.type);
    attachFile(blob, 'linked-leaf.' + ext);
    showToast('Image attached! Click Analyze when ready.');
  } catch (err) {
    errBox.textContent = (err.message || 'Fetch failed') + ' — download the image and use Upload File instead.';
    errBox.hidden = false;
  } finally {
    fetchBtn.disabled = false;
    fetchBtn.textContent = 'Load Image';
  }
});

// ============ RESET ============
function resetWorkspace() {
  state.attachedFile = null;
  state.attachedFilename = '';
  state.attachedIsPdf = false;
  state.previewDataUrl = '';
  state.conversationId = '';
  state.lastDiagnosis = null;
  state.isSampleMode = false;

  fileInput.value = '';
  nativeCameraInput.value = '';
  document.getElementById('image-url-input').value = '';
  previewWrap.hidden = true;
  previewImg.src = '';
  previewImg.hidden = true;
  pdfPreview.hidden = true;
  resetScanBtn.hidden = true;
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyze with Plant Doctor AI';

  document.getElementById('url-err').hidden = true;
  document.getElementById('camera-inline-err').hidden = true;
  document.getElementById('scan-status').hidden = true;
  document.getElementById('scan-err').hidden = true;
  document.getElementById('result-panel').hidden = true;
  document.getElementById('condition-badge').hidden = true;
  document.getElementById('empty-summary').hidden = false;
  document.getElementById('summary-subtitle').textContent = 'Waiting for a leaf photo, document, or sample.';
  document.getElementById('followup-messages').innerHTML = '';
  setStep(1);
}

resetScanBtn.addEventListener('click', resetWorkspace);

// ============ DIFY API / BYOK HELPERS ============
function getByokConfig() {
  const key = document.getElementById('byok-key').value.trim();
  const baseUrl = document.getElementById('byok-url').value.trim().replace(/\/+$/, '');
  return { key, baseUrl };
}

function getActiveBaseUrl() {
  const { key, baseUrl } = getByokConfig();
  if (key) return baseUrl || 'https://api.dify.ai/v1';
  return WORKER_URL;
}

function buildContextPrompt() {
  const plant = document.getElementById('ctx-plant').value.trim();
  const env = document.getElementById('ctx-env').value;
  const water = document.getElementById('ctx-water').value;
  const lang = document.getElementById('ctx-lang').value || 'English';
  const notes = document.getElementById('ctx-notes').value.trim();

  const parts = [];
  if (plant) parts.push('User plant guess: ' + plant);
  if (env) parts.push('Environment: ' + env);
  if (water) parts.push('Watering/soil: ' + water);
  if (notes) parts.push('Observed symptoms: ' + notes);
  parts.push('Response language: ' + lang);

  state.lastPlantContext = parts.join(' | ');
  return parts.join('\n');
}

async function uploadToDify(file, filename) {
  const { key } = getByokConfig();
  const base = getActiveBaseUrl();
  const endpoint = key ? base + '/files/upload' : base + '/upload';

  const form = new FormData();
  form.append('file', file, filename || 'plant-photo.jpg');
  form.append('user', 'plant-doctor-web-user');

  const headers = key ? { Authorization: 'Bearer ' + key } : {};
  const res = await fetch(endpoint, { method: 'POST', headers, body: form });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error('Upload failed (' + res.status + '). ' + t.slice(0, 140));
  }
  const data = await res.json();
  return data.id;
}

async function askDify(uploadId, customQuery) {
  const { key } = getByokConfig();
  const base = getActiveBaseUrl();
  const endpoint = key ? base + '/chat-messages' : base + '/chat';
  const contextText = buildContextPrompt();

  const defaultQuery =
    'Analyze this plant photo or document and return a single valid JSON object with keys: ' +
    'error (boolean, true only if no plant/leaf is present), plant_name, scientific_name, ' +
    'hindi_name, marathi_name, confidence (0-100 number), status ("Healthy"|"Needs Attention"|"Urgent"), ' +
    'disease_name, pathogen_name, severity ("None"|"Mild"|"Moderate"|"Severe"), symptoms, cause, ' +
    'ecology, treatment_steps (array of strings, organic first), prevention_tips (array of strings), ' +
    'treatment_organic, treatment_chemical, recovery_time, watering, sunlight, humidity, risk_level. ' +
    (contextText ? '\nContext from grower:\n' + contextText : '');

  const payload = {
    inputs: {},
    query: customQuery || defaultQuery,
    response_mode: 'blocking',
    conversation_id: state.conversationId || '',
    user: 'plant-doctor-web-user',
  };

  if (uploadId) {
    payload.files = [{
      type: state.attachedIsPdf ? 'document' : 'image',
      transfer_method: 'local_file',
      upload_file_id: uploadId,
    }];
  }

  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error('Diagnosis request failed (' + res.status + '). ' + t.slice(0, 140));
  }
  const data = await res.json();
  if (data.conversation_id) state.conversationId = data.conversation_id;
  return data;
}

function parseAnswer(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* fall through */ }
  }
  return null;
}

// ============ RUN DIAGNOSIS ============
analyzeBtn.addEventListener('click', () => {
  if (!state.attachedFile) {
    showToast('Attach a leaf photo, PDF, or try a sample first.');
    return;
  }
  runDiagnosis(state.attachedFile, state.attachedFilename);
});

async function runDiagnosis(file, filename) {
  const emptyEl = document.getElementById('empty-summary');
  const statusEl = document.getElementById('scan-status');
  const statusText = document.getElementById('scan-status-text');
  const errBox = document.getElementById('scan-err');
  const resultPanel = document.getElementById('result-panel');
  const badge = document.getElementById('condition-badge');

  emptyEl.hidden = true;
  errBox.hidden = true;
  resultPanel.hidden = true;
  badge.hidden = true;
  statusEl.hidden = false;
  statusText.textContent = state.attachedIsPdf ? 'Uploading plant document…' : 'Uploading leaf photo…';
  document.getElementById('summary-subtitle').textContent = 'Analyzing upload with Plant Doctor AI…';

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyzing…';
  setStep(2);

  try {
    const uploadId = await uploadToDify(file, filename);
    statusText.textContent = state.attachedIsPdf ? 'Preparing your diagnosis…' : 'AI is inspecting leaf & plant health…';
    const response = await askDify(uploadId);
    const answer = response.answer || '';
    const data = parseAnswer(answer);

    if (data === null) {
      renderRawResult(answer);
      statusEl.hidden = true;
      setStep(3);
      return;
    }

    if (data.error) {
      throw new Error("No plant detected: Plant Doctor couldn't spot a plant or leaf in this upload. Try a clearer, closer daylight photo.");
    }

    renderResult(data, false);
    recordHistory(data);
    statusEl.hidden = true;
    setStep(3);
  } catch (err) {
    statusEl.hidden = true;
    errBox.textContent = err.message || 'Something went wrong talking to Plant Doctor AI.';
    errBox.hidden = false;
    document.getElementById('summary-subtitle').textContent = 'Unable to complete analysis — adjust your input and retry.';
    setStep(1);
  } finally {
    analyzeBtn.disabled = !state.attachedFile;
    analyzeBtn.textContent = 'Analyze with Plant Doctor AI';
  }
}

// ============ RENDER STRUCTURED OR RAW RESULTS ============
function miniMarkdown(text) {
  let escaped = escapeHtml(text);
  escaped = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  escaped = escaped.replace(/^[ \t]*[\*\-][ \t]+(.+)$/gm, '&nbsp;&nbsp;• $1');
  escaped = escaped.replace(/\*(.+?)\*/g, '<em>$1</em>');
  escaped = escaped.replace(/\*/g, '');
  escaped = escaped.replace(/^#{1,6}[ \t]+(.+)$/gm, '<strong>$1</strong>');
  escaped = escaped.replace(/\n/g, '<br>');
  return escaped;
}

function renderRawResult(text) {
  state.lastDiagnosis = { plant_name: 'Plant Diagnosis', raw_text: text };
  document.getElementById('res-plant').textContent = 'Diagnosis Report';
  document.getElementById('res-sci').textContent = '';
  document.getElementById('res-regional').hidden = true;

  const chip = document.getElementById('res-confidence');
  chip.textContent = '';
  chip.hidden = true;

  document.getElementById('condition-badge').hidden = true;
  document.getElementById('summary-subtitle').textContent = 'Report generated by Plant Doctor AI.';

  document.getElementById('result-sections').innerHTML = `
    <div class="res-block">
      <div class="res-block-title"><span>AI Findings</span></div>
      <div class="res-text">${miniMarkdown(text)}</div>
    </div>
  `;
  document.getElementById('res-note').textContent = 'Always verify treatments carefully before applying chemical sprays.';
  document.getElementById('followup-messages').innerHTML = '';
  document.getElementById('followup-box').hidden = !state.conversationId;
  document.getElementById('result-panel').hidden = false;
}

function renderResult(d, isSample) {
  state.lastDiagnosis = d;
  document.getElementById('empty-summary').hidden = true;
  document.getElementById('scan-err').hidden = true;

  document.getElementById('res-plant').textContent = d.plant_name || 'Unknown plant';
  document.getElementById('res-sci').textContent = d.scientific_name || '';

  const regionalParts = [];
  if (d.hindi_name) regionalParts.push('HI: ' + d.hindi_name);
  if (d.marathi_name) regionalParts.push('MR: ' + d.marathi_name);
  if (d.gujarati_name) regionalParts.push('GU: ' + d.gujarati_name);
  const regionalEl = document.getElementById('res-regional');
  if (regionalParts.length) {
    regionalEl.textContent = regionalParts.join(' · ');
    regionalEl.hidden = false;
  } else {
    regionalEl.hidden = true;
  }

  // Always restore confidence chip visibility after renderRawResult may have hidden it
  const chip = document.getElementById('res-confidence');
  chip.hidden = false;
  chip.textContent = (typeof d.confidence === 'number') ? d.confidence + '% confident' : 'AI Verified';

  // Status badge
  const sev = String(d.severity || 'None');
  const statusText = d.status || (sev === 'None' ? 'Healthy' : sev === 'Severe' ? 'Urgent' : 'Needs Attention');
  const badge = document.getElementById('condition-badge');
  badge.className = 'status-badge glass ' + (
    /healthy/i.test(statusText) ? 'status-healthy' :
    /urgent|severe/i.test(statusText) ? 'status-urgent' : 'status-attention'
  );
  badge.textContent = statusText;
  badge.hidden = false;

  document.getElementById('summary-subtitle').textContent = isSample
    ? 'Interactive sample report — upload your own leaf for a live AI diagnosis.'
    : 'Diagnosis complete. Save to your Growth Journal or ask a follow-up below.';

  const sevClass = {
    None: 'severity-mild',
    Mild: 'severity-mild',
    Moderate: 'severity-moderate',
    Severe: 'severity-severe',
  }[sev] || 'severity-mild';

  const steps = Array.isArray(d.treatment_steps) && d.treatment_steps.length
    ? d.treatment_steps
    : [d.treatment_organic, d.treatment_chemical].filter(Boolean);

  const prevention = Array.isArray(d.prevention_tips) && d.prevention_tips.length
    ? d.prevention_tips
    : [];

  const diseaseTitle = d.disease_name || 'No disease detected';
  const pathogenSuffix = d.pathogen_name ? ` (${d.pathogen_name})` : '';

  const sectionsHtml = `
    <div class="res-block">
      <div class="res-block-title">
        <span>1. Condition &amp; Symptoms</span>
        <span class="severity-pill ${sevClass}">${escapeHtml(sev)}</span>
      </div>
      <div class="res-main-disease">${escapeHtml(diseaseTitle + pathogenSuffix)}</div>
      <p class="res-text"><strong>Symptoms:</strong> ${escapeHtml(d.symptoms || 'No visible stress or lesions noted.')}</p>
      ${d.cause ? `<p class="res-text" style="margin-top:6px;"><strong>Likely cause:</strong> ${escapeHtml(d.cause)}</p>` : ''}
      ${d.ecology ? `<p class="res-text" style="margin-top:6px;"><strong>How it spreads:</strong> ${escapeHtml(d.ecology)}</p>` : ''}
    </div>

    <div class="res-block">
      <div class="res-block-title">
        <span>2. Recommended Solutions</span>
        ${d.recovery_time ? `<span class="font-mono" style="font-size:11px;color:var(--leaf);">Recovery: ${escapeHtml(d.recovery_time)}</span>` : ''}
      </div>
      ${steps.length ? `<ol class="res-list">${steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>` : ''}
      ${d.treatment_organic ? `<p class="res-text" style="margin-top:8px;"><strong>Organic priority:</strong> ${escapeHtml(d.treatment_organic)}</p>` : ''}
      ${d.treatment_chemical ? `<p class="res-text" style="margin-top:6px;"><strong>Chemical fallback:</strong> ${escapeHtml(d.treatment_chemical)}</p>` : ''}
      ${prevention.length ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line);">
          <div style="font-size:11.5px;color:var(--ink-faint);margin-bottom:6px;text-transform:uppercase;">Prevention Tips</div>
          <ul class="res-list">${prevention.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
        </div>` : ''}
    </div>

    <div class="res-block">
      <div class="res-block-title"><span>3. Care Environment</span></div>
      <div class="care-kv-grid">
        <div class="care-kv"><span class="k">Watering</span><span class="v">${escapeHtml(d.watering || '—')}</span></div>
        <div class="care-kv"><span class="k">Sunlight</span><span class="v">${escapeHtml(d.sunlight || '—')}</span></div>
        <div class="care-kv"><span class="k">Humidity</span><span class="v">${escapeHtml(d.humidity || '—')}</span></div>
        <div class="care-kv"><span class="k">Spread Risk</span><span class="v">${escapeHtml(d.risk_level || '—')}</span></div>
      </div>
    </div>
  `;

  document.getElementById('result-sections').innerHTML = sectionsHtml;
  document.getElementById('res-note').textContent = isSample
    ? 'Sample demonstration data. Upload a real leaf photo or PDF to analyze with Dify AI.'
    : 'AI-generated guidance — confirm severe crop infections with a local nursery or agricultural extension office.';

  document.getElementById('followup-messages').innerHTML = '';
  document.getElementById('followup-box').hidden = isSample;
  document.getElementById('result-panel').hidden = false;
}

// ============ SAMPLE PRESETS & DEMO ============
const SAMPLE_REPORTS = {
  blight: {
    plant_name: 'Tomato',
    scientific_name: 'Solanum lycopersicum',
    hindi_name: 'टमाटर',
    marathi_name: 'टोमॅटो',
    confidence: 96,
    status: 'Needs Attention',
    disease_name: 'Early Blight',
    pathogen_name: 'Alternaria solani',
    severity: 'Moderate',
    symptoms: 'Concentric dark brown target-like rings surrounded by yellow halos on older lower leaves.',
    cause: 'Fungal spores splashing from damp soil onto lower foliage during warm, humid weather.',
    ecology: 'Overwinters in infected plant debris and spreads quickly with overhead watering.',
    treatment_steps: [
      'Prune and discard heavily spotted lower leaves (do not compost them).',
      'Apply cold-pressed neem oil (5 ml/L water + mild soap) or copper fungicide in the evening.',
      'Mulch soil surface with straw or dry leaves to block soil splash.',
    ],
    prevention_tips: [
      'Water strictly at the base of the stem early in the morning.',
      'Increase spacing and prune lower suckers for better airflow.',
    ],
    treatment_organic: 'Neem oil spray every 7 days + baking soda/potassium bicarbonate foliar mist.',
    treatment_chemical: 'Copper oxychloride or chlorothalonil only if spread continues after pruning.',
    recovery_time: '10–14 days for new healthy canopy growth',
    watering: 'Deep watering at soil line 2–3x/week; avoid wetting leaves',
    sunlight: '6–8 hours direct sun daily',
    humidity: 'Keep below 70% around foliage via airflow',
    risk_level: 'Moderate — spreads to nearby tomatoes & potatoes',
  },
  spot: {
    plant_name: 'Fiddle Leaf Fig',
    scientific_name: 'Ficus lyrata',
    hindi_name: 'फिडल लीफ अंजीर',
    confidence: 94,
    status: 'Needs Attention',
    disease_name: 'Bacterial / Fungal Leaf Spot',
    pathogen_name: 'Xanthomonas / Cercospora',
    severity: 'Mild',
    symptoms: 'Irregular dark brown patches with faint tan borders toward leaf margins.',
    cause: 'Poor drainage and stagnant indoor air holding moisture on the leaf surface.',
    ecology: 'Slow indoor spread unless leaves are misted regularly.',
    treatment_steps: [
      'Stop misting the leaves and wipe dust off with a dry microfiber cloth.',
      'Allow the top 5 cm of potting mix to dry out before the next watering.',
      'Trim severely damaged leaves with alcohol-wiped shears.',
    ],
    prevention_tips: [
      'Ensure pot has clear drainage holes and empty saucer water after 15 minutes.',
      'Move near a bright east or south window with gentle air circulation.',
    ],
    treatment_organic: 'Cinnamon powder on cut edges + diluted neem wipe if spots expand.',
    treatment_chemical: 'Not needed for mild indoor cases.',
    recovery_time: '2–3 weeks to stabilize',
    watering: 'Every 7–10 days when top 5 cm of soil feels dry',
    sunlight: 'Bright indirect light (4–6 hours)',
    humidity: '45–60% ambient; avoid direct leaf misting',
    risk_level: 'Low',
  },
  healthy: {
    plant_name: 'Monstera Deliciosa',
    scientific_name: 'Monstera deliciosa',
    hindi_name: 'मॉन्स्टेरा',
    confidence: 98,
    status: 'Healthy',
    disease_name: 'No Disease Detected',
    severity: 'None',
    symptoms: 'Deep green, glossy fenestrated foliage with firm petioles and even turgor.',
    cause: 'Balanced light, watering, and airy aroid potting mix.',
    treatment_steps: [
      'Maintain current watering rhythm and wipe leaves monthly so pores stay clear.',
      'Feed once a month during spring/summer with balanced liquid houseplant fertilizer.',
    ],
    prevention_tips: [
      'Rotate pot 90 degrees every 2 weeks for balanced growth.',
      'Check leaf undersides monthly for early spider mites or thrips.',
    ],
    treatment_organic: 'Preventive monthly diluted neem leaf-shine wipe.',
    treatment_chemical: 'None required.',
    recovery_time: 'Healthy — no recovery needed',
    watering: 'When top 3–4 cm of mix feels dry',
    sunlight: 'Bright, filtered indirect light',
    humidity: '55–70% ideal',
    risk_level: 'None',
  },
};

function makeSampleCanvasFile(key, title, accentColor) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0c1510';
    ctx.fillRect(0, 0, 480, 360);

    // Stylized botanical leaf sample card
    ctx.fillStyle = '#1d4d36';
    ctx.beginPath();
    ctx.moveTo(240, 44);
    ctx.bezierCurveTo(120, 100, 100, 230, 240, 316);
    ctx.bezierCurveTo(380, 230, 360, 100, 240, 44);
    ctx.fill();

    ctx.strokeStyle = '#8dffc3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(240, 62);
    ctx.lineTo(240, 300);
    ctx.stroke();

    if (key !== 'healthy') {
      ctx.fillStyle = accentColor;
      [[195, 165, 14], [275, 200, 18], [210, 235, 11]].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.fillStyle = 'rgba(244,246,241,0.72)';
    ctx.font = '14px monospace';
    ctx.fillText('SAMPLE: ' + title.toUpperCase(), 20, 338);

    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

async function runSamplePreset(key) {
  const report = SAMPLE_REPORTS[key];
  if (!report) return;
  const accent = key === 'blight' ? '#ffb870' : '#ff8a8a';
  const blob = await makeSampleCanvasFile(key, report.plant_name, accent);
  if (blob) {
    attachFile(blob, 'sample-' + key + '.png');
  }
  state.isSampleMode = true;
  renderResult(report, true);
  setStep(3);
  scrollToWorkspace();
}

document.querySelectorAll('.sample-pill').forEach(btn => {
  btn.addEventListener('click', () => runSamplePreset(btn.dataset.sample));
});

document.getElementById('hero-demo-btn').addEventListener('click', () => {
  runSamplePreset('blight');
});

// ============ RESULT ACTIONS (SAVE TO JOURNAL, COPY, PRINT) ============
document.getElementById('save-journal-btn').addEventListener('click', () => {
  const d = state.lastDiagnosis;
  if (!d) return;
  const plant = d.plant_name || 'Plant Scan';
  const summaryParts = [
    d.disease_name ? `Condition: ${d.disease_name} (${d.severity || 'Unknown'})` : '',
    d.treatment_organic ? `Treatment: ${d.treatment_organic}` : '',
    d.raw_text ? d.raw_text.slice(0, 240) : '',
  ].filter(Boolean);

  state.journalEntries.unshift({
    id: Date.now(),
    plant,
    note: summaryParts.join('\n') || 'Saved diagnosis scan.',
    date: new Date().toISOString(),
  });
  saveJsonStorage(JOURNAL_STORAGE_KEY, state.journalEntries);
  updateCounters();
  showToast(`Saved ${plant} to your Growth Journal`);
});

document.getElementById('copy-plan-btn').addEventListener('click', async () => {
  const d = state.lastDiagnosis;
  if (!d) return;
  const lines = [
    `${d.plant_name || 'Plant'} (${d.scientific_name || ''})`,
    `Condition: ${d.disease_name || '—'} | Severity: ${d.severity || '—'}`,
    d.symptoms ? `Symptoms: ${d.symptoms}` : '',
    d.treatment_organic ? `Organic Care: ${d.treatment_organic}` : '',
    Array.isArray(d.treatment_steps) && d.treatment_steps.length
      ? 'Steps:\n- ' + d.treatment_steps.join('\n- ')
      : '',
    d.watering ? `Watering: ${d.watering}` : '',
    d.sunlight ? `Sunlight: ${d.sunlight}` : '',
  ].filter(Boolean).join('\n');

  try {
    await navigator.clipboard.writeText(lines);
    showToast('Care plan copied to clipboard');
  } catch {
    showToast('Copy failed — use Print / Save PDF instead');
  }
});

document.getElementById('print-plan-btn').addEventListener('click', () => {
  window.print();
});

// ============ FOLLOW-UP Q&A ============
const followupMessages = document.getElementById('followup-messages');
const followupInput = document.getElementById('followup-input');
const followupSend = document.getElementById('followup-send');

function appendFollowupMessage(role, text) {
  const div = document.createElement('div');
  div.className = 'fq-msg ' + (role === 'user' ? 'user' : 'bot');
  if (role === 'user') div.textContent = text;
  else div.innerHTML = miniMarkdown(text);
  followupMessages.appendChild(div);
  followupMessages.scrollTop = followupMessages.scrollHeight;
}

async function sendFollowup(questionText) {
  const q = questionText.trim();
  if (!q) return;
  if (!state.conversationId) {
    showToast('Run a live AI scan first to ask follow-up questions.');
    return;
  }

  appendFollowupMessage('user', q);
  followupInput.value = '';
  followupSend.disabled = true;
  followupSend.textContent = '…';

  try {
    const res = await askDify(null, q);
    appendFollowupMessage('bot', res.answer || 'No reply received.');
  } catch (err) {
    appendFollowupMessage('bot', 'Could not reach Plant Doctor AI: ' + (err.message || 'Unknown error'));
  } finally {
    followupSend.disabled = false;
    followupSend.textContent = 'Ask';
  }
}

document.getElementById('followup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  sendFollowup(followupInput.value);
});

document.querySelectorAll('.fq-chip').forEach(chip => {
  chip.addEventListener('click', () => sendFollowup(chip.dataset.q));
});

// ============ SCAN HISTORY STORAGE ============
function recordHistory(d) {
  state.scanHistory.unshift({
    id: Date.now(),
    plant_name: d.plant_name || 'Unknown plant',
    scientific_name: d.scientific_name || '',
    disease_name: d.disease_name || 'Healthy',
    severity: d.severity || 'None',
    confidence: d.confidence,
    date: new Date().toISOString(),
    diagnosis: d,
  });
  if (state.scanHistory.length > MAX_HISTORY_ITEMS) {
    state.scanHistory = state.scanHistory.slice(0, MAX_HISTORY_ITEMS);
  }
  saveJsonStorage(HISTORY_STORAGE_KEY, state.scanHistory);
  updateCounters();
}

// ============ INFO MODAL (Library / Journal / History / Privacy / Terms / Contact) ============
const infoOverlay = document.getElementById('info-overlay');
const infoTitle = document.getElementById('info-title');
const infoBody = document.getElementById('info-body');

function closeInfo() {
  infoOverlay.classList.remove('open');
  document.body.style.overflow = '';
}
document.getElementById('info-close').addEventListener('click', closeInfo);
infoOverlay.addEventListener('click', (e) => { if (e.target === infoOverlay) closeInfo(); });

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (cameraOverlay.classList.contains('open')) closeCameraModal();
  if (infoOverlay.classList.contains('open')) closeInfo();
  if (!mobileMenu.hidden) closeMobileMenu();
});

function openInfo(type) {
  infoOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  if (type === 'library') renderLibrary();
  else if (type === 'journal') renderJournal();
  else if (type === 'history') renderHistory();
  else if (type === 'privacy') renderPrivacy();
  else if (type === 'terms') renderTerms();
  else if (type === 'contact') renderContact();
}

function renderContact() {
  infoTitle.textContent = 'Contact';
  infoBody.innerHTML = `
    <div class="modal-sub">Reach out directly — questions, feedback, or bug reports welcome.</div>
    <div class="contact-links">
      <a class="contact-link glass" href="mailto:jainilpatel301208@gmail.com">
        <span class="ic">&#9993;</span>
        <span class="meta">Email<small>jainilpatel301208@gmail.com</small></span>
      </a>
      <a class="contact-link glass" href="https://instagram.com/jainil.30" target="_blank" rel="noopener noreferrer">
        <span class="ic">&#128247;</span>
        <span class="meta">Instagram<small>@jainil.30</small></span>
      </a>
      <a class="contact-link glass" href="https://www.linkedin.com/in/jainilpatel301208" target="_blank" rel="noopener noreferrer">
        <span class="ic">&#128188;</span>
        <span class="meta">LinkedIn<small>jainilpatel301208</small></span>
      </a>
    </div>`;
}

function renderPrivacy() {
  infoTitle.textContent = 'Privacy';
  infoBody.innerHTML = `<div class="info-body">
    <h4>How uploads work</h4>
    <p>When you analyze a leaf photo or PDF, it is sent through the Plant Doctor Cloudflare Worker proxy to the connected Dify AI vision workflow (or directly to your custom Dify endpoint if you supply an optional API key).</p>
    <h4>Your optional API key</h4>
    <p>If you enter a personal Dify API key under Advanced settings, it stays only in this tab's memory and is cleared on refresh.</p>
    <h4>Growth Journal &amp; Scan History</h4>
    <p>Your Growth Journal notes and recent scan summaries are stored locally in your browser's <code>localStorage</code> so they persist across visits without requiring an account. You can delete them at any time.</p>
    <h4>Third-party services</h4>
    <p>Fonts load from Google Fonts, and species lookup queries the public GBIF (Global Biodiversity Information Facility) API.</p>
  </div>`;
}

function renderTerms() {
  infoTitle.textContent = 'Terms & Safety';
  infoBody.innerHTML = `<div class="info-body">
    <h4>Educational &amp; advisory use only</h4>
    <p>Plant Doctor AI provides AI-assisted species identification and disease guidance. It is not a substitute for advice from a certified agronomist, horticulturist, or agricultural extension office.</p>
    <h4>Treatment safety</h4>
    <p>Always test organic sprays (such as neem oil or horticultural soap) on a single leaf first, keep treatments away from pets and pollinators, and follow manufacturer label instructions for any chemical treatment.</p>
    <h4>Uploaded files</h4>
    <p>JPG, PNG, WEBP images and PDFs up to 10 MB are processed solely to generate your plant diagnosis.</p>
  </div>`;
}

// ---- Plant Library (GBIF) ----
const POPULAR_PLANTS = [
  { name: 'Monstera Deliciosa', sci: 'Monstera deliciosa', desc: 'Loves bright, indirect light and airy soil that dries slightly between waterings.', chips: ['Indoor', 'Easy'] },
  { name: 'Golden Pothos', sci: 'Epipremnum aureum', desc: 'Adaptable trailing vine that tolerates lower light and occasional missed waterings.', chips: ['Indoor', 'Very Easy'] },
  { name: 'Snake Plant', sci: 'Dracaena trifasciata', desc: 'Succulent-like foliage; prefers infrequent watering every 2–3 weeks.', chips: ['Indoor', 'Drought tolerant'] },
  { name: 'Fiddle Leaf Fig', sci: 'Ficus lyrata', desc: 'Needs steady bright indirect light and consistent drainage.', chips: ['Indoor', 'Moderate'] },
  { name: 'Aloe Vera', sci: 'Aloe barbadensis', desc: 'Medicinal succulent thriving in bright sun and fast-draining sandy mix.', chips: ['Indoor/Outdoor', 'Easy'] },
  { name: 'Tomato', sci: 'Solanum lycopersicum', desc: 'Full-sun fruiting crop; water at soil line to prevent fungal blight.', chips: ['Outdoor', 'Full Sun'] },
];

function renderLibrary() {
  infoTitle.textContent = 'Plant Library';
  infoBody.innerHTML = `
    <div class="modal-sub">Search live across GBIF's global Plantae database, or pick a species to prefill your diagnosis context.</div>
    <input type="text" class="input-field lib-search" id="lib-search-input" placeholder="Search any plant, e.g. 'oak', 'basil', 'Rosa'…">
    <div class="lib-list" id="lib-list"></div>
  `;
  const listEl = document.getElementById('lib-list');
  const searchEl = document.getElementById('lib-search-input');
  let debounceTimer = null;
  let requestSeq = 0;
  let searchController = null;

  function bindUseSpeciesButtons() {
    listEl.querySelectorAll('[data-use-species]').forEach(btn => {
      btn.addEventListener('click', () => {
        const species = btn.dataset.useSpecies;
        document.getElementById('ctx-plant').value = species;
        document.getElementById('context-details').open = true;
        closeInfo();
        scrollToWorkspace();
        showToast('Set plant context to ' + species);
      });
    });
  }

  function paintPopular() {
    listEl.innerHTML = POPULAR_PLANTS.map(p => `
      <div class="lib-card glass">
        <div class="lib-top"><span class="lib-name font-heading">${escapeHtml(p.name)}</span></div>
        <div class="lib-sci">${escapeHtml(p.sci)}</div>
        <div class="lib-desc">${escapeHtml(p.desc)}</div>
        <div class="lib-meta">
          <div class="lib-chips">${p.chips.map(c => `<span class="lib-chip glass">${escapeHtml(c)}</span>`).join('')}</div>
          <button type="button" class="text-link" data-use-species="${escapeHtml(p.name)}">Use in scan &#8599;</button>
        </div>
      </div>
    `).join('');
    bindUseSpeciesButtons();
  }

  async function queryGbif(query, qField, signal) {
    const url = 'https://api.gbif.org/v1/species/search?q=' + encodeURIComponent(query) +
      '&qField=' + qField + '&kingdomKey=' + GBIF_PLANT_KINGDOM_KEY + '&rank=SPECIES&status=ACCEPTED&limit=25';
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Search failed');
    const data = await res.json();
    return (data.results || []).filter(r => r.canonicalName);
  }

  async function paintSearch(query) {
    const seq = ++requestSeq;
    if (searchController) searchController.abort();
    searchController = new AbortController();
    listEl.innerHTML = `<div class="lib-empty">Searching global species database…</div>`;
    try {
      let raw = await queryGbif(query, 'VERNACULAR', searchController.signal);
      if (seq !== requestSeq) return;
      if (!raw.length) {
        raw = await queryGbif(query, 'SCIENTIFIC', searchController.signal);
        if (seq !== requestSeq) return;
      }

      // Deduplicate by canonicalName
      const seen = new Set();
      const results = [];
      for (const r of raw) {
        if (!seen.has(r.canonicalName)) {
          seen.add(r.canonicalName);
          results.push(r);
        }
      }

      if (!results.length) {
        listEl.innerHTML = `<div class="lib-empty">No plant species found for "${escapeHtml(query)}".</div>`;
        return;
      }

      listEl.innerHTML = results.map(r => {
        const display = r.vernacularName || r.canonicalName;
        return `
          <div class="lib-card glass">
            <div class="lib-top"><span class="lib-name font-heading">${escapeHtml(display)}</span></div>
            <div class="lib-sci">${escapeHtml(r.canonicalName)}${r.authorship ? ' ' + escapeHtml(r.authorship) : ''}</div>
            <div class="lib-desc">${escapeHtml([r.family, r.order].filter(Boolean).join(' · ')) || 'Family unclassified'}</div>
            <div class="lib-meta">
              <div class="lib-chips">
                ${r.rank ? `<span class="lib-chip glass">${escapeHtml(r.rank)}</span>` : ''}
                ${r.family ? `<span class="lib-chip glass">${escapeHtml(r.family)}</span>` : ''}
              </div>
              <button type="button" class="text-link" data-use-species="${escapeHtml(display)}">Use in scan &#8599;</button>
            </div>
          </div>
        `;
      }).join('');
      bindUseSpeciesButtons();
    } catch (err) {
      if (err.name === 'AbortError' || seq !== requestSeq) return;
      listEl.innerHTML = `<div class="lib-empty">Couldn't reach the GBIF species database right now.</div>`;
    }
  }

  paintPopular();
  searchEl.addEventListener('input', (e) => {
    const q = e.target.value.trim();
    clearTimeout(debounceTimer);
    if (q.length < 2) { requestSeq++; paintPopular(); return; }
    debounceTimer = setTimeout(() => paintSearch(q), 380);
  });
}

// ---- Growth Journal (Persistent localStorage) ----
function renderJournal() {
  infoTitle.textContent = 'Growth Journal';
  infoBody.innerHTML = `
    <div class="journal-note-banner">Saved automatically in this browser so you can track recovery over time.</div>
    <div class="journal-form">
      <input type="text" class="input-field" id="je-plant" placeholder="Plant name (e.g. Tomato, Monstera)">
      <textarea class="input-field" id="je-note" placeholder="Observation, treatment applied, new growth, watering note…"></textarea>
      <button type="button" class="scan-again glass-strong" id="je-add-btn">Add Entry</button>
    </div>
    <div id="je-list"></div>
  `;
  paintJournal();
  document.getElementById('je-add-btn').addEventListener('click', () => {
    const plant = document.getElementById('je-plant').value.trim();
    const note = document.getElementById('je-note').value.trim();
    if (!plant || !note) {
      showToast('Add a plant name and a note first');
      return;
    }
    state.journalEntries.unshift({ id: Date.now(), plant, note, date: new Date().toISOString() });
    saveJsonStorage(JOURNAL_STORAGE_KEY, state.journalEntries);
    updateCounters();
    document.getElementById('je-plant').value = '';
    document.getElementById('je-note').value = '';
    paintJournal();
  });
}

function paintJournal() {
  const listEl = document.getElementById('je-list');
  if (!listEl) return;
  if (!state.journalEntries.length) {
    listEl.innerHTML = `<div class="journal-empty">No entries yet — log an observation above or click "Save to Journal" after any diagnosis.</div>`;
    return;
  }
  listEl.innerHTML = state.journalEntries.map(en => {
    const d = new Date(en.date);
    const stamp = isNaN(d) ? '' : `${d.toLocaleDateString()} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    return `
      <div class="journal-entry glass">
        <div class="je-top">
          <span class="je-title">${escapeHtml(en.plant)}</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <span>${escapeHtml(stamp)}</span>
            <button type="button" class="je-del" data-del-journal="${en.id}">Delete</button>
          </div>
        </div>
        <div class="je-note">${escapeHtml(en.note)}</div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-del-journal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.delJournal);
      state.journalEntries = state.journalEntries.filter(item => item.id !== id);
      saveJsonStorage(JOURNAL_STORAGE_KEY, state.journalEntries);
      updateCounters();
      paintJournal();
    });
  });
}

// ---- Scan History ----
function renderHistory() {
  infoTitle.textContent = 'Recent Scans';
  if (!state.scanHistory.length) {
    infoBody.innerHTML = `<div class="journal-empty">No scans saved yet. Run a live diagnosis to build your scan history.</div>`;
    return;
  }
  infoBody.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <span class="modal-sub" style="margin:0;">Stored locally in your browser (latest ${MAX_HISTORY_ITEMS}).</span>
      <button type="button" class="je-del" id="clear-history-btn">Clear All</button>
    </div>
    <div class="lib-list" id="history-list">
      ${state.scanHistory.map(item => {
        const d = new Date(item.date);
        const stamp = isNaN(d) ? '' : d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `
          <div class="lib-card glass">
            <div class="lib-top">
              <span class="lib-name font-heading">${escapeHtml(item.plant_name)}</span>
              <span class="lib-sci">${escapeHtml(stamp)}</span>
            </div>
            <div class="lib-desc">${escapeHtml(item.disease_name)} · Severity: ${escapeHtml(item.severity)}</div>
            <div class="lib-meta">
              <div class="lib-chips">
                ${typeof item.confidence === 'number' ? `<span class="lib-chip glass">${item.confidence}% confident</span>` : ''}
              </div>
              <button type="button" class="text-link" data-load-history="${item.id}">Open Report &#8599;</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  document.getElementById('clear-history-btn').addEventListener('click', () => {
    state.scanHistory = [];
    saveJsonStorage(HISTORY_STORAGE_KEY, []);
    updateCounters();
    renderHistory();
  });

  infoBody.querySelectorAll('[data-load-history]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.loadHistory);
      const found = state.scanHistory.find(h => h.id === id);
      if (found && found.diagnosis) {
        renderResult(found.diagnosis, false);
        setStep(3);
        closeInfo();
        scrollToWorkspace();
      }
    });
  });
}
