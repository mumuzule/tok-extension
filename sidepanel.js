const loadingEl = document.getElementById('loading');
const emptyEl = document.getElementById('empty');
const tocEl = document.getElementById('toc');
const pageTitleEl = document.getElementById('page-title');
const refreshBtn = document.getElementById('refresh-btn');

let currentTabId = null;

function showLoading() {
  loadingEl.classList.remove('hidden');
  emptyEl.classList.add('hidden');
  tocEl.classList.add('hidden');
}

function showEmpty() {
  loadingEl.classList.add('hidden');
  emptyEl.classList.remove('hidden');
  tocEl.classList.add('hidden');
}

function showToc() {
  loadingEl.classList.add('hidden');
  emptyEl.classList.add('hidden');
  tocEl.classList.remove('hidden');
}

function buildToc(headings) {
  tocEl.innerHTML = '';

  if (!headings || headings.length === 0) {
    showEmpty();
    return;
  }

  headings.forEach((heading, index) => {
    const btn = document.createElement('button');
    btn.className = `toc-item toc-${heading.tag}`;
    btn.textContent = heading.text;
    btn.dataset.index = index;
    btn.title = heading.text;
    btn.addEventListener('click', () => scrollToHeading(index));
    tocEl.appendChild(btn);
  });

  showToc();
}

async function scrollToHeading(index) {
  if (!currentTabId) return;

  // Highlight active item
  document.querySelectorAll('.toc-item').forEach(el => el.classList.remove('active'));
  const activeEl = document.querySelector(`.toc-item[data-index="${index}"]`);
  if (activeEl) activeEl.classList.add('active');

  try {
    await chrome.tabs.sendMessage(currentTabId, {
      type: 'SCROLL_TO_HEADING',
      index
    });
  } catch (e) {
    console.warn('Scroll failed:', e);
  }
}

async function loadHeadings(tabId) {
  showLoading();
  pageTitleEl.textContent = '';
  currentTabId = tabId;

  try {
    // Inject content script if not yet active (e.g. on extension install)
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    }).catch(() => {}); // ignore if already injected

    const response = await chrome.tabs.sendMessage(tabId, { type: 'GET_HEADINGS' });

    if (response) {
      pageTitleEl.textContent = response.pageTitle || '';
      buildToc(response.headings);
    } else {
      showEmpty();
    }
  } catch (e) {
    console.warn('Could not get headings:', e);
    showEmpty();
  }
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function refresh() {
  refreshBtn.classList.add('spinning');
  const tab = await getActiveTab();
  if (tab?.id) {
    await loadHeadings(tab.id);
  }
  refreshBtn.classList.remove('spinning');
}

refreshBtn.addEventListener('click', refresh);

// Listen for tab navigation to auto-refresh
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' && tabId === currentTabId) {
    loadHeadings(tabId);
  }
});

// Listen for tab switch
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await loadHeadings(activeInfo.tabId);
});

// Listen for scroll position updates from content script to highlight active heading
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'ACTIVE_HEADING') {
    document.querySelectorAll('.toc-item').forEach(el => el.classList.remove('active'));
    const activeEl = document.querySelector(`.toc-item[data-index="${message.index}"]`);
    if (activeEl) {
      activeEl.classList.add('active');
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }
});

// Initial load
(async () => {
  const tab = await getActiveTab();
  if (tab?.id) {
    await loadHeadings(tab.id);
  }
})();
