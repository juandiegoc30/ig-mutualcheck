function isInstagramUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'www.instagram.com';
  } catch (_) {
    return false;
  }
}

const UPDATE_KEY = 'ifcExtensionUpdate';
const UPDATE_CHECK_INTERVAL = 6 * 60 * 60 * 1000;
let updateCheck;

function newerVersion(version) {
  if (typeof version !== 'string' || !/^\d+(\.\d+){0,3}$/.test(version)) return false;
  const current = chrome.runtime.getManifest().version.split('.').map(Number);
  const next = version.split('.').map(Number);
  for (let i = 0; i < 4; i++) {
    if ((next[i] || 0) !== (current[i] || 0)) return (next[i] || 0) > (current[i] || 0);
  }
  return false;
}

async function getExtensionUpdate() {
  // Store installations have an update URL supplied by the browser.
  if (!chrome.runtime.getManifest().update_url) return { manual: true };
  const stored = await chrome.storage.local.get([UPDATE_KEY, 'ifcUpdateCheckedAt']);
  const available = stored[UPDATE_KEY];
  if (newerVersion(available?.version)) return available;
  if (Date.now() - (stored.ifcUpdateCheckedAt || 0) < UPDATE_CHECK_INTERVAL) return {};
  await chrome.storage.local.set({ ifcUpdateCheckedAt: Date.now() });
  const result = await chrome.runtime.requestUpdateCheck();
  if (result.status === 'update_available' && newerVersion(result.version)) {
    const update = { version: result.version };
    await chrome.storage.local.set({ [UPDATE_KEY]: update });
    return update;
  }
  return {};
}

chrome.runtime.onUpdateAvailable.addListener((details) => {
  if (newerVersion(details.version)) {
    chrome.storage.local.set({ [UPDATE_KEY]: { version: details.version } }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !isInstagramUrl(sender.tab?.url)) return;
  if (message?.type === 'IFC_GET_UPDATE') {
    if (!updateCheck) {
      updateCheck = getExtensionUpdate().catch(() => ({})).finally(() => { updateCheck = null; });
    }
    updateCheck.then(sendResponse);
    return true;
  }
  if (message?.type === 'IFC_OPEN_UPDATES') {
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
      .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !isInstagramUrl(tab.url)) {
    return;
  }

  await chrome.tabs.sendMessage(tab.id, {
    type: 'IFC_TOGGLE_PANEL'
  }).catch(async () => {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['src/core.js', 'src/content.js']
    });

    await chrome.tabs.sendMessage(tab.id, {
      type: 'IFC_TOGGLE_PANEL'
    });
  });
});
