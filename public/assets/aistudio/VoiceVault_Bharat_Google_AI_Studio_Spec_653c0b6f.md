# VoiceVault Bharat — Build Specification & Session Summary for Google AI Studio

## 1. Product Overview & Hackathon Context
- **Product Name:** VoiceVault Bharat
- **Hackathon:** Scaler x Wispr Flow — *Build for Bharat* (Round 2 · 3-Day Build Sprint)
- **Build Type:** Extension of Round 1 Idea
- **Core Concept:** A voice-first documentation and structured logging workspace built for high-throughput Indian workplaces—specifically **private outpatient clinics** (doctors, nurses, and front-desk coordinators) and **warehouse, logistics, and industrial field teams** (shift supervisors, quality inspectors, and dispatch leads)—powered by Wispr Flow-style dictation and shared team jargon dictionaries.
- **Commercial & Scalability Thesis:** Drives high daily spoken word volume and multi-seat team adoption by turning natural English + regional/Hinglish code-switching into clean, structured records right where work happens.

---

## 2. Round 2 Evaluation Rubric (Target Priorities)
Final Score = **90% Build Evaluation + 10% Round 1 Score** (AI reviews pain point, impact, and 3-minute recording first before judge scoring):
1. **Voice-first experience (30%):** Speaking must be the primary default interface—not an afterthought. Support continuous voice capture, instant Wispr Flow text testing, code-switching, and shared team dictionary/snippet normalization.
2. **India relevance (25%):** Grounded in authentic Indian clinic and warehouse/field-ops workflows, natural code-switching (English + Hindi, Kannada, Tamil, Telugu, Marathi, Hinglish), and local output targets (WhatsApp summaries, clinic EHRs, WMS/ERP tools, operations chats).
3. **Working product (25%):** Fully interactive end-to-end prototype with pre-seeded sample data, live speech recognition fallback, dictionary management, structured field parsing, and one-click copy/export.
4. **Originality (20%):** Combines shared team jargon dictionaries and reusable snippets across multi-role teams in high-volume daily workflows.

---

## 3. Round 1 Foundation (Activities 01–03)

### Activity 01: Core Idea & Problem Statement
- **Who Has the Problem:**
  - *Private Outpatient Clinics:* Doctors, nurses, and front-desk coordinators seeing dozens of patients per shift who must record chief complaints, symptoms, prescriptions, lab orders, and follow-up advice into clinic software, EHRs, or WhatsApp summaries.
  - *Warehouse, Logistics & Industrial Field Teams:* Shift supervisors, quality inspectors, and dispatch leads walking aisles, loading bays, and job sites who must log damaged SKUs, stock discrepancies, safety hazards, equipment checks, and dispatch delays across WMS/ERP tools and operations chats.
- **Why Typing Fails:** Frontline staff naturally code-switch between English medical/logistics terms and Hindi, Kannada, Tamil, Telugu, Marathi, or Hinglish phrases. Switching keyboards is slow, autocorrect mangles drug names or SKU/zone codes, and rushing creates incomplete notes, missed follow-ups, and messy shift handoffs.
- **Why Voice Comes First:** Doctors keep their eyes on patients, and field leads keep their eyes and hands on inventory, equipment, or safety checks while speaking naturally.
- **Three-Step Core Flow:**
  1. **Capture:** User holds or toggles voice capture right after a patient visit or during an aisle, loading bay, or job-site walkthrough.
  2. **Normalize:** Continuous, unscripted speech is converted into clean text using **shared team dictionaries and reusable snippets** for local medication brands, diagnostic terms, regional symptom phrasing, warehouse zones, SKU formats, and recurring shift templates.
  3. **Structure & Share:** Resulting text lands cleanly in structured, editable fields ready to review, copy, or send to clinic software, EHRs, WhatsApp summaries, WMS/ERP tools, or operations chats.

