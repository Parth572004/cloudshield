# 🔐 CloudShield

### AI-Powered Cloud Misconfiguration Detection & Auto-Healing System

CloudShield is a full-stack cloud security platform that detects misconfigurations in real-time and automatically remediates them using a **Policy-as-Code engine** and **AI-driven analysis**.

---

## 🚨 Problem

Modern cloud environments are complex and fast-moving.
A single mistake—like a publicly exposed database or open storage bucket—can lead to:

* Massive data leaks
* Financial loss
* Compliance violations

Most tools only **detect and alert**.
They rely on humans to fix issues → which causes delays.

---

## 💡 Solution

CloudShield transforms cloud security from **reactive → proactive**.

It continuously:

1. Scans cloud resources
2. Detects misconfigurations
3. Assigns risk levels
4. Automatically fixes critical issues

---

## ⚙️ System Architecture

Cloud → Scanner → Rule Engine + AI → Risk Engine → Auto-Healing → Dashboard

---

## 🚀 Core Features

### 🔍 Real-Time Cloud Scanning

* Monitors resources like:

  * Databases
  * Storage buckets
  * Network configurations

---

### 🧠 AI Detection Layer

* Detects anomalies beyond static rules
* Flags unusual behavior patterns

---

### 📜 Policy-as-Code Engine

* Define custom security rules using JSON

Example:

```json
{
  "policy_name": "No Public Database",
  "resource": "database",
  "condition": {
    "public_access": true
  },
  "action": "make_private",
  "severity": "critical"
}
```

---

### ⚠️ Risk Scoring Engine

* Categorizes issues:

  * Low
  * Medium
  * Critical

---

### ⚡ Auto-Healing Engine

* Automatically fixes issues like:

  * Public database access
  * Open firewall rules
  * Misconfigured permissions

---

### 🔔 Alerts & Logging

* Real-time alerts
* Full audit logs

---

## 🧱 Tech Stack

### Frontend

* React.js (Vite)
* Context API (Auth)
* Custom UI Components

### Backend

* Node.js + Express
* REST APIs
* MVC + Services Architecture

### Database

* MongoDB

### AI Layer

* Python (planned / extendable)

### Cloud Integration

* GCP / AWS (scanner services)

---

## 📂 Project Structure

```
CloudShield/
│
├── backend/
│   ├── controllers/
│   ├── routes/
│   ├── models/
│   ├── services/
│   ├── middleware/
│   └── config/
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── context/
│   │   └── api/
│
├── .gitignore
├── .env.example
├── PROJECT_DEEP_DIVE.md
├── security-policy.md
```

---

## 🔐 Security Features

* JWT Authentication
* Role-Based Access Control (RBAC)
* Secure API handling
* Environment variable protection

---

## ⚙️ Setup Instructions

### 1. Clone the repo

```bash
git clone https://github.com/Parth572004/cloudshield.git
cd cloudshield
```

---

### 2. Prepare environment

```bash
cp .env.example .env
```

Update `.env` as needed, but keep these set if you want the app to work properly without breaking demo mode:

* `JWT_SECRET`
* `CLOUD_CONFIG_SECRET`
* Seeded user credentials if you want local demo and standard login shortcuts

MongoDB is optional. If `MONGO_URI` is not available or Mongo is not running, the backend safely falls back to in-memory mode.

## 🔑 Environment Variables

Create a `.env` file using `.env.example`

```env
MONGO_URI=
JWT_SECRET=
CLOUD_CONFIG_SECRET=
GCP_PROJECT_ID=
```

---

## ▶️ Safe Startup

Use the root workspace commands only. Do not start backend and frontend from separate outdated commands.

### 1. From the repo root

```bash
cd /home/admin/CloudShield
```

### 2. Install dependencies

```bash
npm install
```

### 3. Make sure ports are free

Before starting, ensure nothing else is already using:

* `3000` for the frontend
* `5000` for the backend

If an older session is running, stop it with `Ctrl+C`.

### 4. Start the full app

```bash
npm start
```

### 5. Wait for both services

Expected startup:

* Frontend: `http://localhost:3000`
* Backend: `http://localhost:5000`

### 6. Stop cleanly

Use:

```bash
Ctrl+C
```

### Notes

* If MongoDB is not running, the app still works in in-memory mode.
* `GCP` supports a real scanner path when valid credentials are provided.
* `AWS` and `Azure` currently use mock scanner flows so the UI and scan pipeline still work end-to-end.
* Standard users with no cloud attached should use the dashboard/settings "Connect Cloud" flow before scanning.

---

## 🎯 Demo Flow

1. System starts in secure state
2. A misconfiguration is introduced (e.g., public database)
3. Scanner detects the issue
4. Risk engine marks it as critical
5. Auto-healing fixes it instantly

---

## 🌍 Real-World Use Case

A fintech startup handling sensitive KYC data accidentally exposes a database.

Without CloudShield:

* Data is exposed within minutes

With CloudShield:

* Issue detected instantly
* Access restricted automatically
* Alert sent to admin

---

## 🚀 Future Scope

* Live AWS scanner integration
* Live Azure scanner integration
* SIEM integration
* Natural language policy creation
* Predictive threat detection

---

## 📄 Documentation

* 📘 `PROJECT_DEEP_DIVE.md` → Detailed technical breakdown
* 🔐 `security-policy.md` → Security practices

---


## ⭐ Why This Project Matters

CloudShield goes beyond detection.
It builds a system that **understands, enforces, and fixes security automatically**.

> "Hackers don’t break in anymore — they find what’s already open."

---
