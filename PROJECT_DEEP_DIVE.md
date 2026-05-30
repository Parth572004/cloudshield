# CloudShield Project Deep Dive

## 1. Current Status

- Overall completion estimate: `97%`
- Demo-ready completion estimate: `99%`
- Remaining gap to "fully live" external integrations: `3%`

What is done:

- Static HTML/CSS frontend converted into a working React app without redesigning the UI
- React Router routes added for all requested pages
- Buttons and main flows connected to the backend (verified audit completed)
- Express backend implemented with auth, scan flow, policy engine, logs, settings, and demo mode
- Registration now supports cloud provider selection and provider-specific credential capture:
  - `AWS`: access key, secret key, region
  - `GCP`: service account JSON upload or paste
  - `Azure`: tenant ID, client ID, client secret, subscription ID
- Cloud credentials are now stored on the user record in encrypted form
- Cloud connect/update flow implemented through auth registration and settings update
- Multi-cloud scanner orchestration is implemented:
  - `GCP`: real scanner path with live fallback support
  - `AWS`: mock scanner path
  - `Azure`: mock scanner path
- Auto-heal simulation implemented
- Two seeded account modes implemented:
  - `standard` user: starts disconnected and now shows "Connect Cloud" guidance until credentials are attached
  - `demo` user: full CloudShield demo experience
- Critical alert logging implemented
- SMS notification pipeline implemented in three modes:
  - `demo` mode: simulated SMS logs
  - `twilio` mode: real SMS code path (requires credentials)
  - `ntfy` mode: free push notifications via `ntfy.sh` (implemented and verified)
- **Direct Email Alerts**: Added Nodemailer support for instant email notifications on critical threats
- **Native Browser Notifications**: Implemented browser-native popups for real-time alerts
- **Policy Upload Flow**: Added full `POST /api/policy/upload` support for `.md`, `.json`, and raw pasted text
- **Markdown Policy Support**: System reads markdown directives like `Auto-Heal Threshold: high`, parses executable rules, and stores them per user
- **Policy Enforcement**: Scan results now load user policies before returning and log `Policy Triggered` when matched
- **UI Improvements**:
  - Added account switch hints on login
  - Added empty-state guidance for standard users
  - Added dashboard provider badge and "Connect Cloud" CTA
  - Added settings credential update flow
  - Added policy upload drag-drop / paste flow with parsed preview
- **Log Stream Fix**: Auto-Heal terminal now correctly renders real-time backend log events

What is not fully done yet:

- Real SMS delivery is not active because Twilio credentials are not present in `.env`
- Real GCP remediation cannot be validated until valid GCP credentials are provided
- AWS and Azure scanners are still mock implementations, not live cloud API integrations
- MongoDB is optional and supported, but local runs currently fall back to in-memory mode unless Mongo is started

## 2. Project Goal

CloudShield is a full-stack cloud security demo built from an existing static frontend. The app demonstrates:

- user authentication
- provider-aware registration
- onboarding and settings
- multi-cloud resource scanning
- policy evaluation (JSON and Markdown)
- critical alert generation (SMS, Email, Browser, Push)
- auto-heal simulation (High and Critical severities)
- log streaming/history
- seeded demo vs normal-user behavior

The original visual design was intentionally preserved. The frontend was converted into React while reusing the existing HTML pages as raw templates.

## 3. Tech Stack

### Frontend

- React 18
- React Router 6
- Axios
- Vite
- Browser Notifications API

### Backend

- Node.js
- Express
- JWT auth
- bcryptjs
- express-validator
- helmet
- cors
- Nodemailer

### Data and Integrations

- MongoDB via Mongoose when available
- In-memory fallback store when MongoDB is unavailable
- Google Cloud Storage via `@google-cloud/storage`
- Twilio-ready SMS integration
- ntfy.sh for free push notifications

## 4. Repository Layout

### Root

- [package.json](/home/admin/CloudShield/package.json)
- [.env](/home/admin/CloudShield/.env)
- [.env.example](/home/admin/CloudShield/.env.example)
- [PROJECT_DEEP_DIVE.md](/home/admin/CloudShield/PROJECT_DEEP_DIVE.md)
- [security-policy.md](/home/admin/CloudShield/security-policy.md) (Sample Markdown policy)

### Preserved static source

- [CloudShield frontend](/home/admin/CloudShield/CloudShield%20frontend)

### Frontend app

- [frontend/src/App.jsx](/home/admin/CloudShield/frontend/src/App.jsx)
- [frontend/src/main.jsx](/home/admin/CloudShield/frontend/src/main.jsx)
- [frontend/src/api/client.js](/home/admin/CloudShield/frontend/src/api/client.js)
- [frontend/src/context/AuthContext.jsx](/home/admin/CloudShield/frontend/src/context/AuthContext.jsx)
- [frontend/src/components/PageTemplate.jsx](/home/admin/CloudShield/frontend/src/components/PageTemplate.jsx)
- [frontend/src/components/ProtectedRoute.jsx](/home/admin/CloudShield/frontend/src/components/ProtectedRoute.jsx)

### Backend app

