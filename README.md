# X Media Downloader

A minimal Chrome Manifest V3 extension that inserts a single media download button into the top-right action area of posts on x.com / twitter.com.

Architecture:
- The content script watches the page, finds posts, and mounts the download button.
- An injected page hook intercepts the page's own GraphQL/XHR responses and extracts tweet media metadata.
- The background service worker starts standard Chrome downloads and streams media data to the content script when saving a batch to a chosen folder.

Privacy and data handling:
- This extension does not collect, store, or transmit user data to the developer. All processing happens locally in the browser.
- The extension intercepts X.com or Twitter GraphQL responses only to obtain media URLs for the current post. It does not read, store, or transmit any other data from those responses.
- Filename template preferences, download behavior, and the optional download subdirectory are stored locally in Chrome storage.

Implementation disclosure:
- The extension intercepts X.com or Twitter GraphQL responses only to obtain media URLs for the current post. It does not read, store, or transmit any other data from those responses.
- Files are saved locally through Chrome Downloads or written directly to the folder selected for a batch.

Project structure:
- manifest.json
- background/service-worker.js
- content/shared.js
- content/dom-utils.js
- content/folder-download.js
- content/media-extractor.js
- content/inject.js
- content/content.js
- content/styles.css
- options/options.html
- options/options.css
- options/options.js
- tests/*.test.js

Installation:
1. Open Chrome -> Extensions -> Manage Extensions.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the project folder that contains this extension's manifest.json file (for example, the cloned x-media-downloader repository directory).

Usage:
1. Open any post on x.com or twitter.com, either from the timeline or a post detail page.
2. After the page finishes loading, a single download button appears in the top-right action area of posts that contain media.
3. Click the button once to download all available media from the current post (images and/or videos).
4. Option/Alt-click the button to choose a video quality for that download. The menu lists available MP4 variants from highest to lowest, with an estimated size when the page exposes duration and bitrate metadata.
5. Filenames prefer a short title derived from post text and do not include {author} or {tweetId} by default. When no usable post text is available, filenames fall back to kind + index.
6. Open Extension options from the extension details page to customize download behavior, the optional Downloads subfolder, primary filename template, fallback filename template, and the available template fields.
7. Choose **Choose a save location for each post** to select one folder for all images and videos in a post. The files are saved separately using your filename templates. Keep the post tab open until saving finishes. A post with a single file opens Chrome's Save As dialog.
8. If Use saved Downloads subfolder is selected but Chrome still shows a save dialog, disable the browser setting Ask where to save each file before downloading.
9. Enable debug console logging in the options page only while troubleshooting download behavior.

Responsible use:
- The extension is intended for personal use on media the user is already permitted to access. Users are responsible for complying with the X / Twitter Terms of Service and applicable laws.

Tests:
- Run from the project directory: npm test

Current limitations:
- Normal video downloads prefer the highest-resolution MP4. If the page only exposes m3u8, this version does not transcode it.
- X frequently changes its DOM structure, so the mount position may need future adjustments.
- If restricted media metadata is not actually returned by the page, the extension will not fake a download.

Suggested next steps:
- Add dedicated handling for quoted-post and repost media.
- Make action bar detection even more resilient.