### Activity 03: Target Impact & Success Signals
- **Direct Beneficiaries:** Outpatient doctors, nurses, front-desk coordinators, shift supervisors, quality inspectors, and dispatch leads.
- **Secondary Beneficiaries:** Patients and operations teams receiving clearer instructions, fewer transcription errors, and smoother shift handoffs.
- **Measurable Signals:** Daily spoken word count per role, dictionary/snippet match rate on code-switched phrases, estimated minutes saved per consultation or shift, completion rate of required structured fields, and multi-seat team adoption across roles.

---

## 4. Google AI Studio Build Prompt (Ready to Paste)

```text
Build a responsive, working web application prototype for **VoiceVault Bharat**, a voice-first documentation and structured logging workspace built for Indian private outpatient clinics (doctors, nurses, and front-desk coordinators) and warehouse, logistics, and industrial field teams (shift supervisors, quality inspectors, and dispatch leads).

Make speaking the primary way to use the app rather than an optional add-on, supporting natural code-switching between English medical or logistics terms and Hindi, Kannada, Tamil, Telugu, Marathi, or Hinglish phrases.

Build the application with the following exact architecture and interactive features so it works immediately out of the box:

### 1. Voice-First Main Workspace & Mode Switcher
- **Setting Switcher:** Prominent top toggle between two modes:
  1. **Private Outpatient Clinic** (Roles: Doctor, Nurse, Front-Desk Coordinator)
  2. **Warehouse, Logistics & Industrial Field** (Roles: Shift Supervisor, Quality Inspector, Dispatch Lead)
- **Hero Voice Capture Zone (Primary Entry Point):**
  - Large, high-contrast **Hold or Toggle to Speak** button (`Space` or `Alt+V` shortcut) with animated listening waveform/pulse indicator and live status badge (`Ready`, `Listening...`, `Normalizing with Team Dictionary...`, `Structured`).
  - Integrate browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) for real microphone dictation, plus a clean **Wispr Flow / Direct Dictation Input Box** right alongside it so users can also paste Wispr Flow dictated text or click one-click sample voice transcripts (with realistic Hinglish/regional code-switching) to test immediately without a microphone.
  - Include an optional Gemini API enhancement toggle (using `gemini-2.5-flash` if an API key is provided, with a rock-solid local rule-based + dictionary parser fallback so the app works 100% offline/without keys during live demos).

### 2. Three-Step Voice-to-Structured-Output Pipeline
Implement the exact 3-step workflow visibly in the UI:
- **Step 1 — Capture:** Raw spoken or dictated transcript appears in real time.
- **Step 2 — Team Dictionary & Snippet Normalization:**
  - Automatically detect and normalize regional/Hinglish aliases and domain jargon using the active Shared Team Dictionary and Snippets (e.g., mapping `bukhar` -> `Fever`, `pet dard` -> `Abdominal Pain`, `para 650` -> `Paracetamol 650mg`, `maal kam hai` -> `Stock Shortage`, `gadi late hai` -> `Dispatch Delay`, `bay char` -> `Bay-04`).
  - Visually highlight matched dictionary terms and expanded snippets in the normalized transcript with a badge showing matched terms count.
- **Step 3 — Structured Fields & Instant Export:**
  - Automatically populate clean, editable structured fields tailored to the active mode:
    - **Clinic Mode Fields:**
      - `Chief Complaint`
      - `Symptoms`
      - `Prescriptions`
      - `Lab Orders`
      - `Follow-Up Advice`
      - `Patient WhatsApp Summary` (auto-formatted clean summary ready to send)
    - **Field Ops Mode Fields:**
      - `Zone / Facility`
      - `Damaged SKUs`
      - `Stock Discrepancies`
      - `Safety Hazards`
      - `Equipment Checks`
      - `Dispatch Delays`
      - `Shift Handover Note` (auto-formatted clean handover log ready for WMS/ERP or ops chat)
  - Provide one-click **Copy Structured Log** (`Ctrl/Cmd+Shift+C`), **Copy WhatsApp / Shift Summary**, and **Save to Shift/Clinic Log** actions with confirmation toasts.

### 3. Editable Shared Team Dictionary & Snippets Manager
- Include a dedicated panel/drawer where users can view, search, add, edit, or delete:
  - **Domain Terms & Regional Aliases:** Canonical term (e.g., `Dengue NS1 Antigen`, `SKU-WH-902`, `Loading Bay-04`), Category (`Medication`, `Diagnosis`, `Symptom`, `Warehouse Zone`, `SKU Format`, `Ops Status`), and Spoken/Hinglish Aliases (e.g., `dengue test, ns1`, `sku 902`, `bay four, bay char`).
  - **Reusable Team Snippets:** Trigger phrase (e.g., `viral protocol`, `standard bay check`) that expands into standardized clinical advice or shift checklist text.
- Pre-seed at least 12 realistic Indian clinic and warehouse/logistics terms and 4 snippets so dictionary matching works on the first click.

### 4. Multi-Seat Team Usage & Saved Logs Feed
- Include a compact **Team Seats & Dictation Telemetry** bar/tab showing realistic seed metrics across multi-role seats:
  - Clinic team: Dr. Ananya Rao (Doctor), Nurse Kavita Nair (Nurse), Rohan Kulkarni (Front-Desk Coordinator)
  - Field Ops team: Arjun Deshmukh (Shift Supervisor), Vikram Shetty (Quality Inspector), Meera Krishnan (Dispatch Lead)
  - Display daily spoken word count, dictionary/snippet match rate, and estimated minutes saved per shift.
- Maintain a **Recent Logs** feed during the session so users can review previously dictated consultations or inspection logs.

### 5. Design & UX Standards
- Clean, modern, high-contrast medical/industrial SaaS aesthetic (slate/white workspace with teal accents for Clinic Mode and amber/indigo accents for Field Ops Mode).
- Mobile-responsive layout suited for both desktop workstations and handheld tablets/phones on clinic or warehouse floors.
- Zero external backend dependencies required to run; clean modular React + TypeScript + Tailwind CSS code ready to run in Google AI Studio.
```

