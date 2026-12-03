// ==============================================================================
// TRUNG TÂM ĐIỀU PHỐI ỨNG DỤNG (APPLICATION ROOT BOOTSTRAP)
// HỆ THỐNG QUẢN LÝ THỂ DỤC THỂ THAO - PHƯỜNG TÂN KHAI
// Kiến trúc Native ES Modules (Phương án A) - Tách biệt độc lập từng phân hệ
// ==============================================================================

// 1. STATE & CORE STORAGE
import {
  state,
  saveAll,
  lsGet,
  lsSet,
  healDataEncoding,
  getActivityReportStatus,
  toggleActivityReportStatus
} from './state.js';

// 2. UTILS
import { showToast, toggleDarkMode, initTheme, setColorTheme } from './utils/toast.js';
import { anime, animateStagger } from './utils/animations.js';
import { triggerDownloadWithMotion } from './utils/fileMotion.js';
import { openConfirmDialog, openAlertDialog } from './utils/confirmDialog.js';
import {
  formatVNCurrency,
  formatDateVN,
  parseDateVN,
  getAvailableYears,
  extractYearFromDate,
  extractQuarterFromDate
} from './utils/formatters.js';
import { getLogoHTML, getSportBadge } from './utils/sportBadges.js';

// 3. SERVICES
import {
  pushToGoogleSheet,
  pullFromGoogleSheet,
  exportAllExcel,
  saveApiUrl,
  toggleAutoSync
} from './services/googleSync.js';

import {
  getReportMonths,
  getReportRange,
  getReportData,
  getPeriodTitle,
  getPeriodSubtitle,
  buildReportHTMLForWord,
  exportDocxFile
} from './services/docExport.js';

import {
  openTelegramConfigModal,
  switchTelegramModalTab,
  renderTelegramSchedulesListHtml,
  renderTelegramSettingsFormHtml,
  renderTelegramCommandsTabHtml,
  activateTelegramWebhook,
  checkTelegramWebhookStatus,
  openEditScheduleModal,
  handleScheduleTypeChange,
  handleSaveScheduleConfig,
  toggleTelegramSchedule,
  deleteTelegramSchedule,
  restoreDefaultTelegramSchedules,
  handleSaveTelegramSettings,
  saveQuickReminderMsg,
  sendTestBotGreeting,
  sendDaiCaReminderTelegram,
  executeTelegramSchedule,
  sendCurrentReportToTelegram
} from './services/telegramService.js';

// 4. UI COMPONENTS
import {
  renderHeader,
  setGlobalYear,
  renderSyncPillHTML,
  renderSyncPill,
  toggleAccountMenu,
  closeAccountMenu,
  handleCommandKClick,
  openAdminElevationModal,
  showOfficerProfileModal,
  setOfficerProfileTab,
  openAddExtraTaskModal,
  handleAddExtraTaskSubmit,
  deleteExtraTask
} from './components/header.js';
import { exportBackupJSON, triggerRestoreSystemData, openRestoreDataModal, exportPartyMemberReviewDoc } from './services/backupService.js';
import { renderFileUploadHTML, initFileUpload } from './components/fileUpload.js';
import { openUxuiShowcaseModal, closeUxuiShowcaseModal, triggerLucianAction } from './components/uxuiShowcase.js';
import { handlePlanUploadedFile } from './components/planScanner.js';
import { switchTab, toggleMobileDrawer, renderSidebar, renderBottomNav, renderMobileDrawer } from './components/sidebar.js';
import {
  renderDashboard,
  renderKpiProgressCard,
  openKpiTargetsModal,
  handleSaveKpiTargets,
  handleDashboardSearch,
  initDashboardCharts
} from './components/dashboard.js';
import { setShapeBarPeriod } from './components/shapeBarChart.js';

import {
  renderTournaments,
  getFilteredTournamentsList,
  getTournamentsCountsHtml,
  handleTournamentSearchInput,
  updateTournamentsOnly,
  setTournamentsFilter,
  toggleTournamentsView,
  renderTournamentsGrid,
  renderTournamentsTable,
  initTournamentsAnimations,
  handleSyncWithLoadingButton
} from './components/tournaments.js';

