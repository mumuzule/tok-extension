(() => {
  // Avoid re-initializing if already injected
  if (window.__tocExtensionInitialized) return;
  window.__tocExtensionInitialized = true;

  let headingElements = [];

  function extractHeadings() {
    const nodes = document.querySelectorAll('h1, h2, h3');
    headingElements = Array.from(nodes);

    return headingElements.map((el, index) => {
      // Ensure element has an id for scrolling; generate one if missing
      if (!el.id) {
        el.id = `__toc_heading_${index}`;
      }
      return {
        tag: el.tagName.toLowerCase(),
        text: el.textContent.trim().replace(/\s+/g, ' '),
        id: el.id
      };
    });
  }

  function scrollToHeading(index) {
    const el = headingElements[index];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Flash highlight
    const prev = el.style.outline;
    el.style.outline = '2px solid #2563eb';
    el.style.outlineOffset = '3px';
    setTimeout(() => {
      el.style.outline = prev;
      el.style.outlineOffset = '';
    }, 1200);
  }

  // Track which heading is in view and notify the side panel
  function setupScrollObserver() {
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the topmost visible heading
        const visible = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length === 0) return;

        const el = visible[0].target;
        const index = headingElements.indexOf(el);
        if (index >= 0) {
          chrome.runtime.sendMessage({ type: 'ACTIVE_HEADING', index }).catch(() => {});
        }
      },
      { rootMargin: '0px 0px -70% 0px', threshold: 0 }
    );

    headingElements.forEach(el => observer.observe(el));
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'GET_HEADINGS') {
      const headings = extractHeadings();
      setupScrollObserver();
      sendResponse({
        pageTitle: document.title,
        headings
      });
      return true;
    }

    if (message.type === 'SCROLL_TO_HEADING') {
      scrollToHeading(message.index);
      sendResponse({ ok: true });
      return true;
    }
  });
})();
