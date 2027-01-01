# Data handling

The hosted web edition serves static files from Vercel. The hosting provider receives normal requests for those assets. The application keeps practice data in the browser profile using IndexedDB. On-device AI may download model assets from Hugging Face and GitHub after consent. Inference stays on device. Optional Sync sends the session token directly to GitHub and uploads only approved practice files. The app keeps the token in memory until disconnect or reload. Disconnect waits for any active upload or connection check to finish; reloading does not revoke a token or undo writes already accepted by GitHub. History exports individual records. Browser site-data controls remove the database. Any downloaded files remain on your device.

## Local service and extension

No telemetry, site scraping, hidden submissions or hosted model providers. The extension has no website content scripts or tab reading permissions.

Personal mode stores submitted drafts, problem input, generated notes, code revisions, test results, confirmations and approved sync jobs in .data/practice.sqlite. This local database is not encrypted. Protect the OS account and backups. Theme and explanation preference stay in browser storage. Pairing sessions expire when the backend stops. Preview stores temporary records in memory. Use original, non-sensitive practice data there.

Generate, Explain and custom hints send entered content to local Ollama. Your Ollama configuration controls its logging. Only opt in to a trusted local model. GitHub connection validates the account and queries accessible private repositories. Approved uploads include the reviewed code, short README and metadata. Do not include secrets or copyrighted problem text in comments. The supplied problem statement and example inputs are excluded from the file set.

Use History to export a snapshot and up to its 50 latest runs and 500 latest events, or delete it with associated local records. Copies in subsequent drafts, downloads, backups and remote commits are independent. Disconnect removes the locally protected GitHub token. Revoke the grant on GitHub if desired.