import { renderClubs, openClubModal, handleSaveClub, confirmDeleteClub } from './components/clubs.js';
import { renderSchedules, openScheduleModal, handleSaveSchedule, confirmDeleteSchedule } from './components/schedules.js';
import { renderFacilities, openFacilityModal, handleSaveFacility, confirmDeleteFacility } from './components/facilities.js';
import { renderBudget, openBudgetModal, handleSaveBudget, confirmDeleteBudgetItem } from './components/budget.js';

import {
  renderReports,
  setReportSubTab,
  setReportFilter,
  renderReportDocumentView,
  printReport,
  saveCurrentReportToRegistry,
  renderReportRegistryView,
  viewReport,
  createNewReportPrompt,
  saveCurrentReportAsNew,
  editReportModal,
  handleSaveEditReport,
  deleteReport,
  refreshReportData,
  draftNewReport
} from './components/reports.js';

import {
  closeModal,
  openActivityModal,
  handleSaveActivity,
  confirmDeleteActivity,
  openSyncModal,
  switchActivityFormMode
} from './components/modals.js';

import {
  openPlanScannerModal,
  closePlanScannerModal
} from './components/planScanner.js';

import {
  openCommandPalette,
  closeCommandPalette,
  handleCommandPaletteSearch,
  handleCommandPaletteKeydown,
  isCommandPaletteOpen
} from './components/commandPalette.js';

import {
  renderLogin,
  togglePassVisibility,
  handleLoginSubmit,
  handleLogout,
  initAuthInteractions,
  handleAuthEyeToggle,
  handleAuthFormSubmit,
  handleQuickPinLogin,
  fastLoginOfficer,
  showLogoutConfirmModal,
  closeLogoutModal,
  confirmLogoutAction
} from './components/auth.js';

import { openQrShareModal, closeQrShareModal } from './components/qrShare.js';
import { openFullscreenMenu, closeFullscreenMenu, handleFullscreenNav } from './components/fullscreenMenu.js';
import { triggerSafeDelete, commitSafeDelete, cancelSafeDelete } from './utils/undoToast.js';
import { openPinVerifyModal, closePinVerifyModal } from './components/pinVerify.js';
import { renderPaginationHTML, initPagination } from './components/pagination.js';
import { requireAdminElevation, lockAdminScreen } from './utils/adminGuard.js';

