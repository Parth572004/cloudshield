# CloudShield Project Deep Dive

## 1. Current Status

- Overall completion estimate: `94%`
- Demo-ready completion estimate: `98%`
- Remaining gap to "fully live" external integrations: `6%`

What is done:

- Static HTML/CSS frontend converted into a working React app without redesigning the UI
- React Router routes added for all requested pages
- Buttons and main flows connected to the backend (verified audit completed)
- Express backend implemented with auth, scan flow, policy engine, logs, settings, and demo mode
- GCP scanner implemented with live GCP support plus mock fallback
- Auto-heal simulation implemented
- Two seeded account modes implemented:
  - `standard` user: now runs full demo scan for a complete experience
  - `demo` user: full CloudShield demo experience
- Critical alert logging implemented
- SMS notification pipeline implemented in three modes:
  - `demo` mode: simulated SMS logs
  - `twilio` mode: real SMS code path (requires credentials)
  - `ntfy` mode: free push notifications via `ntfy.sh` (implemented and verified)
- **Direct Email Alerts**: Added Nodemailer support for instant email notifications on critical threats
- **Native Browser Notifications**: Implemented browser-native popups for real-time alerts
- **Markdown Policy Support**: System now reads and enforces `.md` files to set dynamic auto-heal thresholds
- **UI Improvements**: Added account switch hints on login and empty-state guidance for standard users
- **Log Stream Fix**: Auto-Heal terminal now correctly renders real-time backend log events

What is not fully done yet:

- Real SMS delivery is not active because Twilio credentials are not present in `.env`
- Real GCP remediation cannot be validated until valid GCP credentials are provided
- MongoDB is optional and supported, but local runs currently fall back to in-memory mode unless Mongo is started

## 2. Project Goal

CloudShield is a full-stack cloud security demo built from an existing static frontend. The app demonstrates:

- user authentication
- onboarding and settings
- GCP resource scanning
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
- **Terminal Display**: Fixed the Auto-Heal log container to properly render backend events.
- **Notification Request**: App now prompts for browser notification permissions on the dashboard.

## 6. Backend Architecture

### Policy Engine (Markdown Support)

The system now supports uploading `.md` files. 
- It parses Markdown for directives like `Auto-Heal Threshold: high`.
- It dynamically adjusts scanning logic: if a policy sets the threshold to `high`, both `high` and `critical` violations will be auto-healed.

### Notification Service (Multi-Channel)

- **Email**: Sends direct alerts to the admin email using SMTP.
- **ntfy**: Sends push notifications to `ntfy.sh/cloudshield_alerts_9321`.
- **Browser**: Emits native notifications to the client browser.

## 7. Two-Account Behavior

### Standard account

- Now has the ability to run the full demo scan to experience the CloudShield protection flow.
- Shows empty state prompts until a scan is initiated or cloud is connected.

### Demo account

- Pre-loaded with simulation data.
- Demonstrates the immediate detection and auto-healing of a public GCP bucket.

## 8. Authentication

Current local values:

- Standard user: `parth572004@gmail.com` / `Kan#03091976`
- Demo user: `demo@cloudshield.local` / `CloudShieldDemo123!`

## 9. How To Start The Application

```bash
cd /home/admin/CloudShield
npm install
npm start
```

## 10. Verification Performed

- Verified login with demo hint buttons.
- Verified "Quick Scan" triggers logs, email alerts, and browser popups.
- Verified Markdown policy upload changes auto-heal behavior.
- Verified Auto-Heal logs terminal scrolls and displays correct backend categories.

## 11. Remaining Work

### High priority

- Add real Twilio credentials to `.env` for production SMS.
- Add real GCP service account JSON for live infrastructure scanning.
- Set up MongoDB for persistent state across restarts.