---

## 5. Sample Test Utterances to Include in the Prototype (One-Click Demo Presets)
1. **Clinic Preset (Doctor — Code-Switched Hinglish/English):**
   > *"Patient complaining of tez bukhar since two days with body ache and mild throat pain. Vitals stable, temp 101.4. Start Para 650 twice daily after food for three days, order Dengue NS1 and CBC lab test, and apply viral protocol for follow-up advice."*
2. **Clinic Preset (Nurse / Triage):**
   > *"Walk-in patient with pet dard and acidity since morning, no fever. Referred to Dr. Rao, advised hydration and light diet."*
3. **Field Ops Preset (Shift Supervisor — Code-Switched Hinglish/English):**
   > *"Walkthrough at bay char: 14 units of sku 902 arrived with torn outer cartons, maal kam hai by 6 boxes against manifest. Forklift 2 hydraulic leak spotted—mark as safety hazard. Also gadi late hai from Bhiwandi hub by 90 minutes, add to shift handover note."*
4. **Field Ops Preset (Quality Inspector):**
   > *"Completed standard bay check at Cold Storage Zone B, temperature log normal at 4 degrees, zero damaged SKUs, ready for evening dispatch."*

---

## 6. Round 2 Submission Checklist (Due 29 Nov)
- [ ] **This build is:** Select **An extension of my Round 1 idea**
- [ ] **Pain point being solved:** Summarize who faces the typing/code-switching bottleneck in Indian clinics and warehouses/field ops and why voice comes first
- [ ] **Impact in real-world India:** Highlight time saved per patient/shift, cleaner records/handoffs, and multi-seat team adoption
- [ ] **3-minute screen recording:** Show live voice/preset capture -> dictionary normalization -> structured clinic & field-ops output -> adding a new dictionary term -> copying WhatsApp/shift summary
- [ ] **GitHub project link:** Public repository with clean README and runnable app code
- [ ] **How you used Wispr Flow to build:** Short note explaining how Wispr Flow was used to dictate product specs, UI prompts, dictionary test phrases, and documentation during the 3-day sprint