// ==============================================================================
// 5. GẮN TẤT CẢ HANDLER VÀO WINDOW CHO CÁC SỰ KIỆN INLINE HTML
// ==============================================================================
const globalBindings = {
  // Navigation & Layout
  switchTab,
  setGlobalYear,
  toggleMobileDrawer,
  toggleDarkMode,
  setColorTheme,
  renderSyncPill,
  renderApp,

  // Auth (#403 & #406)
  renderLogin,
  togglePassVisibility,
  handleLoginSubmit,
  handleLogout,
  initAuthInteractions,
  handleAuthEyeToggle,
  handleAuthFormSubmit,
  handleQuickPinLogin,
  fastLoginOfficer,
  showLogoutConfirmModal,
  closeLogoutModal,
  confirmLogoutAction,
  openLoginModal: () => {
    state.isAuthenticated = false;
    renderApp();
  },

  // Lucian UX/UI Suite (#408, #471, #470, #449, #478, #045, #406)
  openQrShareModal,
  closeQrShareModal,
  openFullscreenMenu,
  closeFullscreenMenu,
  handleFullscreenNav,
  triggerSafeDelete,
  commitSafeDelete,
  cancelSafeDelete,
  openPinVerifyModal,
  closePinVerifyModal,
  renderPaginationHTML,
  initPagination,
  toggleAccountMenu,
  closeAccountMenu,
  showOfficerProfileModal,
  setOfficerProfileTab,
  openAddExtraTaskModal,
  handleAddExtraTaskSubmit,
  deleteExtraTask,
  backupSystemData: exportBackupJSON,
  exportBackupJSON,
  triggerRestoreSystemData,
  openRestoreDataModal,
  exportPartyMemberReviewDoc,
  handleCommandKClick,
  openAdminElevationModal,
  renderFileUploadHTML,
  initFileUpload,
  openUxuiShowcaseModal,
  closeUxuiShowcaseModal,
  triggerLucianAction,
  handlePlanUploadedFile,

  // Tournaments
  renderTournaments,
  handleTournamentSearchInput,
  updateTournamentsOnly,
  setTournamentsFilter,
  toggleTournamentsView,
  toggleActivityReportStatus,
  openActivityModal,
  handleSaveActivity,
  confirmDeleteActivity,
  switchActivityFormMode,
  openPlanScannerModal,
  closePlanScannerModal,
  handleSyncWithLoadingButton,

  // Dashboard & Views
  renderDashboard,
  renderClubs,
  renderSchedules,
  renderFacilities,
  renderBudget,
  renderReports,
  initDashboardCharts,
  initTournamentsAnimations,
  requireAdminElevation,
  lockAdminScreen,
  openKpiTargetsModal,
  handleSaveKpiTargets,
  handleDashboardSearch,
  setShapeBarPeriod,

  // Clubs
  openClubModal,
  handleSaveClub,
  confirmDeleteClub,

  // Schedules
  openScheduleModal,
  handleSaveSchedule,
  confirmDeleteSchedule,

  // Facilities
  openFacilityModal,
  handleSaveFacility,
  confirmDeleteFacility,

  // Budget
  openBudgetModal,
  handleSaveBudget,
  confirmDeleteBudgetItem,

  // Reports & Registry
  setReportSubTab,
  setReportFilter,
  printReport,
  saveCurrentReportToRegistry,
  viewReport,
  createNewReportPrompt,
  saveCurrentReportAsNew,
  editReportModal,
  handleSaveEditReport,
  deleteReport,
  refreshReportData,
  draftNewReport,
  exportDocxFile,

  // Google Sync
  openSyncModal,
  saveApiUrl,
  toggleAutoSync,
  pushToGoogleSheet,
  pullFromGoogleSheet,
  exportAllExcel,

  // Telegram Service
  openTelegramConfigModal,
  switchTelegramModalTab,
  activateTelegramWebhook,
  checkTelegramWebhookStatus,
  openEditScheduleModal,
  handleScheduleTypeChange,
  handleSaveScheduleConfig,
  toggleTelegramSchedule,
  deleteTelegramSchedule,
  restoreDefaultTelegramSchedules,
  handleSaveTelegramSettings,
  saveQuickReminderMsg,
  sendTestBotGreeting,
  sendDaiCaReminderTelegram,
  executeTelegramSchedule,
  sendCurrentReportToTelegram,

  // Modals & Notifications
  closeModal,
  showToast,
  openConfirmDialog,
  openAlertDialog,
  triggerDownloadWithMotion,
  anime,
  initTournamentsAnimations,

  // Command Palette (Ctrl+K)
  openCommandPalette,
  closeCommandPalette,
  handleCommandPaletteSearch,
  handleCommandPaletteKeydown
};

for (const [key, fn] of Object.entries(globalBindings)) {
  window[key] = fn;
}

// ==============================================================================
// 6. RENDER APP CHÍNH (MAIN RENDER LOOP)
// ==============================================================================
export function renderApp() {
  const app = document.getElementById('appContainer');
  if (!app) return;

  if (!state.isAuthenticated) {
    app.innerHTML = renderLogin();
    setTimeout(initAuthInteractions, 40);
    return;
  }

  // BẢN 4 DUY NHẤT: CHÍNH QUYỀN SỐ & SỔ BỘ HÀNH CHÍNH PHƯỜNG TÂN KHAI
  // Kiến trúc 7 Khung cố định (Persistent Tab Pane Frames) - Không giật lag, chuyển tab tức thì 60fps
  app.innerHTML = `
    <div class="min-h-screen flex flex-col w-full text-slate-800 dark:text-slate-100">
      ${renderHeader()}
      <main id="mainContentArea" class="flex-1 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-12 max-w-[1780px] w-full mx-auto">
        <div id="tabContainer" class="w-full">
          <!-- Khung 1: Tổng quan -->
          <div id="tabPane_bang-dieu-khien" class="tab-pane-frame ${state.currentTab === 'bang-dieu-khien' ? 'active' : 'hidden'}">
            ${renderDashboard()}
          </div>
          <!-- Khung 2: Giải đấu -->
          <div id="tabPane_quan-ly-giai-dau" class="tab-pane-frame ${state.currentTab === 'quan-ly-giai-dau' ? 'active' : 'hidden'}">
            ${renderTournaments()}
          </div>
          <!-- Khung 3: Câu lạc bộ thể thao -->
          <div id="tabPane_quan-ly-clb" class="tab-pane-frame ${state.currentTab === 'quan-ly-clb' ? 'active' : 'hidden'}">
            ${renderClubs()}
          </div>
          <!-- Khung 4: Lịch tập luyện -->
          <div id="tabPane_lich-sinh-hoat" class="tab-pane-frame ${state.currentTab === 'lich-sinh-hoat' ? 'active' : 'hidden'}">
            ${renderSchedules()}
          </div>
          <!-- Khung 5: Cơ sở vật chất & sân bãi -->
          <div id="tabPane_co-so-vat-chat" class="tab-pane-frame ${state.currentTab === 'co-so-vat-chat' ? 'active' : 'hidden'}">
            ${renderFacilities()}
          </div>
          <!-- Khung 6: Kinh phí quyết toán -->
          <div id="tabPane_kinh-phi" class="tab-pane-frame ${state.currentTab === 'kinh-phi' ? 'active' : 'hidden'}">
            ${renderBudget()}
          </div>
          <!-- Khung 7: Báo cáo công văn -->
          <div id="tabPane_bao-cao" class="tab-pane-frame ${state.currentTab === 'bao-cao' ? 'active' : 'hidden'}">
            ${renderReports()}
          </div>
        </div>
      </main>
    </div>
    ${renderBottomNav()}
    ${renderMobileDrawer()}
    <div id="commandPaletteContainer"></div>
  `;

  if (state.currentTab === 'bang-dieu-khien') {
    setTimeout(initDashboardCharts, 50);
  } else if (state.currentTab === 'quan-ly-giai-dau') {
    setTimeout(initTournamentsAnimations, 50);
  } else if (['quan-ly-clb', 'lich-sinh-hoat', 'co-so-vat-chat', 'kinh-phi'].includes(state.currentTab)) {
    setTimeout(() => {
      try {
        animateStagger('main table tbody tr, main .grid > div', { delayStep: 25, duration: 280 });
      } catch (e) {}
    }, 50);
  }
}

