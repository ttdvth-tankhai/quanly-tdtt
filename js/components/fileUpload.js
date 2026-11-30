// ==============================================================================
// LUCIAN UX/UI PROMPT #432 · MIT LICENSE (c) 2026 Seokwoooo
// COMPONENT: FILE UPLOAD DROP ZONE (SPRING DROP, CIRCULAR RING SWEEP & CHECK)
// Hệ thống Quản lý TDTT - Phường Tân Khai
// ==============================================================================

const EXT_COLORS = {
  pdf: '#E5484D',
  png: '#8E4EC6',
  jpg: '#0090FF',
  jpeg: '#0090FF',
  doc: '#2B63D9',
  docx: '#2B63D9',
  txt: '#0284C7',
  json: '#10B981',
  zip: '#C27A12',
  xlsx: '#16A34A',
  xls: '#16A34A'
};

/**
 * Tạo khung HTML cho thành phần tải tệp Lucian #432
 */
export function renderFileUploadHTML({
  id = 'fileUploadU432',
  title = 'Kéo thả tệp vào đây',
  dragTitle = 'Thả tay để tải tệp lên',
  browseText = 'chọn tệp từ máy',
  note = 'Hỗ trợ .pdf, .docx, .txt, .json · Tối đa 15 MB',
  accept = '.pdf,.docx,.doc,.txt,.json',
  className = ''
} = {}) {
  return `
    <div class="ux u432 ${className}" id="${id}">
      <div class="u432-dz" tabindex="0" role="button" aria-label="${title}">
        <div class="u432-idle">
          <span class="u432-ar" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 16V5M7 9.5 12 4.5l5 5"/><path d="M5 15v2.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V15"/></svg>
          </span>
          <b>${title}</b>
          <b aria-hidden="true">${dragTitle}</b>
          <small>hoặc <button type="button" class="u432-br" tabindex="-1">${browseText}</button> · ${note}</small>
        </div>
        <div class="u432-up" aria-hidden="true">
          <div class="u432-st">
            <svg class="u432-ring" viewBox="0 0 100 100">
              <circle class="tk" cx="50" cy="50" r="46"/>
              <circle class="pg" cx="50" cy="50" r="46"/>
            </svg>
            <svg class="u432-doc" viewBox="0 0 50 62">
              <path class="pp" d="M6 1h26l15 15v39a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6z"/>
              <path class="fd" d="M32 1v10a5 5 0 0 0 5 5h10z"/>
              <rect class="ln" x="9" y="22" width="24" height="3" rx="1.5"/>
              <rect class="ln" x="9" y="29" width="30" height="3" rx="1.5"/>
              <rect class="tg" x="-4" y="40" width="28" height="14" rx="3.5"/>
              <text x="10" y="50" text-anchor="middle">FILE</text>
            </svg>
            <span class="u432-ok">
              <svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
            </span>
          </div>
          <p class="u432-nm"></p>
        </div>
        <input class="u432-file" type="file" accept="${accept}" tabindex="-1" aria-hidden="true">
      </div>
      <p class="u432-live" role="status"></p>
    </div>
  `;
}

/**
 * Khởi tạo tương tác kéo thả và mô phỏng tải tệp mượt mà cho Lucian #432
 */
