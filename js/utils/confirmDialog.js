// ==============================================================================
// UTILITY: HỘP THOẠI XÁC NHẬN & CẢNH BÁO CHUẨN THIẾT KẾ HỆ THỐNG (LUCIAN + ANIME.JS)
// Thay thế hoàn toàn confirm() / alert() mặc định thô sơ của trình duyệt
// ==============================================================================

import { anime } from './animations.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMessageHtml(str) {
  return escapeHtml(str).replace(/\n/g, '<br/>');
}

function getVariantStyle(variant = 'danger', customIcon = null, defaultDangerIcon = 'delete_forever') {
  const styles = {
    danger: {
      icon: customIcon || defaultDangerIcon,
      badgeCls: 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 ring-rose-500/15',
      btnCls: 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/25',
      borderTop: 'border-t-4 border-t-rose-600'
    },
    warning: {
      icon: customIcon || 'warning_amber',
      badgeCls: 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 ring-amber-500/15',
      btnCls: 'bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/25',
      borderTop: 'border-t-4 border-t-amber-500'
    },
    success: {
      icon: customIcon || 'check_circle',
      badgeCls: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 ring-emerald-500/15',
      btnCls: 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-700/25',
      borderTop: 'border-t-4 border-t-emerald-600'
    },
    info: {
      icon: customIcon || 'info',
      badgeCls: 'bg-sky-100 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 ring-sky-500/15',
      btnCls: 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-700/25',
      borderTop: 'border-t-4 border-t-sky-600'
    }
  };
  return styles[variant] || styles.info;
}

function closeSystemDialogElement(overlay, callback) {
  if (!overlay || overlay.dataset.closing === 'true') {
    if (typeof callback === 'function') callback();
    return;
  }
  overlay.dataset.closing = 'true';
  const card = overlay.querySelector('[data-dialog-card]');

  if (card && typeof anime === 'function') {
    anime({
      targets: card,
      scale: [1, 0.94],
      opacity: [1, 0],
      translateY: [0, 8],
      duration: 160,
      easing: 'easeInQuad'
    });
  }

  if (typeof anime === 'function') {
    anime({
      targets: overlay,
      opacity: [1, 0],
      duration: 180,
      easing: 'easeInQuad',
      complete: () => {
        overlay.remove();
        if (typeof callback === 'function') callback();
      }
    });
  } else {
    overlay.remove();
    if (typeof callback === 'function') callback();
  }
}

/**
 * Hiển thị hộp thoại Xác nhận (Confirm Dialog) chuẩn thiết kế Lucian UX/UI + Anime.js
 */