// ==============================================================================
// 7. KHỞI CHẠY HỆ THỐNG & ĐỒNG BỘ NỀN (LIFECYCLE INITIALIZATION)
// ==============================================================================
export function bootApp() {
  try {
    const params = new URLSearchParams(window.location.search);
    const qTab = params.get('tab');
    if (qTab && ['bang-dieu-khien', 'quan-ly-giai-dau', 'quan-ly-clb', 'lich-sinh-hoat', 'co-so-vat-chat', 'kinh-phi', 'bao-cao'].includes(qTab)) {
      state.currentTab = qTab;
    }
    const qDark = params.get('dark');
    if (qDark === '1' || qDark === 'true') {
      state.darkMode = true;
    } else if (qDark === '0' || qDark === 'false') {
      state.darkMode = false;
    }
  } catch (e) {}

  initTheme();
  renderApp();

  // Tự động kiểm tra và đồng bộ dữ liệu mới nhất từ Google Drive ngay khi tải trang
  setTimeout(() => {
    if (state.apiUrl) pullFromGoogleSheet(true);
  }, 600);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}

// Phím tắt nhanh cho cán bộ (Enterprise Shortcuts)
document.addEventListener('keydown', (e) => {
  // Phím tắt Ctrl+K hoặc Cmd+K mở Command Palette
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    if (isCommandPaletteOpen()) closeCommandPalette();
    else openCommandPalette();
    return;
  }

  if (e.key === 'Escape') {
    if (isCommandPaletteOpen()) {
      closeCommandPalette();
      return;
    }
    window.closeModal();
    return;
  }
  const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
  if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;

  // Phím '/' để nhảy nhanh vào ô tìm kiếm giải đấu
  if (e.key === '/') {
    const searchInput = document.getElementById('tournament_search_input');
    if (searchInput) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  }

  // Phím 'N' hoặc 'n' để mở form thêm giải đấu mới
  if (e.key === 'n' || e.key === 'N') {
    if (!document.getElementById('modalContainer')) {
      e.preventDefault();
      window.openActivityModal();
    }
  }
});

// Định kỳ kiểm tra ngầm mỗi 60 giây để cập nhật giải đấu mới thêm từ Telegram mà không gây lag hay giật màn hình
let lastSyncTimestamp = Date.now();

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastSyncTimestamp > 60000) {
    lastSyncTimestamp = Date.now();
    pullFromGoogleSheet(true);
  }
});

setInterval(() => {
  if (document.visibilityState === 'visible') {
    lastSyncTimestamp = Date.now();
    pullFromGoogleSheet(true);
  }
}, 60000);
