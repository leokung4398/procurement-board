/**
 * 微笑單車採購佈告欄 — 共用「零佔版面・分類項目智慧提示引擎」
 * 同時支援前台 (index.html) 與後台 (admin.html / js/admin.js)
 * 動態同步 Firestore `dictionary/keywords`，並內建 9 大標準分類完整預設詞庫。
 */
(function (global) {
  'use strict';

  const DEFAULT_CATEGORIES = [
    {
      id: 'c1', order: 1, name: '一、採購管理', isActive: true,
      keywords: [
        '採購進度更新', '採購案件追蹤', '採購完成通知', '延遲原因說明', '其他進度事項',
        '詢價需求通知', 'RFQ報價邀請', '報價回覆通知', '報價異動通知', '價格調整通知',
        '維修報價通知', 'PO異動通知', 'PO取消通知', '數量變更通知', '規格變更通知', '交貨地點異動通知'
      ]
    },
    {
      id: 'c2', order: 2, name: '二、供應商管理', isActive: true,
      keywords: [
        '供應商新增', '供應商資料異動', '供應商資格審查', '供應商評鑑結果', '供應商稽核通知',
        '供應商停用', '供應商恢復', '供應商作業通知', '交付要求通知', '包裝要求通知',
        '出貨規範通知', '供應商會議通知', '供應商公告事項'
      ]
    },
    {
      id: 'c3', order: 3, name: '三、品質管理', isActive: true,
      keywords: [
        '來料品質異常通知', '不良品退貨通知', '不良品換貨通知', '返修處理通知', '8D改善報告', '品質改善結果通知'
      ]
    },
    {
      id: 'c4', order: 4, name: '四、工程管理', isActive: true,
      keywords: [
        'ECN工程變更通知', 'ECR工程變更通知', 'BOM變更通知', '圖面變更通知', '規格變更通知',
        '料號變更通知', '規格停用通知', '料號停用通知', '變更生效通知'
      ]
    },
    {
      id: 'c5', order: 5, name: '五、物流管理', isActive: true,
      keywords: [
        '交貨安排通知', '交貨異常通知', '交期異動通知', '交期延期通知', '物料短缺通知',
        '交貨地點變更通知', '文件缺件通知', '文件補件通知', '回收物料處理通知', '交期風險通知'
      ]
    },
    {
      id: 'c6', order: 6, name: '六、倉儲管理', isActive: true,
      keywords: [
        '入庫作業通知', '出庫作業通知', '庫存異動通知', '盤點作業通知',
        '儲位調整通知', '呆滯料處理通知', '安全庫存預警', '退料入庫通知'
      ]
    },
    {
      id: 'c7', order: 7, name: '七、文件管理', isActive: true,
      keywords: [
        '表單範本', '作業文件', '規格文件', '圖面資料', '報告文件', '其他附件'
      ]
    },
    {
      id: 'c8', order: 8, name: '八、公告管理', isActive: true,
      keywords: [
        '採購政策公告', '採購流程公告', '作業規範公告', '採購注意事項', '重要事項通知', '其他採購公告',
        '系統維護通知', '系統功能更新', '操作說明公告', '權限異動通知', '系統異常通知', '其他系統公告'
      ]
    },
    {
      id: 'c9', order: 9, name: '九、其他', isActive: true,
      keywords: [
        '流程異動通知', '作業調整通知', '特殊案件通知', '臨時事項通知', '跨部門協調事項'
      ]
    }
  ];

  const CATEGORY_THEMES = {
    '採購管理': { icon: '📋', accent: '#2563eb', softBg: '#eff6ff', softBorder: '#bfdbfe', pillText: '#1d4ed8', bar: '#3b82f6' },
    '供應商管理': { icon: '🤝', accent: '#4f46e5', softBg: '#eef2ff', softBorder: '#c7d2fe', pillText: '#4338ca', bar: '#6366f1' },
    '品質管理': { icon: '🔧', accent: '#059669', softBg: '#ecfdf5', softBorder: '#a7f3d0', pillText: '#047857', bar: '#10b981' },
    '工程管理': { icon: '⚙️', accent: '#7c3aed', softBg: '#f5f3ff', softBorder: '#ddd6fe', pillText: '#6d28d9', bar: '#8b5cf6' },
    '物流管理': { icon: '🚚', accent: '#0284c7', softBg: '#f0f9ff', softBorder: '#bae6fd', pillText: '#0369a1', bar: '#0ea5e9' },
    '倉儲管理': { icon: '📦', accent: '#d97706', softBg: '#fffbeb', softBorder: '#fde68a', pillText: '#b45309', bar: '#f59e0b' },
    '文件管理': { icon: '📁', accent: '#0d9488', softBg: '#f0fdfa', softBorder: '#99f6e4', pillText: '#0f766e', bar: '#14b8a6' },
    '公告管理': { icon: '📢', accent: '#e11d48', softBg: '#fff1f2', softBorder: '#fecdd3', pillText: '#be123c', bar: '#f43f5e' },
    '其他': { icon: '📝', accent: '#475569', softBg: '#f8fafc', softBorder: '#cbd5e1', pillText: '#334155', bar: '#64748b' }
  };

  const LEGACY_ALIASES = {
    '採購作業進度': '採購管理'
  };

  let _categories = normalizeCategories(DEFAULT_CATEGORIES);
  let _tipOpenTimer = null;
  let _tipCloseTimer = null;
  let _guideOpenTimer = null;
  let _guideCloseTimer = null;
  let _tipPinned = false;
  let _guidePinned = false;
  let _tipAnchor = null;
  let _guideAnchor = null;
  let _tipCtx = null;
  let _guideCtx = null;
  let _guideQuery = '';
  let _actionHandlers = {};

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripPrefix(name) {
    const cleaned = String(name || '').replace(/^[一二三四五六七八九十]+、\s*/, '').trim();
    return LEGACY_ALIASES[cleaned] || cleaned;
  }

  function getTheme(name) {
    const key = stripPrefix(name);
    return CATEGORY_THEMES[key] || { icon: '📂', accent: '#4f46e5', softBg: '#eef2ff', softBorder: '#c7d2fe', pillText: '#4338ca', bar: '#6366f1' };
  }

  function normalizeCategories(rawList) {
    if (!Array.isArray(rawList) || rawList.length === 0) {
      return DEFAULT_CATEGORIES.map(c => ({
        id: c.id,
        order: c.order,
        name: c.name,
        baseName: stripPrefix(c.name),
        theme: getTheme(c.name),
        keywords: c.keywords.slice()
      }));
    }
    return rawList
      .filter(c => c && c.isActive !== false && (c.name || '').trim())
      .slice()
      .sort((a, b) => (a.order || 999) - (b.order || 999))
      .map((c, idx) => {
        const kws = Array.isArray(c.keywords)
          ? c.keywords
              .filter(k => (typeof k === 'string' ? k.trim() : (k && k.isActive !== false && (k.text || '').trim())))
              .slice()
              .sort((a, b) => ((a && a.order) || 999) - ((b && b.order) || 999))
              .map(k => (typeof k === 'string' ? k.trim() : String(k.text).trim()))
          : [];
        return {
          id: c.id || ('cat_' + idx),
          order: c.order || (idx + 1),
          name: String(c.name).trim(),
          baseName: stripPrefix(c.name),
          theme: getTheme(c.name),
          keywords: kws
        };
      });
  }

  function findCategory(nameOrTitle) {
    if (!nameOrTitle) return null;
    const exact = _categories.find(c => c.name === String(nameOrTitle).trim());
    if (exact) return exact;
    const base = stripPrefix(nameOrTitle);
    if (!base) return null;
    return _categories.find(c => c.baseName === base || c.name.includes(base) || base.includes(c.baseName)) || null;
  }

  function ensureStyles() {
    if (document.getElementById('cat-hints-style')) return;
    const style = document.createElement('style');
    style.id = 'cat-hints-style';
    style.textContent = `
      #cat-hint-popover {
        position: fixed;
        width: min(360px, calc(100vw - 28px));
      }
      #cat-guide-popover {
        position: fixed;
        width: min(460px, calc(100vw - 28px));
        max-height: 76vh;
      }
      @keyframes catHintPopIn {
        from { opacity: 0; transform: translateY(4px) scale(0.985); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      .cat-hint-pop {
        animation: catHintPopIn 0.14s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .cat-hint-scroll::-webkit-scrollbar { width: 6px; }
      .cat-hint-scroll::-webkit-scrollbar-track { background: transparent; }
      .cat-hint-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 999px; }
      .cat-hint-scroll::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      .cat-hint-pill {
        transition: all 0.14s ease;
      }
      .cat-hint-pill:hover {
        transform: translateY(-1px);
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
      }
      @media print {
        #cat-hint-popover, #cat-guide-popover, #cat-hint-backdrop, .cat-hint-trigger, .cat-hint-icon-btn {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureDom() {
    ensureStyles();
    if (!document.getElementById('cat-hint-backdrop')) {
      const bd = document.createElement('div');
      bd.id = 'cat-hint-backdrop';
      bd.setAttribute('data-no-highlight', 'true');
      bd.setAttribute('data-print-hide', 'true');
      bd.className = 'hidden fixed inset-0 z-[135] bg-slate-900/25 backdrop-blur-[1px] sm:hidden';
      bd.addEventListener('click', () => { closeAll(); });
      document.body.appendChild(bd);
    }
    if (!document.getElementById('cat-hint-popover')) {
      const pop = document.createElement('div');
      pop.id = 'cat-hint-popover';
      pop.setAttribute('data-no-highlight', 'true');
      pop.setAttribute('data-print-hide', 'true');
      pop.setAttribute('role', 'tooltip');
      pop.className = 'hidden fixed z-[140] w-[320px] sm:w-[360px] max-w-[calc(100vw-24px)] bg-white/98 backdrop-blur-md rounded-2xl border border-slate-200/95 shadow-2xl shadow-slate-900/15 overflow-hidden text-left';
      pop.addEventListener('mouseenter', () => { clearTimeout(_tipCloseTimer); });
      pop.addEventListener('mouseleave', () => { if (!_tipPinned) scheduleTipClose(); });
      pop.addEventListener('click', handlePopoverClick);
      document.body.appendChild(pop);
    }
    if (!document.getElementById('cat-guide-popover')) {
      const guide = document.createElement('div');
      guide.id = 'cat-guide-popover';
      guide.setAttribute('data-no-highlight', 'true');
      guide.setAttribute('data-print-hide', 'true');
      guide.setAttribute('role', 'dialog');
      guide.setAttribute('aria-label', '九大分類項目總覽');
      guide.className = 'hidden fixed z-[140] w-[460px] max-w-[calc(100vw-24px)] max-h-[76vh] bg-white/98 backdrop-blur-md rounded-2xl border border-slate-200/95 shadow-2xl shadow-slate-900/20 flex flex-col overflow-hidden text-left';
      guide.addEventListener('mouseenter', () => { clearTimeout(_guideCloseTimer); });
      guide.addEventListener('mouseleave', () => { if (!_guidePinned) scheduleGuideClose(); });
      guide.addEventListener('click', handleGuideClick);
      document.body.appendChild(guide);
    }
  }

  function positionFloating(el, anchorEl, preferRight) {
    if (!el) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const margin = 14;
    const ew = Math.min(el.offsetWidth || (preferRight ? 460 : 360), vw - margin * 2);
    const eh = Math.min(el.offsetHeight || 260, vh - margin * 2);

    // 行動裝置：水平置中、垂直舒適留白，確保不超出可視區與捲軸
    if (vw < 640 || !anchorEl || !anchorEl.getBoundingClientRect) {
      el.style.left = Math.max(margin, Math.round((vw - ew) / 2)) + 'px';
      el.style.top = Math.max(margin + 24, Math.round((vh - eh) / 2)) + 'px';
      return;
    }

    const rect = anchorEl.getBoundingClientRect();
    const sidebarEl = anchorEl.closest('aside, #archive-sidebar, #sb');
    const rightRef = sidebarEl ? Math.max(rect.right, sidebarEl.getBoundingClientRect().right) : rect.right;

    let left, top;
    if (preferRight && rightRef + 12 + ew <= vw - margin) {
      // 優先貼齊側邊欄右側外緣（12px 呼吸間距），完全不遮蓋側邊欄與下拉選單
      left = rightRef + 12;
      top = Math.max(margin, rect.top - 48);
    } else {
      left = rect.left;
      if (left + ew > vw - margin) left = vw - margin - ew;
      if (left < margin) left = margin;

      const spaceBelow = vh - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      if (spaceBelow >= eh + 8 || spaceBelow >= spaceAbove) {
        top = rect.bottom + 8;
      } else {
        top = rect.top - eh - 8;
      }
    }

    if (top + eh > vh - margin) top = vh - margin - eh;
    if (top < margin) top = margin;
    if (left + ew > vw - margin) left = vw - margin - ew;
    if (left < margin) left = margin;

    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function renderTipContent(cat, ctx) {
    const t = cat.theme;
    const mode = (ctx && ctx.mode) || 'frontend';
    const activeSub = (ctx && ctx.activeSubtitle ? String(ctx.activeSubtitle).trim() : '');
    const isAdminSection = mode === 'admin-section';
    const actionLabel = isAdminSection
      ? '點擊項目可一鍵帶入子標題'
      : (mode === 'admin-modal'
        ? '點擊項目直接新增段落並帶入子標題'
        : '點擊項目可直接搜尋相關週報');

    const pillsHtml = cat.keywords.length > 0
      ? cat.keywords.map(kw => {
          const isMatch = activeSub && (kw === activeSub || kw.includes(activeSub) || activeSub.includes(kw));
          const styleStr = isMatch
            ? `background:${t.accent};color:#ffffff;border-color:${t.accent};box-shadow:0 2px 6px ${t.accent}33;`
            : `background:${t.softBg};color:${t.pillText};border-color:${t.softBorder};`;
          return `<button type="button" data-cat-kw="${escHtml(kw)}" data-cat-name="${escHtml(cat.name)}" class="cat-hint-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold border cursor-pointer leading-tight" style="${styleStr}">${isMatch ? '<span>✓</span>' : ''}<span>${escHtml(kw)}</span></button>`;
        }).join('')
      : '<span class="text-xs text-slate-400">此分類尚未設定來源關鍵字</span>';

    return `
      <div class="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2" style="background:linear-gradient(135deg, ${t.softBg} 0%, #ffffff 100%);">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-7 h-7 rounded-lg flex items-center justify-center text-base flex-shrink-0 border" style="background:#ffffff;border-color:${t.softBorder};">${t.icon}</span>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-slate-800 truncate">${escHtml(cat.name)}</div>
            <div class="text-[10.5px] text-slate-500 font-medium">涵蓋 <strong style="color:${t.accent};">${cat.keywords.length}</strong> 項常用作業主題</div>
          </div>
        </div>
        <button type="button" data-close-tip="1" class="w-6 h-6 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-600 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer flex-shrink-0" title="關閉提示 (Esc)">✕</button>
      </div>
      <div class="p-3.5 max-h-[46vh] overflow-y-auto cat-hint-scroll">
        <div class="flex flex-wrap gap-1.5">${pillsHtml}</div>
      </div>
      <div class="px-3.5 py-2 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
        <span class="text-slate-400 truncate">💡 ${actionLabel}</span>
        <button type="button" data-open-all-guide="1" class="font-bold text-indigo-600 hover:text-indigo-800 whitespace-nowrap cursor-pointer hover:underline">全部 9 類對照 →</button>
      </div>
    `;
  }

  function renderGuideListHtml(query, selectedCat, mode) {
    const q = (query || '').trim().toLowerCase();
    const selectedBase = selectedCat ? stripPrefix(selectedCat) : '';
    const isAdminSection = mode === 'admin-section';

    let matchCount = 0;
    const rows = _categories.map(cat => {
      const catMatches = !q || cat.name.toLowerCase().includes(q) || cat.keywords.some(k => k.toLowerCase().includes(q));
      if (!catMatches) return '';
      matchCount++;

      const t = cat.theme;
      const isSelected = selectedBase && cat.baseName === selectedBase;
      const filteredKws = q && !cat.name.toLowerCase().includes(q)
        ? cat.keywords.filter(k => k.toLowerCase().includes(q))
        : cat.keywords;

      const pills = filteredKws.map(kw => {
        const isHit = q && kw.toLowerCase().includes(q);
        const st = isHit
          ? 'background:#fef08a;color:#854d0e;border-color:#eab308;font-weight:700;'
          : `background:${t.softBg};color:${t.pillText};border-color:${t.softBorder};`;
        return `<button type="button" data-guide-kw="${escHtml(kw)}" data-guide-cat="${escHtml(cat.name)}" class="cat-hint-pill inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer leading-snug" style="${st}">${escHtml(kw)}</button>`;
      }).join('');

      const filterBtnText = isAdminSection ? '套用此分類' : '篩選此類';
      return `
        <div data-guide-row="${escHtml(cat.name)}" class="rounded-xl border p-2.5 transition-all ${isSelected ? 'bg-indigo-50/50 border-indigo-300 ring-2 ring-indigo-200/70 shadow-2xs' : 'bg-white border-slate-200/80 hover:border-slate-300'}">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-1.5 h-4 rounded-full flex-shrink-0" style="background:${t.bar};"></span>
              <span class="text-sm leading-none">${t.icon}</span>
              <span class="text-xs font-extrabold text-slate-800 truncate">${escHtml(cat.name)}</span>
              <span class="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500">${cat.keywords.length} 項</span>
              ${isSelected ? '<span class="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-600 text-white">目前</span>' : ''}
            </div>
            <button type="button" data-guide-select-cat="${escHtml(cat.name)}" class="text-[11px] font-bold px-2 py-0.5 rounded-md border transition-colors cursor-pointer flex-shrink-0" style="color:${t.accent};background:${t.softBg};border-color:${t.softBorder};">${filterBtnText}</button>
          </div>
          <div class="flex flex-wrap gap-1 pl-3">${pills || '<span class="text-[11px] text-slate-400">無關鍵字</span>'}</div>
        </div>
      `;
    }).join('');

    if (matchCount === 0) {
      return `
        <div class="py-10 text-center text-slate-400 space-y-1.5">
          <div class="text-2xl">🔎</div>
          <div class="text-xs font-semibold text-slate-600">找不到符合「${escHtml(query)}」的分類項目</div>
          <div class="text-[11px]">請嘗試其他關鍵字（如：報價、ECN、盤點、交期、退貨）</div>
        </div>
      `;
    }
    return rows;
  }

  function renderGuideContent(ctx) {
    const mode = (ctx && ctx.mode) || 'frontend';
    const selected = (ctx && ctx.selected) || '';
    const totalKw = _categories.reduce((acc, c) => acc + c.keywords.length, 0);
    const footerHint = mode === 'admin-section'
      ? '點擊分類可切換該段分類，點擊項目可一鍵帶入子標題'
      : (mode === 'admin-filter'
        ? '點擊分類或項目可直接篩選左側週報；可於「設定中心 › 關鍵字資料庫」維護'
        : '點擊「篩選此類」或任一項目膠囊，即可立即檢索相關週報');

    return `
      <div class="px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-blue-50/30 flex items-center justify-between gap-2 flex-shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-sm shadow-xs flex-shrink-0">📂</span>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-extrabold text-slate-800 truncate">九大分類項目指南</div>
            <div class="text-[10.5px] text-slate-500">共 ${_categories.length} 大類 · ${totalKw} 項涵蓋主題（與雲端詞庫即時同步）</div>
          </div>
        </div>
        <button type="button" data-close-guide="1" class="w-7 h-7 rounded-full hover:bg-slate-200/80 text-slate-400 hover:text-slate-700 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer flex-shrink-0" title="關閉 (Esc)">✕</button>
      </div>
      <div class="px-3.5 py-2 border-b border-slate-100 bg-white flex-shrink-0">
        <div class="relative">
          <input type="text" id="cat-guide-search-input" value="${escHtml(_guideQuery)}" placeholder="輸入關鍵字速查所屬分類（例：ECN、盤點、報價、交期）..." class="w-full text-xs pl-7 pr-7 py-1.5 rounded-lg border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all">
          <svg class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          <button type="button" id="cat-guide-search-clear" data-clear-guide-search="1" class="${_guideQuery ? '' : 'hidden'} absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 text-[10px] font-bold flex items-center justify-center cursor-pointer">✕</button>
        </div>
      </div>
      <div id="cat-guide-list" class="p-3 space-y-2 overflow-y-auto cat-hint-scroll flex-1 bg-slate-50/50">
        ${renderGuideListHtml(_guideQuery, selected, mode)}
      </div>
      <div class="px-3.5 py-2 bg-white border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2 flex-shrink-0">
        <span class="truncate">💡 ${footerHint}</span>
      </div>
    `;
  }

  function handlePopoverClick(ev) {
    const closeBtn = ev.target.closest('[data-close-tip]');
    if (closeBtn) {
      ev.stopPropagation();
      closeTip();
      return;
    }
    const allBtn = ev.target.closest('[data-open-all-guide]');
    if (allBtn) {
      ev.stopPropagation();
      const anchor = _tipAnchor;
      const ctx = _tipCtx || {};
      closeTip();
      openGuide(anchor, {
        mode: ctx.mode || 'frontend',
        selected: ctx.catName || '',
        sectionIndex: ctx.sectionIndex
      }, true);
      return;
    }
    const kwBtn = ev.target.closest('[data-cat-kw]');
    if (kwBtn) {
      ev.stopPropagation();
      const kw = kwBtn.getAttribute('data-cat-kw');
      const catName = kwBtn.getAttribute('data-cat-name');
      const ctx = _tipCtx || {};
      closeTip();
      if (_actionHandlers.onKeywordClick) {
        _actionHandlers.onKeywordClick({ keyword: kw, category: catName, ctx });
      }
    }
  }

  function handleGuideClick(ev) {
    const closeBtn = ev.target.closest('[data-close-guide]');
    if (closeBtn) {
      ev.stopPropagation();
      closeGuide();
      return;
    }
    const clearBtn = ev.target.closest('[data-clear-guide-search]');
    if (clearBtn) {
      ev.stopPropagation();
      _guideQuery = '';
      const inp = document.getElementById('cat-guide-search-input');
      if (inp) { inp.value = ''; inp.focus(); }
      clearBtn.classList.add('hidden');
      const list = document.getElementById('cat-guide-list');
      if (list && _guideCtx) list.innerHTML = renderGuideListHtml('', _guideCtx.selected || '', _guideCtx.mode || 'frontend');
      return;
    }
    const catBtn = ev.target.closest('[data-guide-select-cat]');
    if (catBtn) {
      ev.stopPropagation();
      const catName = catBtn.getAttribute('data-guide-select-cat');
      const ctx = _guideCtx || {};
      closeGuide();
      if (_actionHandlers.onCategorySelect) {
        _actionHandlers.onCategorySelect({ category: catName, ctx });
      }
      return;
    }
    const kwBtn = ev.target.closest('[data-guide-kw]');
    if (kwBtn) {
      ev.stopPropagation();
      const kw = kwBtn.getAttribute('data-guide-kw');
      const catName = kwBtn.getAttribute('data-guide-cat');
      const ctx = _guideCtx || {};
      closeGuide();
      if (_actionHandlers.onKeywordClick) {
        _actionHandlers.onKeywordClick({ keyword: kw, category: catName, ctx });
      }
    }
  }

  function openTip(anchorEl, catName, opts, pinned) {
    const cat = findCategory(catName);
    if (!cat) return;
    ensureDom();
    closeGuide();
    clearTimeout(_tipCloseTimer);
    clearTimeout(_tipOpenTimer);

    _tipAnchor = anchorEl;
    _tipPinned = !!pinned;
    _tipCtx = Object.assign({}, opts || {}, { catName: cat.name });

    const pop = document.getElementById('cat-hint-popover');
    pop.innerHTML = renderTipContent(cat, _tipCtx);
    pop.classList.remove('hidden');
    pop.classList.remove('cat-hint-pop');
    void pop.offsetWidth;
    pop.classList.add('cat-hint-pop');

    positionFloating(pop, anchorEl, false);
    requestAnimationFrame(() => {
      if (!pop.classList.contains('hidden') && _tipAnchor === anchorEl) positionFloating(pop, anchorEl, false);
    });
    const bd = document.getElementById('cat-hint-backdrop');
    if (bd && window.innerWidth < 640) bd.classList.remove('hidden');
  }

  function closeTip() {
    clearTimeout(_tipOpenTimer);
    clearTimeout(_tipCloseTimer);
    _tipPinned = false;
    _tipAnchor = null;
    const pop = document.getElementById('cat-hint-popover');
    if (pop) pop.classList.add('hidden');
    const guide = document.getElementById('cat-guide-popover');
    const bd = document.getElementById('cat-hint-backdrop');
    if (bd && (!guide || guide.classList.contains('hidden'))) bd.classList.add('hidden');
  }

  function scheduleTipOpen(anchorEl, catName, opts) {
    if (_tipPinned) return;
    clearTimeout(_tipCloseTimer);
    clearTimeout(_tipOpenTimer);
    const delay = (opts && typeof opts.delay === 'number') ? opts.delay : 120;
    _tipOpenTimer = setTimeout(() => {
      openTip(anchorEl, catName, opts, false);
    }, delay);
  }

  function scheduleTipClose(delayMs) {
    clearTimeout(_tipOpenTimer);
    if (_tipPinned) return;
    clearTimeout(_tipCloseTimer);
    _tipCloseTimer = setTimeout(() => {
      if (!_tipPinned) closeTip();
    }, typeof delayMs === 'number' ? delayMs : 220);
  }

  function toggleTip(anchorEl, catName, opts) {
    const pop = document.getElementById('cat-hint-popover');
    const isSame = _tipPinned && pop && !pop.classList.contains('hidden') && _tipAnchor === anchorEl;
    if (isSame) {
      closeTip();
    } else {
      openTip(anchorEl, catName, opts, true);
    }
  }

  function openGuide(anchorEl, opts, pinned) {
    ensureDom();
    closeTip();
    clearTimeout(_guideCloseTimer);
    clearTimeout(_guideOpenTimer);

    _guideAnchor = anchorEl;
    _guidePinned = !!pinned;
    _guideCtx = Object.assign({}, opts || {});
    _guideQuery = '';

    const guide = document.getElementById('cat-guide-popover');
    guide.innerHTML = renderGuideContent(_guideCtx);
    guide.classList.remove('hidden');
    guide.classList.remove('cat-hint-pop');
    void guide.offsetWidth;
    guide.classList.add('cat-hint-pop');

    positionFloating(guide, anchorEl, true);
    requestAnimationFrame(() => {
      if (!guide.classList.contains('hidden') && _guideAnchor === anchorEl) positionFloating(guide, anchorEl, true);
    });
    const bd = document.getElementById('cat-hint-backdrop');
    if (bd && window.innerWidth < 640) bd.classList.remove('hidden');

    const inp = document.getElementById('cat-guide-search-input');
    if (inp) {
      inp.addEventListener('input', () => {
        _guideQuery = inp.value;
        const clr = document.getElementById('cat-guide-search-clear');
        if (clr) clr.classList.toggle('hidden', !_guideQuery);
        const list = document.getElementById('cat-guide-list');
        if (list) list.innerHTML = renderGuideListHtml(_guideQuery, _guideCtx.selected || '', _guideCtx.mode || 'frontend');
      });
      // 若使用者輸入搜尋框，自動改為釘選模式避免滑鼠移開時關閉
      inp.addEventListener('focus', () => { _guidePinned = true; });
    }

    // 若已選擇特定分類，自動捲動至該分類列
    if (_guideCtx.selected) {
      const targetRow = guide.querySelector(`[data-guide-row="${CSS.escape ? CSS.escape(_guideCtx.selected) : _guideCtx.selected}"]`);
      if (targetRow) {
        setTimeout(() => targetRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
      }
    }
  }

  function closeGuide() {
    clearTimeout(_guideOpenTimer);
    clearTimeout(_guideCloseTimer);
    _guidePinned = false;
    _guideAnchor = null;
    const guide = document.getElementById('cat-guide-popover');
    if (guide) guide.classList.add('hidden');
    const pop = document.getElementById('cat-hint-popover');
    const bd = document.getElementById('cat-hint-backdrop');
    if (bd && (!pop || pop.classList.contains('hidden'))) bd.classList.add('hidden');
  }

  function scheduleGuideOpen(anchorEl, opts) {
    if (_guidePinned) return;
    clearTimeout(_guideCloseTimer);
    clearTimeout(_guideOpenTimer);
    _guideOpenTimer = setTimeout(() => {
      openGuide(anchorEl, opts, false);
    }, 180);
  }

  function scheduleGuideClose(delayMs) {
    clearTimeout(_guideOpenTimer);
    if (_guidePinned) return;
    clearTimeout(_guideCloseTimer);
    _guideCloseTimer = setTimeout(() => {
      if (!_guidePinned) closeGuide();
    }, typeof delayMs === 'number' ? delayMs : 240);
  }

  function toggleGuide(anchorEl, opts) {
    const guide = document.getElementById('cat-guide-popover');
    const isSame = _guidePinned && guide && !guide.classList.contains('hidden') && _guideAnchor === anchorEl;
    if (isSame) {
      closeGuide();
    } else {
      openGuide(anchorEl, opts, true);
    }
  }

  function closeAll() {
    closeTip();
    closeGuide();
  }

  // 為既有的分類 <select> 動態掛上原生 title 項目提示（不改變既有選項值與版面）
  function enhanceSelectOptions(selectEl) {
    if (!selectEl) return;
    Array.from(selectEl.options || []).forEach(opt => {
      if (!opt.value) {
        opt.title = '顯示全部九大分類週報';
        return;
      }
      const cat = findCategory(opt.value);
      if (cat && cat.keywords.length > 0) {
        opt.title = `${cat.name}（${cat.keywords.length} 項）：${cat.keywords.join('、')}`;
      }
    });
  }

  function getPreviewSummary(nameOrTitle, maxItems) {
    const cat = findCategory(nameOrTitle);
    if (!cat || !cat.keywords.length) return '';
    const limit = maxItems || 6;
    const head = cat.keywords.slice(0, limit).join('・');
    return cat.keywords.length > limit ? `${head}…（共 ${cat.keywords.length} 項）` : head;
  }

  // 全域事件：點外部關閉、Esc 關閉、視窗縮放重定位
  document.addEventListener('click', (ev) => {
    const pop = document.getElementById('cat-hint-popover');
    const guide = document.getElementById('cat-guide-popover');
    const inPop = pop && !pop.classList.contains('hidden') && pop.contains(ev.target);
    const inGuide = guide && !guide.classList.contains('hidden') && guide.contains(ev.target);
    const inTrigger = ev.target.closest('.cat-hint-trigger, .cat-hint-icon-btn');
    if (!inPop && !inGuide && !inTrigger) {
      closeAll();
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const pop = document.getElementById('cat-hint-popover');
      const guide = document.getElementById('cat-guide-popover');
      if ((pop && !pop.classList.contains('hidden')) || (guide && !guide.classList.contains('hidden'))) {
        closeAll();
      }
    }
  });

  window.addEventListener('resize', () => {
    const pop = document.getElementById('cat-hint-popover');
    if (pop && !pop.classList.contains('hidden') && _tipAnchor) positionFloating(pop, _tipAnchor, false);
    const guide = document.getElementById('cat-guide-popover');
    if (guide && !guide.classList.contains('hidden') && _guideAnchor) positionFloating(guide, _guideAnchor, true);
  });

  global.CatHints = {
    setCategories(rawList) {
      _categories = normalizeCategories(rawList);
    },
    getCategories() {
      return _categories;
    },
    findCategory,
    getPreviewSummary,
    enhanceSelectOptions,
    configure(handlers) {
      _actionHandlers = Object.assign({}, _actionHandlers, handlers || {});
    },
    scheduleTipOpen,
    scheduleTipClose,
    toggleTip,
    closeTip,
    scheduleGuideOpen,
    scheduleGuideClose,
    toggleGuide,
    openGuide,
    closeGuide,
    closeAll
  };
})(window);
