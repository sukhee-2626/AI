# 🛡️ CodeGuard — Intelligent Code Security & Review Platform

> **AI-powered GitHub code scanner, security analyzer, and auto-fix platform built entirely in the browser.**

[![Live Demo](https://img.shields.io/badge/Open%20in-Browser-blue?logo=googlechrome)](#getting-started)
[![GitHub](https://img.shields.io/badge/GitHub-sukhee--2626%2FAI-black?logo=github)](https://github.com/sukhee-2626/AI)
[![License](https://img.shields.io/badge/License-MIT-green)](#license)
[![Stack](https://img.shields.io/badge/Stack-React%20%7C%20Vanilla%20JS%20%7C%20GitHub%20API-informational)](#tech-stack)

---

## 📖 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Screenshots / Pages](#screenshots--pages)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Frontend Architecture](#frontend-architecture)
- [Backend / API Layer](#backend--api-layer)
- [Analyzer Engine](#analyzer-engine)
- [Auto-Fixer Module](#auto-fixer-module)
- [Security Rules Reference](#security-rules-reference)
- [Getting Started](#getting-started)
- [How It Works](#how-it-works)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**CodeGuard** is a fully client-side, zero-backend web application that connects to your GitHub account via a Personal Access Token and:

1. **Scans** your repository files for security vulnerabilities, bugs, and code quality issues.
2. **Scores** your codebase with an A–F security grade out of 100.
3. **Auto-fixes** select issues (e.g., `eval()`, `innerHTML`, `var`, `http://`, empty catch blocks) and **pushes** the fixes back to GitHub as a new commit — all from the browser.
4. **Integrates** with GitHub's own Code Scanning, Secret Scanning, and Dependabot alerts for a complete security picture.

No server. No build step. No install. Just open `index.html`.

---

## Features

| Feature | Description |
|---|---|
| 🔍 **Multi-language scan** | JS, TS, JSX, TSX, Python, PHP, Ruby, Java, Go, C#, HTML, YAML, Shell, ENV |
| 🔐 **Security analysis** | 20+ security rules: secrets, injection, XSS, auth weaknesses, misconfigs |
| 🐛 **Bug detection** | Unhandled promises, null dereference, empty catch, `==` vs `===`, `var` usage |
| 📊 **Quality checks** | Magic numbers, long functions, deep nesting, disabled lint rules |
| 🏆 **Security scoring** | Score 0–100 with grade A/B/C/D/F based on issue severity |
| ⚡ **Auto-fixable issues** | 8 rule types can be automatically patched and pushed |
| 🚀 **Push to GitHub** | Creates a real git commit via GitHub API — no local git needed |
| 🚨 **GitHub alerts** | Pulls Code Scanning, Secret Scanning & Dependabot alerts |
| 📥 **Markdown report** | Download a full security report as `.md` |
| 💾 **Persistent auth** | Token stored in `localStorage`, survives page reload |
| 💻 **VS Code tips** | Recommended extensions and settings for security-aware development |

---

## Screenshots / Pages

| Page | What it does |
|---|---|
| **Auth** | Enter GitHub PAT to connect (needs `repo` + `read:user` scopes) |
| **Dashboard** | Security grade card, stats grid, quick actions, checklist |
| **Repositories** | Browse & search all your GitHub repos |
| **Scan & Analyze** | Pick branch, max files, run full scan with live log |
| **Security Results** | Filter by severity/category, expand each issue for fix guidance |
| **Auto-Fix & Push** | Preview auto-fixes, edit commit message, push to GitHub |
| **VS Code Setup** | Copy-paste commands for extensions & settings |
| **Settings** | View connected account & active rule counts |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **UI Framework** | React 18 (loaded via CDN, no npm/webpack) |
| **JSX Transpiler** | Babel Standalone (browser-side transpilation) |
| **Styling** | Vanilla CSS with CSS custom properties (dark theme) |
| **Fonts** | Inter (UI) + JetBrains Mono (code) via Google Fonts |
| **API** | GitHub REST API v3 (`api.github.com`) |
| **Auth** | GitHub Personal Access Token (PAT) stored in `localStorage` |
| **Build** | None — open `index.html` directly |
| **Backend** | None — 100% client-side |

---

## Project Structure

```
codeguard/
├── index.html          # App entry point — loads fonts, scripts, React
├── README.md           # This file
└── src/
    ├── styles.css      # Full design system — variables, components, animations
    ├── github-api.js   # GitHub REST API integration layer (window.GitHubAPI)
    ├── analyzer.js     # Static code analysis engine (window.CodeAnalyzer)
    ├── fixer.js        # Auto-fix & report generation module (window.Fixer)
    └── app.js          # React UI — all pages & components (JSX via Babel)
```

---

## Frontend Architecture

`app.js` is a single-file React application compiled in the browser by Babel. It is organized as independent page components mounted by a root `<App>` component.

### Component Tree

```
<App>
├── <AuthPage>          — GitHub token input, connect flow
├── <Sidebar>           — Navigation, user avatar, disconnect
├── <ToastContainer>    — Global notification toasts
└── Pages (rendered based on active route):
    ├── <DashboardPage> — Stats, grade, quick actions
    ├── <ReposPage>     — Repo list with search
    ├── <ScanPage>      — Scan config, progress log
    ├── <ResultsPage>   — Issue list with filters & expand
    ├── <FixesPage>     — Auto-fix preview & push to GitHub
    ├── <VSCodePage>    — VS Code integration guide
    └── <SettingsPage>  — Account info & rule stats
```

### State Management

All state lives in the root `<App>` component and is passed down as props. Key state:

| State | Type | Purpose |
|---|---|---|
| `user` | Object | Authenticated GitHub user |
| `page` | String | Active page/route |
| `selectedRepo` | Object | Currently selected repository |
| `scanData` | Object | Full scan results + summary |
| `lastScanned` | String | Timestamp of last scan |

### Auth Persistence

The GitHub token and user object are persisted to `localStorage` under keys `cg_token` and `cg_user`. On app load, these are read and the session is restored without re-authentication.

---

## Backend / API Layer

**File:** `src/github-api.js`  
**Global:** `window.GitHubAPI`

A self-contained IIFE module that wraps all GitHub REST API calls. All requests go to `https://api.github.com` and include the user's PAT as a bearer token.

### Methods

| Method | Endpoint | Description |
|---|---|---|
| `validateToken()` | `GET /user` | Verify PAT and fetch user info |
| `listRepos(page, perPage)` | `GET /user/repos` | List repos (owner + collaborator) |
| `getRepo(owner, repo)` | `GET /repos/:owner/:repo` | Single repo details |
| `listBranches(owner, repo)` | `GET /repos/:owner/:repo/branches` | All branches |
| `getTree(owner, repo, branch)` | `GET /repos/:owner/:repo/git/trees/:branch?recursive=1` | Full recursive file tree |
| `getFileContent(owner, repo, path, ref)` | `GET /repos/:owner/:repo/contents/:path` | File content (base64 decoded) |
| `pushFixes(owner, repo, branch, files, message)` | Multi-step (see below) | Commit fixed files to GitHub |
| `createPullRequest(...)` | `POST /repos/:owner/:repo/pulls` | Open a PR |
| `getCodeScanningAlerts(owner, repo)` | `GET /repos/:owner/:repo/code-scanning/alerts` | GitHub Code Scanning alerts |
| `getSecretScanningAlerts(owner, repo)` | `GET /repos/:owner/:repo/secret-scanning/alerts` | Secret scanning alerts |
| `getDependabotAlerts(owner, repo)` | `GET /repos/:owner/:repo/dependabot/alerts` | Dependabot vulnerability alerts |

### Push Flow (5-step GitHub Git API)

`pushFixes()` creates a real git commit without any local git installation:

```
1. GET latest commit SHA & tree SHA from branch head
2. POST /git/blobs — create a blob for each fixed file (base64 encoded)
3. POST /git/trees — create a new tree referencing the new blobs
4. POST /git/commits — create a commit pointing to the new tree
5. PATCH /git/refs/heads/:branch — fast-forward the branch to the new commit
```

### Error Handling

All API errors are handled centrally in the `request()` function:
- `401` → Invalid token
- `403` → Rate limit or forbidden access
- `404` → Resource not found
- Other errors → Parsed from JSON response body

---

## Analyzer Engine

**File:** `src/analyzer.js`  
**Global:** `window.CodeAnalyzer`

A pure-JavaScript static analysis engine that scans file content using regex patterns and structural heuristics.

### Rule Categories

| Category | Rules | Approach |
|---|---|---|
| **Security** | 20 rules | Regex per file, line-by-line attribution |
| **Bugs** | 9 rules | Regex per file |
| **Quality** | 4 rules | Regex + structural analysis |

### Analysis Pipeline

```
analyzeFiles(files[])
  └─ for each file:
       analyzeFile(path, content)
         ├─ Detect language from file extension
         ├─ Run all SECURITY_RULES patterns
         ├─ Run all BUG_RULES patterns
         ├─ Run all QUALITY_RULES patterns
         └─ JS/TS: Structural long-function detection (>60 lines)

summarize(results[])
  ├─ Count by severity (critical/high/medium/low/info)
  ├─ Count by category & by file
  ├─ Calculate security score (100 - weighted deductions)
  └─ Assign grade A/B/C/D/F

applyFixes(files[], issuesToFix[])
  └─ For each file with fixable issues:
       Apply each autoFix() transform function
       Return modified content
```

### Scoring Formula

```
score = 100
score -= critical × 20
score -= high     × 10
score -= medium   ×  4
score -= low      ×  1
score = clamp(score, 0, 100)

Grade: A ≥ 90 | B ≥ 75 | C ≥ 60 | D ≥ 40 | F < 40
```

---

## Auto-Fixer Module

**File:** `src/fixer.js`  
**Global:** `window.Fixer`

Handles fix reporting, commit message generation, and Markdown report export.

### Functions

| Function | Description |
|---|---|
| `generateFixReport(issue)` | Returns structured fix report for a single issue |
| `buildFixSummary(summary)` | Aggregates auto-fixable vs manual-required lists |
| `generateCommitMessage(fixedFiles, summary)` | Creates a descriptive git commit message |
| `generateMarkdownReport(repo, branch, summary)` | Full Markdown security report for download |

### Downloadable Report Format

The exported `codeguard-report.md` includes:
- Repository & branch info
- Security score and grade
- Issue count table by severity
- Full issue table with file locations and fix types
- Prioritized recommendations

---

## Security Rules Reference

### 🔴 Critical / 🟠 High — Security Rules

| ID | Title | Category | Auto-fix |
|---|---|---|---|
| SEC-001 | Hardcoded API Key / Secret | Secrets | ❌ |
| SEC-002 | Hardcoded Password | Secrets | ❌ |
| SEC-003 | Exposed Private Key (PEM) | Secrets | ❌ |
| SEC-004 | AWS Access Key ID | Secrets | ❌ |
| SEC-005 | GitHub Token in Code | Secrets | ❌ |
| SEC-010 | SQL Injection (string concat) | Injection | ❌ |
| SEC-011 | NoSQL Injection | Injection | ❌ |
| SEC-012 | Command Injection via exec | Injection | ❌ |
| SEC-013 | `eval()` Usage | Injection | ✅ |
| SEC-014 | `new Function()` | Injection | ❌ |
| SEC-020 | `innerHTML` Assignment (XSS) | XSS | ✅ |
| SEC-021 | `document.write()` | XSS | ❌ |
| SEC-022 | `dangerouslySetInnerHTML` | XSS | ❌ |
| SEC-030 | JWT Without Expiry | Auth | ❌ |
| SEC-031 | MD5/SHA1 Password Hashing | Auth | ❌ |
| SEC-032 | Logging Sensitive Data | Auth | ❌ |
| SEC-033 | Hardcoded Admin Credentials | Auth | ❌ |
| SEC-040 | HTTP Instead of HTTPS | Config | ✅ |
| SEC-041 | CORS Wildcard `*` | Config | ❌ |
| SEC-042 | SSL Verification Disabled | Config | ❌ |
| SEC-043 | Debug Mode in Production | Config | ❌ |
| SEC-050 | Path Traversal Risk | PathTraversal | ❌ |
| SEC-060 | Unpinned Dependency (`*`) | Dependencies | ❌ |

### 🐛 Bug Rules

| ID | Title | Auto-fix |
|---|---|---|
| BUG-001 | Unhandled Promise / Missing await | ❌ |
| BUG-002 | Potential Null/Undefined Dereference | ❌ |
| BUG-003 | Empty Catch Block | ✅ |
| BUG-004 | `console.log` in Production Code | ✅ |
| BUG-005 | `var` Instead of `let`/`const` | ✅ |
| BUG-006 | TODO/FIXME/HACK Comment | ❌ |
| BUG-007 | `==` Instead of `===` | ✅ |
| BUG-008 | Express Route Without Error Handler | ❌ |
| BUG-009 | `parseInt()` Without Radix | ✅ |

### 📐 Quality Rules

| ID | Title | Auto-fix |
|---|---|---|
| QUA-001 | Magic Number / Unnamed Constant | ❌ |
| QUA-002 | Long Function (>60 lines) | ❌ |
| QUA-003 | Deeply Nested Code (>3 levels) | ❌ |
| QUA-004 | Disabled TypeScript / ESLint Rule | ❌ |

---

## Getting Started

### Prerequisites

- A modern browser (Chrome, Firefox, Edge, Safari)
- A GitHub account
- A [GitHub Personal Access Token](https://github.com/settings/tokens/new) with scopes:
  - ✅ `repo` (full control of private repositories)
  - ✅ `read:user` (read user profile data)

### Run Locally

```bash
# Clone the repository
git clone https://github.com/sukhee-2626/AI.git
cd AI

# Open directly in browser (no server needed)
start index.html         # Windows
open index.html          # macOS
xdg-open index.html      # Linux
```

Or serve with any static file server:

```bash
# Python
python -m http.server 5500

# Node.js (npx)
npx serve .
```

Then open `http://localhost:5500` in your browser.

### First Use

1. Open `index.html`
2. Paste your GitHub PAT in the token field and click **Connect GitHub**
3. Go to **Repositories** and click a repo to select it
4. Go to **Scan & Analyze**, choose a branch and file limit, click **Run Full Scan**
5. Review results in **Security Results**
6. Apply and push fixes from **Auto-Fix & Push**

---

## How It Works

```
User enters PAT
    │
    ▼
GitHubAPI.validateToken()  ──▶  /user
    │
    ▼
User selects repo + branch
    │
    ▼
GitHubAPI.getTree()   ──▶  /repos/:owner/:repo/git/trees/:branch?recursive=1
    │
    ▼
Filter to code files (.js, .py, .env, …)
    │
    ▼
GitHubAPI.getFileContent()  ──▶  /repos/:owner/:repo/contents/:path
    │                               (base64 decoded in browser)
    ▼
CodeAnalyzer.analyzeFiles()
  ├── Run 30+ regex rules per file
  ├── Detect long functions (structural)
  └── Aggregate: counts, score, grade
    │
    ▼
ResultsPage — display issues, filtered by severity/category
    │
    ▼
User clicks "Apply Fixes"
    │
    ▼
CodeAnalyzer.applyFixes()
  └── Transform file content with autoFix() functions
    │
    ▼
GitHubAPI.pushFixes()
  ├── createBlob() for each file
  ├── createTree()
  ├── createCommit()
  └── updateRef()  ──▶  New commit on GitHub!
```

---

## Deployment

Since CodeGuard is a static site (no build step, no server), it can be deployed anywhere:

### GitHub Pages

```bash
# In repo settings → Pages → Source: Deploy from branch → main / (root)
# Your app will be live at:
# https://sukhee-2626.github.io/AI/
```

### Netlify / Vercel

Drag and drop the `codeguard/` folder into the Netlify dashboard, or connect the GitHub repo.

### VS Code Live Server

Install the [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) extension, right-click `index.html` → **Open with Live Server**.

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Commit your changes: `git commit -m "feat: add my feature"`
4. Push to your fork: `git push origin feat/my-feature`
5. Open a Pull Request

### Ideas for Contributions

- [ ] Add more language-specific rules (Python, Go, PHP)
- [ ] Export results as JSON/CSV
- [ ] GitHub Actions workflow template generator
- [ ] Dark/light theme toggle
- [ ] PR-based fix workflow (create PR instead of direct push)
- [ ] Rule severity configuration UI

---

## License

MIT © 2026 [sukhee-2626](https://github.com/sukhee-2626)

---

<p align="center">
  Made with 🛡️ by CodeGuard — <em>Secure code, one scan at a time.</em>
</p>
