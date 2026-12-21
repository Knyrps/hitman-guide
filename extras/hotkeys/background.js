// Sends a key press to the open guide tab when a global hotkey fires. The guide's Play page listens on the document
// for ArrowRight (next), ArrowLeft (back), T (tick the marked challenge) and S (skip it), so the extension only has to press those there.
const KEYS = { next: 'ArrowRight', back: 'ArrowLeft', tick: 't', skip: 's' };

chrome.commands.onCommand.addListener(async (command) => {
  const key = KEYS[command];
  if (!key) return;
  const tabs = await chrome.tabs.query({ url: ['https://knyrps.github.io/hitman-guide/*', 'http://localhost/*'] });
  // The guide tab used last: the active one of its window first.
  const tab = tabs.sort((a, b) => (b.active - a.active) || ((b.lastAccessed ?? 0) - (a.lastAccessed ?? 0)))[0];
  if (!tab) return;
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })),
    args: [key],
  });
});
