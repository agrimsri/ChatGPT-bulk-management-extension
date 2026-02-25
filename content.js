// content.js
// This content script runs on chatgpt.com.
// The actual API calls are made via chrome.scripting.executeScript in popup.js,
// which injects functions directly into the page context so they can use
// the page's authenticated cookies automatically.
// This file is kept for future enhancements or DOM-based features.
console.log('[ChatGPT Bulk Delete] Extension active on', window.location.hostname);
