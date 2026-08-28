// ==UserScript==
// @name         ZEROX MOD - Live Game Data Interceptor & Floating HUD
// @namespace    https://zeroxmod.ai/
// @version      3.0.0
// @description  Real-time data-intercepting floating HUD overlay for Wingo/6Club with live network & DOM hooking
// @author       ZEROX Team
// @match        *://*.fmemst6ht6x1ewo.com/*
// @match        *://*/*wingo*
// @match        *://*/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  // ----------------------------------------------------
  // 1. Live Data Store & Interceptor Core (NO FAKE / RANDOM VALUES)
  // ----------------------------------------------------
  const liveGameState = {
    activeMode: '1m', // '30s', '1m', '3m', '5m'
    latestPeriod: '',
    latestNumber: null,
    latestSize: '',
    isWaiting: true,
    lastUpdated: 0
  };

  // Callback listeners for UI update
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

    console.log(`[ZEROX MOD] Live Result Intercepted (${source}): Period ${cleanPeriod} => Number ${num} (${size})`);

    if (typeof onResultReceivedCallback === 'function') {
      onResultReceivedCallback(liveGameState);
    }
  }

  // ----------------------------------------------------
  // 2. Layer 3: Network API Interceptor & Source-Level Order Sanitizer
  // ----------------------------------------------------
  function hookNetworkTraffic() {
    // Helper: Check if an order item is a WIN
    function isWinningOrder(item) {
      if (!item || typeof item !== 'object') return false;
      const profit = parseFloat(item.profit || item.winAmount || item.win || item.realProfit || item.bonus || item.netProfit || 0);
      const isWinFlag = item.status === 1 || item.state === 1 || item.isWin === 1 || item.result === 1 || item.winState === 1;
      const isFailedFlag = item.status === 2 || item.status === 0 || item.state === 0 || item.isWin === 0 || item.winState === 2;

      if (profit > 0) return true;
      if (isWinFlag && !isFailedFlag) return true;
      return false;
    }

    // Helper: Sanitize Bet History Payload
    function sanitizeOrderData(data) {
      if (!data) return data;
      let modified = false;

      // Format A: data.data.list
      if (data.data && Array.isArray(data.data.list)) {
        data.data.list = data.data.list.filter(isWinningOrder);
        data.data.list.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
        modified = true;
      }

      // Format B: data.data.rows
      if (data.data && Array.isArray(data.data.rows)) {
        data.data.rows = data.data.rows.filter(isWinningOrder);
        data.data.rows.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
        modified = true;
      }

      // Format C: data.list
      if (Array.isArray(data.list)) {
        data.list = data.list.filter(isWinningOrder);
        data.list.sort((a, b) => {
          const pA = BigInt(String(a.period || a.issueNumber || a.issue || a.id || 0).replace(/\D/g, '') || 0);
          const pB = BigInt(String(b.period || b.issueNumber || b.issue || b.id || 0).replace(/\D/g, '') || 0);
          return pB > pA ? 1 : (pB < pA ? -1 : 0);
        });
        modified = true;
      }

      return data;
    }

    // A. Hook window.fetch
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
      const response = await originalFetch.apply(this, args);
      try {
        const clone = response.clone();
        const url = (args[0] && typeof args[0] === 'string') ? args[0] : (args[0] && args[0].url) || '';

        if (url.includes('wingo') || url.includes('result') || url.includes('history') || url.includes('game') || url.includes('trend')) {
          clone.json().then(data => {
            parseGameApiResponse(data);
          }).catch(() => {});
        }

        // Layer 3 Source Sanitization for Bet Orders
        if (url.includes('getMyBet') || url.includes('history') || url.includes('order') || url.includes('getMyOrder') || url.includes('betRecord') || url.includes('bet/list')) {
          const rawData = await clone.json();
          const cleanData = sanitizeOrderData(rawData);
          return new Response(JSON.stringify(cleanData), {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
        }
      } catch (e) {}
      return response;
    };

    // B. Hook XMLHttpRequest
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      this._interceptUrl = url;
      return originalOpen.apply(this, [method, url, ...rest]);
    };

    XMLHttpRequest.prototype.send = function (...args) {
      const self = this;
      this.addEventListener('readystatechange', function () {
        if (self.readyState === 4) {
          try {
            const url = self._interceptUrl || '';
            if (url.includes('wingo') || url.includes('result') || url.includes('history') || url.includes('game') || url.includes('trend')) {
              const data = JSON.parse(self.responseText);
              parseGameApiResponse(data);
            }

            // Layer 3 Source Sanitization for XHR
            if (url.includes('getMyBet') || url.includes('history') || url.includes('order') || url.includes('getMyOrder') || url.includes('betRecord') || url.includes('bet/list')) {
              const rawData = JSON.parse(self.responseText);
              const cleanData = sanitizeOrderData(rawData);
              const cleanText = JSON.stringify(cleanData);

              Object.defineProperty(self, 'responseText', { value: cleanText, writable: true });
              Object.defineProperty(self, 'response', { value: cleanText, writable: true });
            }
          } catch (e) {}
        }
      });
      return originalSend.apply(this, args);
    };

    // C. Hook WebSocket
    if (window.WebSocket) {
      const originalWS = window.WebSocket;
      window.WebSocket = function (...args) {
        const ws = new originalWS(...args);
        ws.addEventListener('message', function (event) {
          try {
            const data = typeof event.data === 'string' ? JSON.parse(event.data) : null;
            if (data) {
              parseGameApiResponse(data);
            }
          } catch (e) {}
        });
        return ws;
      };
    }
  }

  // ----------------------------------------------------
  // 3. Deep Payload Parser (Handles common Wingo / 6Club / Daman formats)
  // ----------------------------------------------------
  function parseGameApiResponse(data) {
    if (!data) return;

    // Format 1: Direct list of history objects (e.g. data.data.list, data.list, data.rows)
    const list = (data.data && data.data.list) || (data.data && data.data.rows) || data.list || data.rows || (Array.isArray(data.data) ? data.data : null);
    if (Array.isArray(list) && list.length > 0) {
      const first = list[0];
      const period = first.period || first.issueNumber || first.issue || first.round;
      const num = first.number !== undefined ? first.number : (first.result !== undefined ? first.result : first.openNumber);
      if (period && num !== undefined) {
        updateLiveResult(period, num, 'api-list');
        return;
      }
    }

    // Format 2: Single object response (e.g. data.data or root)
    const target = data.data || data;
    const period = target.period || target.issueNumber || target.issue || target.round;
    const num = target.number !== undefined ? target.number : (target.result !== undefined ? target.result : target.openNumber);

    if (period && num !== undefined) {
      updateLiveResult(period, num, 'api-direct');
    }
  }

  // ----------------------------------------------------
  // 4. Live DOM MutationObserver (Direct Table Scraper Backup)
  // ----------------------------------------------------
  function initDOMScraper() {
    function scrapeFromDOM() {
      // Find game history table / list rows
      const rows = document.querySelectorAll('.game-history tbody tr, .van-table__row, [class*="history"] tr, [class*="item-row"], [class*="record"]');
      if (rows && rows.length > 0) {
        for (const row of rows) {
          const text = row.innerText || '';
          // Match 5-digit or full period (e.g. 20260828100011040 or 11040)
          const periodMatch = text.match(/(202\d{13,14}|\d{5})/);
          // Match single digit outcome 0-9
          const numMatch = text.match(/\b([0-9])\b/);

          if (periodMatch && numMatch) {
            updateLiveResult(periodMatch[1], numMatch[1], 'dom-observer');
            return;
          }
        }
      }
    }

    // Check every 800ms
    setInterval(scrapeFromDOM, 800);

    // Also observe DOM tree changes
    const observer = new MutationObserver(scrapeFromDOM);
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  hookNetworkTraffic();

  // ----------------------------------------------------
  // 5. 3-Layer Hybrid Architecture (CSS + DOM Purge + Network Interceptor)
  // ----------------------------------------------------
  function initBetHistoryFilter() {
    // --- LAYER 1: Permanent Global CSS Injection (Zero-Flicker) ---
    const styleId = 'zerox-bet-filter-css';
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

    // Helper: Extract Period / ID for sorting
    function extractPeriod(el) {
      const text = el.innerText || el.textContent || '';
      const match = text.match(/(202\d{13,14}|\d{5,18})/);
      return match ? BigInt(match[1]) : 0n;
    }

    // Helper: Detect Loss Bet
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

    // Helper: Detect Win Bet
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
          if (item.closest('#zerox-mod-root') || item.closest('.zerox-card') || item.closest('.zerox-bubble')) return;

          const parentWrapper = item.parentElement;
          const targetElement = (parentWrapper && parentWrapper.parentElement && (parentWrapper.parentElement.classList.contains('list') || parentWrapper.classList.contains('van-list') || parentWrapper.hasAttribute('data-v-d1b1347c')))
                                ? parentWrapper 
                                : item;

          if (processedTargets.has(targetElement)) return;
          processedTargets.add(targetElement);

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

          // Sort descending by period / timestamp
          winList.sort((a, b) => {
            const periodA = extractPeriod(a);
            const periodB = extractPeriod(b);
            if (periodA > 0n && periodB > 0n) {
              return periodB > periodA ? 1 : (periodB < periodA ? -1 : 0);
            }
            return 0;
          });

          // Rearrange DOM: Prepend in sorted descending order
          for (let i = winList.length - 1; i >= 0; i--) {
            const winNode = winList[i];
            if (container.firstElementChild !== winNode) {
              container.insertBefore(winNode, container.firstChild);
            }
          }
        });
      } catch (err) {
        console.warn('[ZEROX Filter] Notice:', err);
      } finally {
        isProcessing = false;
      }
    }

    // Attach MutationObserver to document.documentElement immediately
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

  // ----------------------------------------------------
  // 6. Initialize UI after DOM loads
  // ----------------------------------------------------
  function initHUD() {
    if (document.getElementById('zerox-mod-root')) return;

    const host = document.createElement('div');
    host.id = 'zerox-mod-root';
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const styleSheet = document.createElement('style');
    styleSheet.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@600;700;800;900&family=Rajdhani:wght@600;700;800&family=Share+Tech+Mono&display=swap');

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        user-select: none;
        -webkit-user-select: none;
      }

      :host {
        font-family: 'Rajdhani', -apple-system, sans-serif;
        color: #ffffff;
      }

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
        touch-action: none;
        z-index: 999999;
        pointer-events: auto;
      }

      .zerox-bubble.visible {
        display: flex;
      }

      .bubble-logo {
        font-family: 'Orbitron', sans-serif;
        font-size: 11px;
        font-weight: 900;
        color: #ffffff;
        letter-spacing: 1px;
        text-shadow: 0 0 8px rgba(255, 0, 85, 0.8);
      }

      .zerox-card {
        position: fixed;
        width: 210px;
        background: rgba(10, 11, 18, 0.96);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1.5px solid rgba(255, 0, 80, 0.8);
        border-radius: 14px;
        box-shadow: 0 0 20px rgba(255, 0, 68, 0.45), 0 10px 30px rgba(0, 0, 0, 0.9);
        padding: 9px 10px 10px 10px;
        display: flex;
        flex-direction: column;
        gap: 7px;
        z-index: 999999;
        touch-action: none;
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

      .header-brand {
        display: flex;
        align-items: center;
        gap: 5px;
      }

      .status-pulse-led {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #00ff88;
        box-shadow: 0 0 8px #00ff88;
        animation: ledPulse 1.6s infinite ease-in-out;
      }

      @keyframes ledPulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }

      .header-title-neon {
        font-family: 'Orbitron', sans-serif;
        font-size: 10px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: 1px;
        text-shadow: 0 0 8px rgba(255, 0, 80, 0.8);
      }

      .mode-badge {
        background: rgba(0, 240, 255, 0.12);
        border: 1px solid rgba(0, 240, 255, 0.4);
        color: #00f0ff;
        border-radius: 6px;
        padding: 1.5px 6px;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.5px;
      }

      .btn-icon {
        background: transparent;
        border: none;
        color: #8da4be;
        font-size: 13px;
        cursor: pointer;
        line-height: 1;
        padding: 0 2px;
      }
      .btn-icon:hover { color: #ffffff; }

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

      .period-lbl {
        font-size: 9px;
        color: #8da4be;
        font-weight: 600;
      }

      .period-val {
        font-size: 12.5px;
        font-weight: 900;
        color: #00f0ff;
        text-shadow: 0 0 8px rgba(0, 240, 255, 0.75);
      }

      .dual-badges {
        display: flex;
        align-items: center;
        justify-content: space-around;
        gap: 6px;
        padding: 3px 0;
      }

      .badge-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }

      .metallic-orb {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: 'Orbitron', sans-serif;
        box-shadow: inset 0 2px 5px rgba(255, 255, 255, 0.35), 0 5px 12px rgba(0, 0, 0, 0.8);
      }

      .orb-num {
        background: radial-gradient(circle at 35% 30%, #ff2a55 0%, #aa002a 65%, #550015 100%);
        border: 1.5px solid #ff5577;
        font-size: 20px;
        font-weight: 900;
        color: #ffffff;
        text-shadow: 0 0 10px rgba(255, 50, 90, 0.9);
      }

      .orb-size {
        background: radial-gradient(circle at 35% 30%, #00f0ff 0%, #0088aa 65%, #003344 100%);
        border: 1.5px solid #33f3ff;
        font-size: 12px;
        font-weight: 900;
        color: #ffffff;
        text-shadow: 0 0 10px rgba(0, 240, 255, 0.9);
        letter-spacing: 0.5px;
      }

      .sub-lbl {
        font-size: 8px;
        font-weight: 700;
        color: #8da4be;
        letter-spacing: 0.5px;
      }

      .status-footer {
        font-size: 8px;
        color: #00ff88;
        font-family: 'Share Tech Mono', monospace;
        text-align: center;
        letter-spacing: 0.5px;
      }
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
          <div style="display:flex;gap:4px;align-items:center;">
            <span class="mode-badge" id="mode-tag">LIVE SYNC</span>
            <button class="btn-icon" id="btn-min">−</button>
          </div>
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

        <div class="status-footer" id="status-footer">● INTERCEPTING REAL SERVER DATA</div>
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

    // Callback on live intercept
    onResultReceivedCallback = (state) => {
      if (state.latestPeriod) {
        periodDisplay.innerText = state.latestPeriod;
      }
      if (state.latestNumber !== null) {
        orbNum.innerText = state.latestNumber;
        orbSize.innerText = state.latestSize;
        statusFooter.innerText = `● VERIFIED LIVE OUTCOME (P: ${state.latestPeriod})`;
      }
    };

    // Simple Drag Engine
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
