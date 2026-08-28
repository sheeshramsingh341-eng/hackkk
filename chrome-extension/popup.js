document.addEventListener('DOMContentLoaded', () => {
  const btnToggle = document.getElementById('btn-toggle');
  const btnPredict = document.getElementById('btn-predict');

  btnToggle.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'toggle_visibility' }, (res) => {
        if (chrome.runtime.lastError) {
          console.warn('Content script not active on this tab:', chrome.runtime.lastError.message);
        }
      });
    }
  });

  btnPredict.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'trigger_prediction' }, (res) => {
        if (chrome.runtime.lastError) {
          console.warn('Content script not active on this tab:', chrome.runtime.lastError.message);
        }
      });
    }
  });
});
