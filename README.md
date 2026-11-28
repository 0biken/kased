# Kased

**QA release evidence inside Jira — tied to real builds, not closed tickets.**

[![Platform: Atlassian Forge](https://img.shields.io/badge/Platform-Atlassian%20Forge-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![Product: Jira Cloud](https://img.shields.io/badge/Product-Jira%20Cloud-2684FF?logo=jira&logoColor=white)](https://www.atlassian.com/software/jira)
[![Node.js: >=22](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Codegeist 2026](https://img.shields.io/badge/Codegeist-2026-FF5630)](https://codegeist2026.devpost.com/)

Kased brings verifiable QA release readiness directly into Jira Cloud. Release managers can inspect audit verdicts, tested build revisions, and unresolved blockers per Jira version. Developers can open any linked Jira issue to see the exact failing evidence and whether a later complete audit verified their fix.

---

## Why Kased?

Closing a Jira issue does not prove a fix was tested. Partial test runs can mask regressions, and developers often lack direct visibility into which build actually passed QA.

Kased enforces a strict, fail-closed release rule:

> **A blocker remains unresolved until a later, complete QA audit on a different build revision explicitly records that same finding as `verified`.**

---

## How It Works

```mermaid
flowchart LR
  A["QA Audit / Kase Report<br/>(kased.audit/v1)"] --> B["Kased Releases<br/>(Jira Project Page)"]
  B -->|"Create or Link Issue<br/>(durable reservation)"| C["Jira Issue<br/>(Fix Version = Release)"]
  C --> D["Kased Evidence<br/>(Jira Issue Panel)"]
  E["Later Complete Audit<br/>(New Build Revision)"] --> B
  B -->|"Explicit verification<br/>clears blocker"| D
```

### Core Capabilities

- **Release Readiness & Audit History (`jira:projectPage`)** — Select any Jira version to view its readiness state (**Ready**, **Blocked**, or **Needs review**), latest audit verdict, build SHA, coverage, and chronological history.
- **Explicit Verification Rules** — Findings are tracked by stable fingerprints. Closing a linked Jira issue or importing a `partial` audit never clears a blocker.
- **Duplicate-Safe Jira Remediation** — Create a new Jira issue or link an existing issue (matching the release's Fix Version) directly from a blocker. Uses Forge KVS `FAIL_IF_EXISTS` reservations and a Jira issue property marker (`kased.remediation`) to prevent duplicate issue creation and support safe recovery after ambiguous network failures.
- **Issue-Level Evidence Panel (`jira:issuePanel`)** — Displays the Jira issue's status alongside linked QA findings, color-coded status lozenges (`Unresolved blocker`, `Verified`, `Advisory`), release version name, build revision, and evidence details.
- **Permission-Scoped Storage** — Enforces Jira `BROWSE_PROJECTS` for viewing and `ADMINISTER_PROJECTS` for importing audits, with all KVS keys strictly scoped by `projectId` and `versionId`.
- **Kase Report Converter** — CLI utility to convert `kase.report/v1` outputs paired with reviewed evidence into validated `kased.audit/v1` JSON.

---

## Project Structure

```text
Kased/
├── manifest.yml                    # Forge manifest (projectPage, issuePanel, nodejs22.x resolver)
├── src/
│   ├── index.js                    # Forge resolver (permissions, KVS storage, Jira issue create/link)
│   ├── audits.cjs                  # kased.audit/v1 schema validator & release state engine
│   ├── ui/
│   │   ├── release.jsx             # "Kased releases" Jira project page (Forge UI Kit)
│   │   └── evidence.jsx            # "Kased evidence" Jira issue panel (Forge UI Kit)
│   └── assurance/                  # Copied standalone Kase gate engine & policy schema (see SOURCE.md)
├── scripts/
│   ├── convert-report.cjs          # Converts kase.report/v1 + reviewed evidence -> kased.audit/v1
│   └── generate-demo.cjs           # Generates deterministic demo fixtures from two QA checks
├── fixtures/
│   ├── checkout-before.json        # Failing checkout audit (blocking finding)
│   ├── checkout-after.json         # Passing checkout audit on a newer build (verified finding)
│   ├── inventory-before.json       # Failing inventory audit (second demo scenario)
│   └── inventory-after.json        # Passing inventory audit on a newer build
├── tests/
│   ├── audits.test.cjs             # Contract validation, verification & idempotency tests
│   └── convert-report.test.cjs     # Kase report converter tests
├── SOURCE.md                       # Byte-for-byte Kase provenance & SHA-256 checksums
├── TASKS.md                        # Deployment & Codegeist 2026 submission checklist
└── DEVPOST-DRAFT.md                # Devpost submission draft & judge walkthrough
```

---

## Local Development & Verification

Requires **Node.js 22 or 24**.

```powershell
# Install dependencies from the lockfile
npm ci

# Run Kased audit contract, release-state, and converter tests
npm test

# Run the copied Kase gate engine test suite (Jest)
npm run test:gate

# Type-check TypeScript sources
npx tsc --noEmit

# Regenerate the deterministic demo fixtures
node scripts/generate-demo.cjs
```

---

## Deploy & Install on Jira Cloud

1. **Authenticate and register with Forge** (requires the [Atlassian Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/)):
   ```powershell
   npm install -g @forge/cli
   forge login
   forge register Kased
   ```
2. **Lint, deploy, and install:**
   ```powershell
   forge lint
   forge deploy
   forge install
   ```
   Select **Jira**, your Atlassian site (e.g., `your-site.atlassian.net`), and the target environment (`development` or `production`).

> **Prerequisites in Jira:** Create a Jira Software project with at least one Release/Version. Importing audits requires **Project Administrator** permission (`ADMINISTER_PROJECTS`). Creating new issues from blockers requires an issue type whose create screen includes **Fix versions** and **Description**.

---

## End-to-End Walkthrough

1. Open your Jira Software project and create a version (e.g., `1.0.0`).
2. Open **Kased releases** from the project navigation and select `1.0.0`.
3. Paste the contents of [`fixtures/checkout-before.json`](fixtures/checkout-before.json) into **Import audit** and click **Import audit**.
   - Release readiness shows **Blocked** with `1 unresolved blocker`.
4. Under **Release blockers**, choose an issue type and click **Create Jira issue** (or enter an existing issue key with Fix Version `1.0.0` to link it).
5. Click the linked issue key and open **Kased evidence** on the issue.
   - If the panel isn't shown, click **View app actions** (the app button below the issue title) and choose **Kased evidence**.
   - Confirm it displays **Unresolved blocker** with the failing evidence.
6. Transition the Jira issue to **Done**, then return to **Kased releases** for `1.0.0`.
   - Confirm the release is **still Blocked** — closing the ticket does not clear the QA blocker.
7. Paste [`fixtures/checkout-after.json`](fixtures/checkout-after.json) into **Import audit** and import it.
   - Release readiness updates to **Ready** (`0 unresolved blockers`).
8. Reopen the same Jira issue and check **Kased evidence**.
   - Confirm it now displays **Verified** for the newer build revision.
9. *(Optional)* Repeat steps 2–8 on a second Jira version using [`fixtures/inventory-before.json`](fixtures/inventory-before.json) and [`fixtures/inventory-after.json`](fixtures/inventory-after.json).

---

## Converting a Kase Report

Kase's JSON report (`kase.report/v1`) includes a gate summary and rendered Markdown. Pair it with a reviewed evidence JSON record containing `auditId`, `revision`, `completedAt`, `coverage`, and `findings`:

```powershell
node scripts/convert-report.cjs report.json evidence.json > kased-audit.json
```

- Verdict and `policyVersion` are sourced directly from Kase's gate summary (recording `unavailable` when Kase provides no gate).
- Findings should only be marked `verified` when a later QA check passed for that same finding fingerprint.
- If Jira creates an issue but response confirmation fails, enter the created Jira issue key in Kased to recover it—Kased verifies the `kased.remediation` issue property marker before linking. Definitive `4xx` rejections automatically release the reservation so you can retry after fixing configuration or permissions.

---

## Provenance & Codegeist 2026

- Built for **Atlassian Codegeist 2026** (*Apps for Software Teams*).
- The standalone gate engine, policy parser, and unit tests under `src/assurance/` are byte-for-byte copies from the Kase repository; see [`SOURCE.md`](SOURCE.md) for commit hash and SHA-256 checksums.
- See [`TASKS.md`](TASKS.md) for current deployment and submission status.
