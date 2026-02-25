# ChatGPT Bulk Delete — Chrome Extension

Select and delete multiple ChatGPT conversations at once, instead of doing it one by one.

---

## Installation (Developer Mode)

1. **Download & Extract** this folder somewhere on your computer.

2. Open Chrome and go to: `chrome://extensions/`

3. Toggle **Developer mode** ON (top-right corner).

4. Click **"Load unpacked"**.

5. Select the `chatgpt-bulk-delete` folder.

6. The extension icon will appear in your Chrome toolbar.

---

## How to Use

1. Open [https://chatgpt.com](https://chatgpt.com) and make sure you're logged in.

2. Click the extension icon in the Chrome toolbar.

3. Click **⟳ Load Chats** — it will fetch all your conversations.

4. **Select** chats by clicking them (or use the checkboxes).
   - Use **Select all** to select everything at once.
   - Use the **search bar** to filter chats by title, then select all filtered results.

5. Click **🗑 Delete X chats** — confirm, and the extension will delete them one by one.

---

## How It Works

The extension uses ChatGPT's own internal API (`/backend-api/conversations`) to:
- **Fetch** all your conversations (handles pagination automatically).
- **Delete** each selected conversation by marking it as `is_visible: false`.

It runs entirely in your browser with your own session cookies — no external servers involved.

---

## Notes

- You must be on the `chatgpt.com` tab when loading/deleting.
- Deletion adds a small delay between requests (~350ms) to avoid rate-limiting.
- If ChatGPT changes its API, the extension may need an update.

---

## Privacy

This extension does **not** send any data anywhere. All operations happen directly between your browser and ChatGPT's servers using your existing login session.
