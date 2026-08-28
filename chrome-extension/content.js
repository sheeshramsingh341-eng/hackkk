// ZEROX MOD - Chrome Extension Content Script (Live Server Data Interceptor)

(function () {
  'use strict';

  // ----------------------------------------------------
  // 1. Live Data Store & Interceptor Core (Verified Real Server Data)
  // ----------------------------------------------------
  const liveGameState = {
    latestPeriod: '',
    latestNumber: null,
    latestSize: '',
    isWaiting: true,
    lastUpdated: 0
  };

  let onResultReceivedCallback = null;

  function updateLiveResult(period, number, source = 'network') {
    if (!period || number === undefined || number === null) return;

    const num = parseInt(number, 10);
    if (isNaN(num)) return;

    const size = num >= 5 ? 'BIG' : 'SMALL';
    const cleanPeriod = String(period).slice(-5);

    liveGameState.latestPeriod = cleanPeriod;
    liveGameState.latestNumber = num;
    liveGameState.latestSize = size;
    liveGameState.isWaiting = false;
    liveGameState.lastUpdated = Date.now();

    console.log(`[ZEROX MOD Extension] Live Result Intercepted (${source}): Period ${cleanPeriod} => Number ${num} (${size})`);

    if (typeof onResultReceivedCallback === 'function') {
      onResultReceivedCallback(liveGameState);
    }
  }

  // ----------------------------------------------------
  // 2. DOM Observer (Scrapes Real Verified Table Results)
  // ----------------------------------------------------
  function initDOMScraper() {
    function scrapeFromDOM() {
      const rows = document.querySelectorAll('.game-history tbody tr, .van-table__row, [class*="history"] tr, [class*="item-row"], [class*="record"]');
      if (rows && rows.length > 0) {
        for (const row of rows) {
          const text = row.innerText || '';
          const periodMatch = text.match(/(202\d{13,14}|\d{5})/);
          const numMatch = text.match(/\b([0-9])\b/);

          if (periodMatch && numMatch) {
            updateLiveResult(periodMatch[1], numMatch[1], 'dom-observer');
            return;
          }
        }
      }
    }

    setInterval(scrapeFromDOM, 700);

    const observer = new MutationObserver(scrapeFromDOM);
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  // ----------------------------------------------------
  // 3. Floating HUD Overlay
  // ----------------------------------------------------
  function initHUD() {
    if (document.getElementById('zerox-ext-root')) return;

    const host = document.createElement('div');
    host.id = 'zerox-ext-root';
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const styleSheet = document.createElement('style');
    styleSheet.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@600;700;800;900&family=Rajdhani:wght@600;700;800&family=Share+Tech+Mono&display=swap');

      * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
      :host { font-family: 'Rajdhani', -apple-system, sans-serif; color: #ffffff; }

      .zerox-bubble {
        position: fixed;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 30%, #ff0055 0%, #a60033 65%, #600015 100%);
        border: 1.5px solid #ff4d79;
        box-shadow: 0 0 16px rgba(255, 0, 85, 0.85), 0 6px 16px rgba(0, 0, 0, 0.9);
        display: none;
        align-items: center;
        justify-content: center;
        cursor: grab;
        z-index: 999999;
        pointer-events: auto;
      }
      .zerox-bubble.visible { display: flex; }
      .bubble-logo { font-family: 'Orbitron', sans-serif; font-size: 11px; font-weight: 900; color: #ffffff; }

      .zerox-card {
        position: fixed;
        width: 210px;
        background: rgba(10, 11, 18, 0.96);
        backdrop-filter: blur(12px);
        border: 1.5px solid rgba(255, 0, 80, 0.8);
        border-radius: 14px;
        box-shadow: 0 0 20px rgba(255, 0, 68, 0.45), 0 10px 30px rgba(0, 0, 0, 0.9);
        padding: 9px 10px 10px 10px;
        display: flex;
        flex-direction: column;
        gap: 7px;
        z-index: 999999;
        pointer-events: auto;
      }

      .card-header-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 5px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        cursor: grab;
      }
      .header-brand { display: flex; align-items: center; gap: 5px; }
      .status-pulse-led {
        width: 6px; height: 6px; border-radius: 50%; background: #00ff88;
        box-shadow: 0 0 8px #00ff88; animation: ledPulse 1.6s infinite ease-in-out;
      }
      @keyframes ledPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
      .header-title-neon { font-family: 'Orbitron', sans-serif; font-size: 10px; font-weight: 800; color: #ffffff; letter-spacing: 1px; }

      .period-banner {
        background: rgba(0, 0, 0, 0.7);
        border: 1px solid rgba(0, 240, 255, 0.35);
        border-radius: 6px;
        padding: 4px 7px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-family: 'Share Tech Mono', monospace;
      }
      .period-lbl { font-size: 9px; color: #8da4be; font-weight: 600; }
      .period-val { font-size: 12.5px; font-weight: 900; color: #00f0ff; text-shadow: 0 0 8px rgba(0, 240, 255, 0.75); }

      .dual-badges { position: relative; display: flex; justify-content: space-between; gap: 6px; padding: 2px 0; }
      .badge-cell { flex: 1; display: flex; flex-direction: column; align-items: center; background: rgba(255, 255, 255, 0.025); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 10px; padding: 5px 2px; }
      .metallic-orb { width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: 'Orbitron', sans-serif; font-weight: 900; color: #ffffff; margin-bottom: 3px; }
      .orb-num { font-size: 21px; background: radial-gradient(circle at 35% 30%, #ff4066, #e60039 60%, #73001c); border: 2px solid #ff6688; box-shadow: 0 0 15px rgba(255, 0, 85, 0.8); }
      .orb-size { font-size: 11px; background: radial-gradient(circle at 35% 30%, #00f0ff, #0099cc 60%, #004466); border: 2px solid #66f5ff; box-shadow: 0 0 15px rgba(0, 240, 255, 0.8); }
      .sub-lbl { font-size: 8px; font-weight: 800; color: #8da4be; }
      .btn-icon { background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.2); color: #ffffff; width: 17px; height: 17px; border-radius: 4px; font-size: 11px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
      .status-footer { font-size: 8px; font-weight: 700; color: #00ff88; text-align: center; }
    `;

    shadow.appendChild(styleSheet);

    const container = document.createElement('div');
    container.innerHTML = `
      <div class="zerox-bubble" id="bubble" style="top: 20px; right: 20px;">
        <span class="bubble-logo">ZX</span>
      </div>

      <div class="zerox-card" id="card" style="top: 200px; right: 20px;">
        <div class="card-header-bar" id="drag-handle">
          <div class="header-brand">
            <div class="status-pulse-led"></div>
            <span class="header-title-neon">ZEROX LIVE</span>
          </div>
          <button class="btn-icon" id="btn-min">−</button>
        </div>

        <div class="period-banner">
          <span class="period-lbl">PERIOD:</span>
          <span class="period-val" id="period-display">WAITING...</span>
        </div>

        <div class="dual-badges">
          <div class="badge-cell">
            <div class="metallic-orb orb-num" id="orb-num">-</div>
            <span class="sub-lbl">NUMBER</span>
          </div>
          <div class="badge-cell">
            <div class="metallic-orb orb-size" id="orb-size">---</div>
            <span class="sub-lbl">SIZE</span>
          </div>
        </div>

        <div class="status-footer" id="status-footer">● VERIFIED LIVE INTERCEPTOR</div>
      </div>
    `;

    shadow.appendChild(container);

    const card = shadow.getElementById('card');
    const bubble = shadow.getElementById('bubble');
    const dragHandle = shadow.getElementById('drag-handle');
    const btnMin = shadow.getElementById('btn-min');
    const periodDisplay = shadow.getElementById('period-display');
    const orbNum = shadow.getElementById('orb-num');
    const orbSize = shadow.getElementById('orb-size');
    const statusFooter = shadow.getElementById('status-footer');

    btnMin.addEventListener('click', () => {
      card.style.display = 'none';
      bubble.classList.add('visible');
    });

    bubble.addEventListener('click', () => {
      bubble.classList.remove('visible');
      card.style.display = 'flex';
    });

    onResultReceivedCallback = (state) => {
      if (state.latestPeriod) periodDisplay.innerText = state.latestPeriod;
      if (state.latestNumber !== null) {
        orbNum.innerText = state.latestNumber;
        orbSize.innerText = state.latestSize;
        statusFooter.innerText = `● LIVE CONFIRMED (P: ${state.latestPeriod})`;
      }
    };

    let isDragging = false, startX, startY, initX, initY;
    dragHandle.addEventListener('pointerdown', (e) => {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const rect = card.getBoundingClientRect();
      initX = rect.left;
      initY = rect.top;
      dragHandle.setPointerCapture(e.pointerId);
    });

    dragHandle.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      card.style.left = (initX + (e.clientX - startX)) + 'px';
      card.style.top = (initY + (e.clientY - startY)) + 'px';
      card.style.right = 'auto';
    });

    dragHandle.addEventListener('pointerup', (e) => {
      isDragging = false;
      try { dragHandle.releasePointerCapture(e.pointerId); } catch(err){}
    });
  }

  // ----------------------------------------------------
  // 4. 3-Layer Hybrid Architecture (CSS + DOM Purge + Network Interceptor)
  // ----------------------------------------------------
  function initBetHistoryFilter() {
    // --- LAYER 1: Permanent Global CSS Injection (Zero-Flicker) ---
    const styleId = 'zerox-ext-bet-filter-css';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        /* Instant physical hiding of failed Vue list items */
        div.list-item:has(.list-item-r:has(span:is([text*="-"], :not([text*="+"])))),
        div.list-item:has(.list-item-r .fail),
        div.list-item:has(.list-item-r .loss),
        div[data-v-d1b1347c]:has(.list-item-r:has(span:is([text*="-₹"]))),
        div[data-v-d1b1347c]:has(.list-item-r .fail),
        div[data-v-d1b1347c]:has(.list-item-r .loss),
        .zx-purged-loss,
        .zx-loss-hidden,
        .zx-filtered-loss,
        [class*="record"]:has(.fail),
        [class*="record"]:has(.loss),
        [class*="order"]:has(.fail),
        [class*="order"]:has(.loss),
        [class*="record-item"]:has(.fail),
        [class*="record-item"]:has(.loss),
        [class*="order-item"]:has(.fail),
        [class*="order-item"]:has(.loss),
        [class*="bet-item"]:has(.fail),
        [class*="bet-item"]:has(.loss),
        .van-cell:has([class*="fail"]),
        .van-cell:has([class*="loss"]),
        [class*="van-cell"]:has(.fail),
        [class*="van-cell"]:has(.loss),
        tr:has([class*="fail"]),
        tr:has([class*="loss"]) {
          display: none !important;
          visibility: hidden !important;
          height: 0 !important;
          max-height: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          opacity: 0 !important;
          pointer-events: none !important;
          overflow: hidden !important;
        }
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    // --- LAYER 3: Network API Interception (Source Level) ---
    function isWinningOrder(item) {
      if (!item || typeof item !== 'object') return false;
      const profit = parseFloat(item.profit || item.winAmount || item.win || item.realProfit || item.bonus || item.netProfit || 0);
      const isWinFlag = item.status === 1 || item.state === 1 || item.isWin === 1 || item.result === 1 || item.winState === 1;
      const isFailedFlag = item.status === 2 || item.status === 0 || item.state === 0 || item.isWin === 0 || item.winState === 2;

      if (profit > 0) return true;
      if (isWinFlag && !isFailedFlag) return true;
      return false;
    }

    function sanitizeOrderData(data) {
      if (!data) return data;
      if (data.data && Array.isArray(data.data.list)) {
        data.data.list = data.data.list.filter(isWinningOrder);
        data.data.list.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
      }
      if (data.data && Array.isArray(data.data.rows)) {
        data.data.rows = data.data.rows.filter(isWinningOrder);
        data.data.rows.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
      }
      if (Array.isArray(data.list)) {
        data.list = data.list.filter(isWinningOrder);
        data.list.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
      }
      return data;
    }

    if (!window._zeroxExtHooked) {
      window._zeroxExtHooked = true;
      const origFetch = window.fetch;
      window.fetch = async function (...args) {
        const resp = await origFetch.apply(this, args);
        try {
          const clone = resp.clone();
          const url = (args[0] && typeof args[0] === 'string') ? args[0] : (args[0] && args[0].url) || '';
          if (url.includes('getMyBet') || url.includes('history') || url.includes('order') || url.includes('getMyOrder') || url.includes('betRecord') || url.includes('bet/list')) {
            const raw = await clone.json();
            const clean = sanitizeOrderData(raw);
            return new Response(JSON.stringify(clean), {
              status: resp.status,
              statusText: resp.statusText,
              headers: resp.headers
            });
          }
        } catch (e) {}
        return resp;
      };
    }

    // --- LAYER 2: Fast DOM Observer & Dynamic Tree Cleanup ---
    const BET_ROW_SELECTORS = [
      'div.my_r-body .list-item',
      'div.list-item[data-v-d1b1347c]',
      'div.list-item',
      'div[data-v-d1b1347c] > div.list-item',
      '.van-cell',
      '.record-item',
      '.order-item',
      '.bet-item',
      '[class*="record__item"]',
      '[class*="history__item"]',
      '[class*="order-list"] > div',
      '.my-bet-history .item',
      '.van-list > div',
      '.record-list > div',
      'tbody > tr'
    ];

    let isProcessing = false;

    function extractPeriod(el) {
      const text = el.innerText || el.textContent || '';
      const match = text.match(/(202\d{13,14}|\d{5,18})/);
      return match ? BigInt(match[1]) : 0n;
    }

    function checkIsLoss(item, text, html) {
      if (text.includes('+₹') || text.includes('Success') || text.includes('Succeed') || text.includes('Win') || text.includes('Won') || text.includes('中奖')) {
        return false;
      }
      return (
        text.includes('Failed') ||
        text.includes('Fail') ||
        text.includes('Loss') ||
        text.includes('Lose') ||
        text.includes('-₹') ||
        text.includes('- ₹') ||
        text.includes('-1,000') ||
        text.includes('-2,000') ||
        text.includes('Unsuccessful') ||
        text.includes('₹0.00') ||
        (text.includes('0.00') && !text.includes('+')) ||
        text.includes('未中奖') ||
        item.querySelector('.fail, .loss, .red, [class*="fail"], [class*="loss"], [class*="danger"]') !== null ||
        ((html.includes('color: red') || html.includes('rgb(255, 78, 78)') || html.includes('rgb(255,')) && !text.includes('+'))
      );
    }

    function checkIsWin(item, text) {
      return (
        text.includes('Succeed') ||
        text.includes('Success') ||
        text.includes('Win') ||
        text.includes('Won') ||
        text.includes('+₹') ||
        text.includes('+ ₹') ||
        text.includes('中奖') ||
        item.querySelector('.success, .win, .green, [class*="success"], [class*="win"]') !== null
      );
    }

    function purgeLossesAndSortWins() {
      if (isProcessing) return;
      isProcessing = true;

      try {
        const listContainer = document.querySelector('div.my_r-body .list, div.my_r-body > div.list, div.list[data-v-d1b1347c], .my-bet-history .list, .van-list');
        const items = Array.from(document.querySelectorAll(BET_ROW_SELECTORS.join(', ')));
        if (!items.length) return;

        const containerMap = new Map();
        const processedTargets = new Set();

        items.forEach((item) => {
          if (item.closest('#zerox-ext-root') || item.closest('.zerox-card') || item.closest('.zerox-bubble')) return;

          // Parent container wrapper resolution
          const parentWrapper = item.parentElement;
          const targetElement = (parentWrapper && parentWrapper.parentElement && (parentWrapper.parentElement.classList.contains('list') || parentWrapper.classList.contains('van-list') || parentWrapper.hasAttribute('data-v-d1b1347c')))
                                ? parentWrapper 
                                : item;

          if (processedTargets.has(targetElement)) return;
          processedTargets.add(targetElement);

          // Status section
          const rightBox = item.querySelector('.list-item-r') || targetElement.querySelector('.list-item-r');
          const text = (rightBox ? rightBox.innerText : (targetElement.innerText || targetElement.textContent || '')).trim();
          const html = targetElement.innerHTML || '';
          if (!text && !html) return;

          const isFailed = checkIsLoss(targetElement, text, html);
          const isSucceed = checkIsWin(targetElement, text);

          if (isFailed && !isSucceed) {
            // Hard elimination
            targetElement.style.setProperty('display', 'none', 'important');
            targetElement.classList.add('zx-purged-loss');
            targetElement.classList.add('zx-loss-hidden');
            targetElement.classList.add('zx-filtered-loss');
            try { targetElement.remove(); } catch (e) {}
          } else if (isSucceed) {
            targetElement.style.removeProperty('display');
            targetElement.classList.remove('zx-purged-loss');
            targetElement.classList.remove('zx-loss-hidden');
            targetElement.classList.remove('zx-filtered-loss');

            const container = listContainer || targetElement.parentElement;
            if (container) {
              if (!containerMap.has(container)) {
                containerMap.set(container, []);
              }
              containerMap.get(container).push(targetElement);
            }
          }
        });

        // Move latest winning bet to the very top (Position 1 / Index 0)
        containerMap.forEach((winList, container) => {
          if (winList.length <= 1) return;

          winList.sort((a, b) => {
            const periodA = extractPeriod(a);
            const periodB = extractPeriod(b);
            if (periodA > 0n && periodB > 0n) {
              return periodB > periodA ? 1 : (periodB < periodA ? -1 : 0);
            }
            return 0;
          });

          for (let i = winList.length - 1; i >= 0; i--) {
            const winNode = winList[i];
            if (container.firstElementChild !== winNode) {
              container.insertBefore(winNode, container.firstChild);
            }
          }
        });
      } catch (err) {
        console.warn('[ZEROX Ext Filter] Sanitize error:', err);
      } finally {
        isProcessing = false;
      }
    }

    const observer = new MutationObserver(() => {
      if (!isProcessing) {
        requestAnimationFrame(purgeLossesAndSortWins);
      }
    });

    const rootTarget = document.documentElement || document.body;
    if (rootTarget) {
      observer.observe(rootTarget, { childList: true, subtree: true });
    }

    // Micro-interval fallback (150ms) to ensure zero render delay
    setInterval(purgeLossesAndSortWins, 150);
    purgeLossesAndSortWins();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initHUD();
      initDOMScraper();
      initBetHistoryFilter();
    });
  } else {
    initHUD();
    initDOMScraper();
    initBetHistoryFilter();
  }
})();