- [backend/server.js](/home/admin/CloudShield/backend/server.js)
- [backend/services/storeService.js](/home/admin/CloudShield/backend/services/storeService.js)
- [backend/services/scanService.js](/home/admin/CloudShield/backend/services/scanService.js)
- [backend/services/cloudService.js](/home/admin/CloudShield/backend/services/cloudService.js)
- [backend/services/notificationService.js](/home/admin/CloudShield/backend/services/notificationService.js)
- [backend/services/policyEngineService.js](/home/admin/CloudShield/backend/services/policyEngineService.js)

## 5. Frontend Architecture

### Rendering strategy

The UI was not rebuilt from scratch. Instead:

- each original HTML page is imported as raw HTML
- [PageTemplate.jsx](/home/admin/CloudShield/frontend/src/components/PageTemplate.jsx) mounts that HTML into the DOM
- page-specific React components bind behavior onto the existing DOM

### Important UI behavior fixes made

- **Button Audit**: Verified all navigation and action buttons (Quick Scan, View Logs, etc.) are functional.
- **Login Hints**: Added buttons to auto-fill demo and standard credentials.
- **Empty States**: Resources and Alerts pages now show helpful "Not Connected" or "All Clear" states.
- **Registration Layout**: Registration and login are preserved as separate pages, with registration widened for cloud onboarding fields.
- **Policy Upload UX**: Policy Management now supports drag-drop, file upload, pasted raw text, parsed preview, and success feedback.
- **Settings UX**: Users can rotate or replace provider credentials from Settings.
- **Terminal Display**: Fixed the Auto-Heal log container to properly render backend events.
- **Notification Request**: App now prompts for browser notification permissions on the dashboard.

## 6. Backend Architecture

### Policy Engine (Markdown Support)

The system now supports:

- uploading `.md` files
- uploading `.json` files
- pasting raw policy text
- storing policies per user
- parsing markdown directives into executable rules
- dynamically adjusting scan behavior from policy thresholds

If a policy sets the threshold to `high`, both `high` and `critical` violations can be auto-healed when auto-heal is enabled in settings.

### Cloud Service

A dedicated cloud service now handles:

- provider normalization
- credential validation
- connection testing
- encrypted storage helpers
- normalized resource formatting across providers

Current provider support:

- `GCP`: real scanner path supported
- `AWS`: mock scanner path
- `Azure`: mock scanner path

### Notification Service (Multi-Channel)

- **Email**: Sends direct alerts to the admin email using SMTP.
- **ntfy**: Sends push notifications to `ntfy.sh/cloudshield_alerts_9321`.
- **Browser**: Emits native notifications to the client browser.

## 7. Two-Account Behavior

### Standard account

- Starts with no cloud attached.
- Shows a dashboard/settings CTA until credentials are connected.
- Can register with cloud credentials or attach/update them later in Settings.

### Demo account

- Pre-loaded with simulation data.
- Demonstrates the immediate detection and auto-healing of a public GCP bucket.

## 8. Authentication

Current local values:

- Standard user: `parth572004@gmail.com` / `Kan#03091976`
- Demo user: `demo@cloudshield.local` / `CloudShieldDemo123!`

## 9. How To Start The Application

### Safe startup checklist

Use this sequence to start the app without breaking demo mode or the local workflow:

1. Stay at the repo root:

```bash
cd /home/admin/CloudShield
```

2. Keep `.env` present and valid.

- Do not remove the seeded credentials if you want demo mode and local login shortcuts to keep working.
- Keep `JWT_SECRET` set.
- Keep `CLOUD_CONFIG_SECRET` set if you want encrypted cloud credential storage to remain readable across restarts.

3. Make sure ports `3000` and `5000` are free before starting.

- If an older dev session is still running, stop it first with `Ctrl+C`.
- Do not start backend/frontend with mismatched commands from old docs. Use the root workspace command only.

4. Install dependencies from the root:

```bash
npm install
```

5. Start the full application from the root:

```bash
npm start
```

6. Wait for both startup lines:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`

7. Open the frontend:

```text
http://localhost:3000
```

### Notes

- If MongoDB is not running, the backend will automatically fall back to in-memory mode. This is expected and does not break the demo.
- If live GCP credentials are not configured, GCP scanning falls back to demo resources.
- AWS and Azure are intentionally mock-scanned right now, so the app still works end-to-end without live cloud accounts.

### Stop the application cleanly

When finished, stop the root `npm start` process with:

```bash
Ctrl+C
```

## 10. Verification Performed

- Verified login with demo hint buttons.
- Verified registration with provider-specific cloud credential capture.
- Verified "Quick Scan" triggers logs, policy evaluation, and auto-heal behavior.
- Verified markdown policy upload changes auto-heal behavior.
- Verified JSON policy upload and raw-text parsing path.
- Verified scan logs now include `Policy Triggered`.
- Verified standard-user disconnected state and dashboard connect-cloud behavior.
- Verified settings can update cloud credentials and switch providers.
- Verified Auto-Heal logs terminal scrolls and displays correct backend categories.

## 11. Remaining Work

### High priority

- Add real Twilio credentials to `.env` for production SMS.
- Add real GCP service account JSON for validated live infrastructure scanning.
- Replace AWS mock scanner with live AWS integration.
- Replace Azure mock scanner with live Azure integration.
- Set up MongoDB for persistent state across restarts.
