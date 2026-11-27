# VoiceVault Bharat

**Voice-first documentation and structured logging workspace built for Indian private outpatient clinics and warehouse, logistics, and industrial field teams.**

Built for **Scaler x Wispr Flow — Build for Bharat (Round 2 · 3-Day Build Sprint)** as an extension of the Round 1 concept.

---

## The Problem

Frontline teams across India lose hours every shift to manual typing and messy handoffs:

- **Private Outpatient Clinics** (Doctors, Nurses, Front-Desk Coordinators) see dozens of patients per shift and must capture chief complaints, symptoms, prescriptions, lab orders, and follow-up advice into clinic EHRs or WhatsApp summaries.
- **Warehouse, Logistics & Industrial Field Teams** (Shift Supervisors, Quality Inspectors, Dispatch Leads) walk aisles, loading bays, and cold-storage zones logging damaged SKUs, stock discrepancies, safety hazards, equipment checks, and dispatch delays across WMS/ERP tools and ops chats.

Frontline staff naturally code-switch between English medical/logistics terms and Hindi, Hinglish, Kannada, Tamil, Telugu, or Marathi phrases. Typing on mobile or desktop keyboards breaks eye contact with patients or safety focus on the floor, while standard autocorrect mangles local drug brands, SKU formats, and zone names.

---

## How VoiceVault Bharat Works

VoiceVault Bharat separates clinical and logistics operations into **two strictly isolated portals** chosen at sign-in (with Firebase Google Authentication), each powered by a **3-step voice-to-structured-output pipeline**:

1. **Step 1 — Capture, Audio Upload & Hands-Free Commands:** Hold (push-to-talk) or tap to toggle continuous browser voice capture (`Space` / `Alt+V`) across six Indian speech locales (`en-IN`, `hi-IN`, `kn-IN`, `ta-IN`, `te-IN`, `mr-IN`), **upload recorded WhatsApp/field voice notes** (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.webm`) for auto-transcription via `POST /api/transcribe` (`gemini-3.5-transcribe`), paste Wispr Flow dictations, or speak hands-free commands (`"Vault save log"`, `"Vault copy WhatsApp"`, `"Vault Hindi"`, `"Vault read aloud"`, `"Vault clear"`).
2. **Step 2 — Team Dictionary & Snippet Normalization:** Automatically maps spoken Hinglish/regional aliases and reusable protocol triggers (`tez bukhar` → `High-Grade Fever`, `para 650` → `Paracetamol 650mg (Dolo 650)`, `bay char` → `Loading Bay-04`, `maal kam hai` → `Stock Shortage`, `viral protocol` → full clinical care instructions). Highlight any unrecognized phrase and add it inline to immediately normalize it across every role seat in the portal.
3. **Step 3 — Structured Record, Guardrails, Printable PDF & Vernacular Export:** Populates editable mode-specific fields via a punctuation-resilient local parser or server-side Gemini AI (`POST /api/structure`), flags real-time P1/P2 clinical precautions and warehouse safety lockouts with WhatsApp escalation links, translates summaries into **Hindi, Kannada, Tamil, Telugu, or Marathi** (`POST /api/translate-summary` + offline localization) with **Play Audio** readback, generates **one-click Printable Clinic Rx / Warehouse GRN Incident PDF Slips** (with A4 `@media print` and standalone `.html` download), and compiles consolidated multi-seat **End-of-Day OPD / Shift Handover Digests** from saved Firestore logs.

---

## Portal Architecture

| Portal | Role Seats | Structured Output Fields | Share Targets |
| --- | --- | --- | --- |
| **VoiceVault Clinic** | Doctor, Nurse, Front-Desk Coordinator | Chief Complaint, Symptoms & Vitals, Prescriptions, Lab Orders, Follow-Up Advice | Printable Outpatient Rx PDF Slip, Patient WhatsApp Summary, EHR JSON, Clinic Log Archive |
| **VoiceVault Field Ops** | Shift Supervisor, Quality Inspector, Dispatch Lead | Zone / Facility, Damaged SKUs, Stock Discrepancies, Safety Hazards, Equipment Checks, Dispatch Delays | Printable GRN & Incident PDF Slip, Shift Handover Note, WhatsApp Ops Chat, WMS/ERP JSON, Shift Log Archive |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
- **Backend:** Express (`server.ts`) with Vite middleware in development and `/api/transcribe`, `/api/structure`, `/api/translate-summary` endpoints
- **AI Transcription & Structuring:** `@google/genai` (server-side proxy using `GEMINI_API_KEY` with `gemini-3.5-transcribe` for voice notes and `gemini-2.5-flash` for structuring/translation) plus deterministic offline local parser fallback
- **Auth & Persistence:** Firebase Authentication (Google Sign-In) + Cloud Firestore (user-isolated profiles, shared portal dictionaries, reusable snippets, and saved logs protected by hardened `firestore.rules`)

---

## Local Setup & Running

### Prerequisites
- Node.js 20+
- A Firebase project configured in `firebase-applet-config.json` (with Google Authentication and Firestore enabled)
- Optional: `GEMINI_API_KEY` for server-side Gemini AI structuring

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Optionally set GEMINI_API_KEY in .env (Local Parser works 100% offline without a key)

# 3. Start the development server (Express + Vite on http://localhost:3000)
npm run dev

# 4. Type-check and build for production
npm run lint
npm run build
```

---

## 3-Minute Demo Flow

1. **Portal-First Login:** Select **Outpatient Clinic** + **Doctor** on the login page and sign in with Google.
2. **Voice Capture & Normalization:** Dictate live (`en-IN`) or click **OPD Viral Fever Consult** to watch Hinglish aliases (`tez bukhar`, `Para 650`, `Dengue NS1`) and the `viral protocol` snippet normalize inline.
3. **Live Inline Dictionary Update + Multi-Seat Proof:** Click **+ Add Spoken Term** in Step 2 to map a new local phrase, then switch the active seat to **Nurse** to show the shared dictionary working immediately across clinic roles.
4. **Instant Export & Persistence:** Click **Open in WhatsApp** / **Copy WhatsApp**, download JSON, and save the consultation to the Firestore archive.
5. **Warehouse & Field Ops Portal:** Use **Switch to Warehouse Portal** in the sidebar footer to show the strictly isolated logistics workspace (`bay char`, `sku 902`, `maal kam hai`, `gadi late hai`) and shift handover export.

---

## Roadmap Beyond Round 2 Prototype

- Multi-account organization invites so distinct clinic/warehouse staff Google accounts share a single live tenant dictionary and shift feed.
- Native script-to-canonical normalization for Devanagari, Kannada, Tamil, Telugu, and Marathi speech locales in the offline dictionary matcher.
- Direct webhook connectors for Indian clinic EHRs and warehouse WMS/ERP platforms.
