// ==============================================================================
// LUCIAN UX/UI SUITE SHOWCASE & NAVIGATION EXPLORER (13 COMPONENTS)
// MIT License 2026 Seokwoooo · Hệ thống Quản lý TDTT Phường Tân Khai
// ==============================================================================

import { switchTab } from './sidebar.js';
import { openQrShareModal } from './qrShare.js';
import { openPinVerifyModal } from './pinVerify.js';
import { openPlanScannerModal } from './planScanner.js';
import { openRestoreDataModal } from '../services/backupService.js';
import { openCommandPalette } from './commandPalette.js';
import { openFullscreenMenu } from './fullscreenMenu.js';
import { triggerSafeDelete } from '../utils/undoToast.js';
import { toggleDarkMode, showToast } from '../utils/toast.js';

export const LUCIAN_COMPONENTS = [
  {
    id: '#408',
    name: 'Account menu',
    title: 'Menu Tài khoản Cán bộ (Spring Dropdown)',
    desc: 'Avatar cán bộ góc phải xổ menu đàn hồi lò xo với phân quyền, hồ sơ, sao lưu, bảo mật và đăng xuất.',
    location: 'Thanh Header trên cùng (Góc phải)',
    badge: 'Đang hoạt động',
    icon: 'account_circle',
    color: 'emerald',
    action: () => {
      closeUxuiShowcaseModal();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        const btn = document.getElementById('accountMenuBtn');
        if (btn) btn.click();
      }, 300);
    }
  },
  {
    id: '#095',
    name: 'Bar chart that changes shape',
    title: 'Biểu đồ Cột Biến đổi Hình dạng (W · M · Q)',
    desc: 'Thống kê lượt VĐV 12 tháng, chuyển đổi chu kỳ mượt mà, đường Avg tự dịch chuyển và tooltip so sánh.',
    location: 'Bảng điều khiển Tổng quan (Dashboard)',
    badge: 'Đang hoạt động',
    icon: 'bar_chart',
    color: 'sky',
    action: () => {
      closeUxuiShowcaseModal();
      switchTab('bang-dieu-khien');
      setTimeout(() => {
        const el = document.getElementById('shapeBarContainer');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  },
  {
    id: '#471',
    name: 'Command K button',
    title: 'Nút Tìm kiếm Toàn năng (Keycaps Sink & Ripple)',
    desc: 'Nút tìm kiếm hiển thị phím tắt Ctrl + K, hiệu ứng phím chìm và gợn sóng khi bấm để mở Command Palette.',
    location: 'Thanh Header (Thanh công cụ)',
    badge: 'Đang hoạt động',
    icon: 'search',
    color: 'emerald',
    action: () => {
      closeUxuiShowcaseModal();
      openCommandPalette();
    }
  },
  {
    id: '#447',
    name: 'Day–night dark mode toggle',
    title: 'Nút Chuyển Đổi Sáng / Tối (Sun, Moon & Stars)',
    desc: 'Nút dạng viên thuốc với mặt trời, đám mây ban ngày và mặt trăng có hố va chạm, các vì sao ban đêm.',
    location: 'Thanh Header (Bên cạnh Avatar)',
    badge: 'Đang hoạt động',
    icon: 'dark_mode',
    color: 'amber',
    action: (e) => {
      toggleDarkMode(e);
      showToast('Chuyển đổi giao diện', 'Đã chuyển chế độ Sáng / Tối thành công.');
    }
  },
  {
    id: '#097',
    name: 'Donut that re-splits',
    title: 'Biểu đồ Tròn Tự động Chia Lại Góc 360°',
    desc: 'Cơ cấu bộ môn thể thao: rê chuột lát cắt trượt ra 7px, bấm vào để bật/tắt môn và tính toán lại 360° với số đếm động.',
    location: 'Bảng điều khiển Tổng quan (Dashboard)',
    badge: 'Đang hoạt động',
    icon: 'pie_chart',
    color: 'indigo',
    action: () => {
      closeUxuiShowcaseModal();
      switchTab('bang-dieu-khien');
      setTimeout(() => {
        const el = document.getElementById('resplitDonutContainer');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  },
  {
    id: '#403',
    name: 'Email sign-in form',
    title: 'Màn hình Đăng nhập (Mắt chớp & Rung cảnh báo)',
    desc: 'Form đăng nhập cán bộ với đôi mắt dõi theo khi nhập mật khẩu và hiệu ứng rung lắc khi phát hiện sai sót.',
    location: 'Màn hình Đăng nhập hệ thống (Auth)',
    badge: 'Đang hoạt động',
    icon: 'lock',
    color: 'purple',
    action: () => {
      closeUxuiShowcaseModal();
      if (typeof window.openLoginModal === 'function') {
        window.openLoginModal();
      } else {
        showToast('Form đăng nhập #403', 'Hệ thống hiện đang ở trạng thái Cán bộ Đã xác thực.');
      }
    }
  },
  {
    id: '#432',
    name: 'File upload',
    title: 'Vùng Tải Tệp Kéo Thả (Document Drop & Ring Sweep)',
    desc: 'Kéo thả tệp Kế hoạch hoặc file JSON sao lưu: icon tài liệu rơi từ trên xuống, vòng tròn quét tiến độ và dấu tick xanh bật nảy.',
    location: 'Quét Kế hoạch năm & Phục hồi Sao lưu',
    badge: 'Mới tích hợp',
    icon: 'upload_file',
    color: 'rose',
    action: () => {
      closeUxuiShowcaseModal();
      openPlanScannerModal();
    }
  },
  {
    id: '#045',
    name: 'Full-screen menu from the button',
    title: 'Menu Toàn Màn hình Bung Tròn từ Nút Bấm',
    desc: 'Hiệu ứng mở rộng vòng tròn đồng tâm từ vị trí click chuột, mở ra bảng điều hướng toàn cảnh trên di động.',
    location: 'Thanh điều hướng Di động / Header',
    badge: 'Đang hoạt động',
    icon: 'fullscreen',
    color: 'teal',
    action: (e) => {
      closeUxuiShowcaseModal();
      openFullscreenMenu(e);
    }
  },
  {
    id: '#438',
    name: 'Loading to done button',
    title: 'Nút Đồng bộ (Co Tròn Xoay -> Tick Xanh Mint)',
    desc: 'Nút Đồng bộ Drive: co ngắn thành nút tròn xoay loading, vẽ dấu check xanh mint phát sáng rồi mở rộng trở lại.',
    location: 'Thanh công cụ Quản lý Giải đấu',
    badge: 'Đang hoạt động',
    icon: 'sync',
    color: 'emerald',
    action: () => {
      closeUxuiShowcaseModal();
      switchTab('quan-ly-giai-dau');
      setTimeout(() => {
        const btn = document.querySelector('.u438-b');
        if (btn) {
          btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          btn.classList.add('ring-4', 'ring-emerald-400');
          setTimeout(() => btn.classList.remove('ring-4', 'ring-emerald-400'), 2000);
        }
      }, 400);
    }
  },
  {
    id: '#449',
    name: 'Pagination',
    title: 'Thanh Phân Trang 7 Nút Lò Xo Động Học',
    desc: 'Thanh điều hướng số trang với viên thuốc active nảy đàn hồi, chuyển trang mượt mà cho bảng 31 giải đấu.',
    location: 'Chân bảng Giải đấu (Table Footer)',
    badge: 'Đang hoạt động',
    icon: 'first_page',
    color: 'cyan',
    action: () => {
      closeUxuiShowcaseModal();
      switchTab('quan-ly-giai-dau');
      setTimeout(() => {
        const p = document.querySelector('.u449');
        if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 400);
    }
  },
  {
    id: '#478',
    name: 'QR code share',
    title: 'Chia sẻ Mã QR Quét Laser SVG & 4 Góc Zoom',
    desc: 'Modal hiển thị mã QR vector sắc nét với tia laser quét dọc công nghệ cao, sao chép link và tải ảnh QR.',
    location: 'Từng hàng giải đấu & Menu tài khoản',
    badge: 'Đang hoạt động',
    icon: 'qr_code_2',
    color: 'emerald',
    action: () => {
      closeUxuiShowcaseModal();
      openQrShareModal();
    }
  },
  {
    id: '#470',
    name: 'Undo button',
    title: 'Nút Hoàn Tác Xóa Đếm Ngược 5 Giây',
    desc: 'Thanh thông báo an toàn đếm ngược hình tròn 5 giây kèm nút Hoàn tác ngay khi xóa giải đấu hoặc dữ liệu.',
    location: 'Xóa giải đấu / CLB / CSVC / Dự toán',
    badge: 'Đang hoạt động',
    icon: 'undo',
    color: 'amber',
    action: () => {
      triggerSafeDelete({
        itemName: 'giải đấu mẫu (Thử nghiệm tính năng Hoàn tác #470)',
        onUndo: () => {
          showToast('Đã hoàn tác', 'Khôi phục mục dữ liệu thành công!');
        },
        onCommit: () => {
          showToast('Đã xác nhận', 'Dữ liệu đã được xóa an toàn.');
        },
        duration: 5000
      });
    }
  },
  {
    id: '#406',
    name: 'Verification code',
    title: 'Nhập Mã PIN 6 Chữ Số Xác Thực Quản Trị',
    desc: '6 ô nhập PIN bảo mật với hiệu ứng nảy số, rung khi sai mã và hợp nhất thành vòng tròn check khi đúng.',
    location: 'Menu Cán bộ -> Xác thực Quản trị tối cao',
    badge: 'Đang hoạt động',
    icon: 'pin',
    color: 'amber',
    action: () => {
      closeUxuiShowcaseModal();
      openPinVerifyModal({
        title: 'XÁC THỰC QUẢN TRỊ VIÊN TỐI CAO',
        subtitle: 'Nhập mã PIN 6 số (mặc định: 000000) để mở khóa toàn bộ quyền chỉnh sửa chuyên sâu',
        onSuccess: () => {
          showToast('Đã mở khóa', 'Xác thực thành công quyền Quản trị viên tối cao.');
        }
      });
    }
  }
];

export function openUxuiShowcaseModal() {
  const existing = document.getElementById('uxuiShowcaseModal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'uxuiShowcaseModal';
  modal.className = 'fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5';
  modal.innerHTML = `
    <div class="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 modal-animate text-slate-800 dark:text-slate-100 overflow-hidden text-left">
      
      <!-- Modal Header -->
      <div class="p-5 sm:p-6 bg-gradient-to-r from-emerald-900 via-teal-950 to-slate-950 text-white shrink-0 relative border-b border-white/10">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 mb-1.5 flex-wrap">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-red-950 shadow-xs">
                Bộ sưu tập thiết kế
              </span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                13/13 Thành phần Lucian UX/UI đã tích hợp
              </span>
            </div>
            <h2 class="text-lg sm:text-xl font-black text-white tracking-wide flex items-center gap-2">
              <span class="material-symbols-outlined text-[26px] text-amber-300">auto_awesome</span>
              Bản Đồ Thiết Kế & Trải Nghiệm UX/UI Hệ Thống
            </h2>
            <p class="text-xs text-emerald-200/80 mt-1 max-w-2xl leading-relaxed">
              Tất cả 13 thiết kế micro-interactions cao cấp đã được bố trí và tích hợp hoàn toàn hợp lý vào đúng các vị trí nghiệp vụ thực tế của Cán bộ TDTT Phường Tân Khai.
            </p>
          </div>
          <button onclick="window.closeUxuiShowcaseModal()" class="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0" title="Đóng">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
      </div>

      <!-- Component Cards Grid (Scrollable) -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-slate-50 dark:bg-slate-950/60">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${LUCIAN_COMPONENTS.map((item, idx) => `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div>
                <div class="flex items-start justify-between gap-2 mb-2">
                  <div class="flex items-center gap-2.5">
                    <span class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                      ${item.id}
                    </span>
                    <div>
                      <h4 class="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        ${item.title}
                      </h4>
                      <span class="text-[10px] font-mono text-slate-400 block">${item.name}.txt</span>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded-full text-[9.5px] font-bold ${item.badge === 'Mới tích hợp' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'} shrink-0">
                    ${item.badge}
                  </span>
                </div>
                <p class="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  ${item.desc}
                </p>
              </div>

              <div class="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate" title="${item.location}">
                  <span class="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400">place</span>
                  <span class="truncate">${item.location}</span>
                </span>
                <button 
                  type="button" 
                  onclick="window.triggerLucianAction(${idx}, event)" 
                  class="px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80 hover:bg-emerald-100 dark:hover:bg-emerald-900 border border-emerald-300 dark:border-emerald-800 transition-all flex items-center gap-1 shrink-0 btn-press cursor-pointer"
                >
                  <span>Trải nghiệm</span>
                  <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
        <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
          <span class="material-symbols-outlined text-[18px] text-emerald-600">verified</span>
          <span>Bộ mã nguồn chuẩn ES6 Module hóa · Tối ưu hiệu năng 60 FPS</span>
        </div>
        <button 
          type="button" 
          onclick="window.closeUxuiShowcaseModal()" 
          class="px-5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Đóng
        </button>
      </div>

    </div>
  `;

  document.body.appendChild(modal);
}

export function closeUxuiShowcaseModal() {
  const m = document.getElementById('uxuiShowcaseModal');
  if (m) m.remove();
}

export function triggerLucianAction(index, event) {
  const item = LUCIAN_COMPONENTS[index];
  if (item && typeof item.action === 'function') {
    item.action(event);
  }
}

window.openUxuiShowcaseModal = openUxuiShowcaseModal;
window.closeUxuiShowcaseModal = closeUxuiShowcaseModal;
window.triggerLucianAction = triggerLucianAction;