export function initFileUpload({
  containerId = 'fileUploadU432',
  onFileSelected,
  maxBytes = 15 * 1024 * 1024
} = {}) {
  const root = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
  if (!root) return null;

  const q = s => root.querySelector(s);
  const dz = q('.u432-dz');
  const ring = q('.u432-ring .pg');
  const nm = q('.u432-nm');
  const tag = q('.u432-doc .tg');
  const tagT = q('.u432-doc text');
  const fileInput = q('.u432-file');
  const live = q('.u432-live');

  if (!dz || !fileInput) return null;

  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = { ok: 'Đã tải lên', big: 'Vượt quá dung lượng cho phép' };
  let busy = false;
  let raf = 0;
  const timers = [];

  function later(fn, ms) {
    const t = setTimeout(() => {
      if (root.isConnected) fn();
    }, ms);
    timers.push(t);
  }

  function sizeFormat(b) {
    return b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function processUpload(f) {
    if (busy || !f) return;
    busy = true;

    const extMatch = (/\.([a-z0-9]+)$/i.exec(f.name) || [, 'file'])[1].toLowerCase();
    if (tag) tag.style.setProperty('--c', EXT_COLORS[extMatch] || '#6B7280');
    if (tagT) tagT.textContent = extMatch.slice(0, 4).toUpperCase();

    root.classList.remove('is-done', 'is-out', 'is-err', 'is-drag');
    root.classList.add('is-up');
    if (ring) ring.style.strokeDashoffset = '289';

    const tooBig = f.size > maxBytes;
    if (nm) nm.innerHTML = `${esc(f.name)} <small>· 0%</small>`;

    const t0 = performance.now() + (rm ? 0 : 350);
    const dur = rm ? 200 : 900;
    cancelAnimationFrame(raf);

    function step(now) {
      if (!root.isConnected) return;
      const k = Math.max(0, Math.min(1, (now - t0) / dur));
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const progress = tooBig ? Math.min(e, 0.2) : e;

      if (ring) ring.style.strokeDashoffset = (289 * (1 - progress)).toFixed(1);
      const small = nm?.querySelector('small');
      if (small) small.textContent = `· ${Math.round(progress * 100)}%`;

      if (k < 1) {
        raf = requestAnimationFrame(step);
        return;
      }

      if (tooBig) {
        root.classList.add('is-err');
        if (small) small.textContent = `· ${T.big}`;
        if (live) live.textContent = T.big;
        later(() => {
          root.classList.add('is-out');
          later(() => {
            root.classList.remove('is-up', 'is-done', 'is-out', 'is-err');
            busy = false;
          }, 350);
        }, 1500);
      } else {
        root.classList.add('is-done');
        if (small) small.textContent = `· ${sizeFormat(f.size)}`;
        if (live) live.textContent = `${f.name} ${T.ok}`;

        // Gọi callback xử lý file khi hoàn tất hiệu ứng
        later(() => {
          if (typeof onFileSelected === 'function') {
            onFileSelected(f);
          }
          later(() => {
            root.classList.add('is-out');
            later(() => {
              root.classList.remove('is-up', 'is-done', 'is-out', 'is-err');
              busy = false;
            }, 350);
          }, 600);
        }, 400);
      }
    }

    raf = requestAnimationFrame(step);
  }

  // Click chọn file
  dz.onclick = e => {
    if (!busy && e.target !== fileInput) fileInput.click();
  };

  dz.onkeydown = e => {
    if ((e.key === 'Enter' || e.key === ' ') && !busy) {
      e.preventDefault();
      fileInput.click();
    }
  };

  fileInput.onchange = () => {
    if (fileInput.files && fileInput.files[0]) {
      processUpload(fileInput.files[0]);
      fileInput.value = '';
    }
  };

  // Drag and drop
  let depth = 0;
  dz.ondragenter = e => {
    e.preventDefault();
    depth++;
    if (!busy) root.classList.add('is-drag');
  };

  dz.ondragover = e => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };

  dz.ondragleave = () => {
    depth = Math.max(0, depth - 1);
    if (!depth) root.classList.remove('is-drag');
  };

  dz.ondrop = e => {
    e.preventDefault();
    depth = 0;
    root.classList.remove('is-drag');
    if (e.dataTransfer && e.dataTransfer.files.length) {
      processUpload(e.dataTransfer.files[0]);
    }
  };

  return {
    uploadFile: processUpload,
    destroy() {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    }
  };
}

window.renderFileUploadHTML = renderFileUploadHTML;
window.initFileUpload = initFileUpload;