export function openConfirmDialog({
  title = 'Xác Nhận Thao Tác',
  message = 'Bạn có chắc chắn muốn thực hiện thao tác này?',
  detail = '',
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  variant = 'danger',
  icon = null,
  onConfirm = null,
  onCancel = null
} = {}) {
  const existing = document.getElementById('systemConfirmDialog');
  if (existing) existing.remove();

  const st = getVariantStyle(variant, icon);
  const overlay = document.createElement('div');
  overlay.id = 'systemConfirmDialog';
  overlay.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm';
  overlay.innerHTML = `
    <div data-dialog-card class="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 ${st.borderTop} p-6 text-center text-slate-800 dark:text-slate-100">
      <div class="w-14 h-14 rounded-full ${st.badgeCls} flex items-center justify-center mx-auto mb-3.5 shadow-inner ring-4">
        <span class="material-symbols-outlined text-[28px]">${st.icon}</span>
      </div>

      <h3 class="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide leading-snug">
        ${escapeHtml(title)}
      </h3>

      <div class="text-xs text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">
        ${formatMessageHtml(message)}
      </div>

      ${detail ? `
        <div class="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 break-words">
          ${formatMessageHtml(detail)}
        </div>
      ` : ''}

      <div class="flex items-center gap-2.5 mt-6">
        <button type="button" id="sysDlgCancelBtn" class="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-all cursor-pointer btn-press">
          ${escapeHtml(cancelText)}
        </button>
        <button type="button" id="sysDlgConfirmBtn" class="flex-1 py-2.5 px-4 rounded-xl ${st.btnCls} font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 btn-press">
          <span class="material-symbols-outlined text-[16px]">${variant === 'danger' ? 'delete' : 'check'}</span>
          <span>${escapeHtml(confirmText)}</span>
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const card = overlay.querySelector('[data-dialog-card]');
  if (typeof anime === 'function') {
    anime({ targets: overlay, opacity: [0, 1], duration: 180, easing: 'easeOutQuad' });
    anime({ targets: card, scale: [0.92, 1], opacity: [0, 1], translateY: [14, 0], duration: 280, easing: 'easeOutBack(1.2)' });
  }

  const cleanupKey = () => window.removeEventListener('keydown', onKey);
  const handleCancel = () => {
    cleanupKey();
    closeSystemDialogElement(overlay, onCancel);
  };
  const handleConfirm = () => {
    cleanupKey();
    closeSystemDialogElement(overlay, onConfirm);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      handleCancel();
    }
  };
  window.addEventListener('keydown', onKey);

  overlay.querySelector('#sysDlgCancelBtn')?.addEventListener('click', handleCancel);
  overlay.querySelector('#sysDlgConfirmBtn')?.addEventListener('click', handleConfirm);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) handleCancel();
  });
}

/**
 * Hiển thị hộp thoại Thông báo (Alert Dialog) chuẩn thiết kế Lucian UX/UI + Anime.js
 */
export function openAlertDialog({
  title = 'Thông Báo Hệ Thống',
  message = '',
  buttonText = 'Đã hiểu',
  variant = 'info',
  icon = null,
  onClose = null
} = {}) {
  const existing = document.getElementById('systemConfirmDialog');
  if (existing) existing.remove();

  const st = getVariantStyle(variant, icon, 'error_outline');
  const overlay = document.createElement('div');
  overlay.id = 'systemConfirmDialog';
  overlay.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm';
  overlay.innerHTML = `
    <div data-dialog-card class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 ${st.borderTop} p-6 text-center text-slate-800 dark:text-slate-100">
      <div class="w-14 h-14 rounded-full ${st.badgeCls} flex items-center justify-center mx-auto mb-3.5 shadow-inner ring-4">
        <span class="material-symbols-outlined text-[28px]">${st.icon}</span>
      </div>

      <h3 class="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide leading-snug">
        ${escapeHtml(title)}
      </h3>

      <div class="text-xs text-slate-600 dark:text-slate-300 mt-3 leading-relaxed text-left bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 max-h-[55vh] overflow-y-auto break-words">
        ${formatMessageHtml(message)}
      </div>

      <div class="mt-5 flex justify-center">
        <button type="button" id="sysAlertOkBtn" class="w-full sm:w-auto min-w-[140px] py-2.5 px-6 rounded-xl ${st.btnCls} font-bold text-xs transition-all cursor-pointer btn-press">
          ${escapeHtml(buttonText)}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const card = overlay.querySelector('[data-dialog-card]');
  if (typeof anime === 'function') {
    anime({ targets: overlay, opacity: [0, 1], duration: 180, easing: 'easeOutQuad' });
    anime({ targets: card, scale: [0.92, 1], opacity: [0, 1], translateY: [14, 0], duration: 280, easing: 'easeOutBack(1.2)' });
  }

  const cleanupKey = () => window.removeEventListener('keydown', onKey);
  const handleClose = () => {
    cleanupKey();
    closeSystemDialogElement(overlay, onClose);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.stopPropagation();
      handleClose();
    }
  };
  window.addEventListener('keydown', onKey);

  overlay.querySelector('#sysAlertOkBtn')?.addEventListener('click', handleClose);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) handleClose();
  });
}

if (typeof window !== 'undefined') {
  window.openConfirmDialog = openConfirmDialog;
  window.openAlertDialog = openAlertDialog;
}
