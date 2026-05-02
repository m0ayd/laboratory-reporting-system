# 🧪 Laboratory Reporting System

> نظام التقارير المخبرية - معمل الرضوان المتطور للتحاليل الطبية

A desktop application designed for medical laboratories to create, manage, and print patient test reports. Built with **Electron + React + TypeScript**.

---

## ✨ Features

- 📋 **Report Management** — Create, edit, and print standardized A4 lab reports
- 🔬 **Test Templates** — Pre-configured test templates with reference ranges and units
- ⚠️ **Abnormal Value Detection** — Automatic highlighting of out-of-range results
- 🗄️ **Report Archive** — Search, filter, and manage all saved reports
- 💰 **Finance Module** — Revenue tracking, test pricing, and Excel export
- 🔐 **PIN Protection** — Secure access to sensitive areas
- 💾 **Backup & Restore** — Full data backup and restoration
- 🔄 **Auto Updates** — Automatic update delivery via GitHub Releases
- 🌐 **Arabic Language Support** — Full RTL and Arabic font support
- 🖨️ **Professional Printing** — A4 formatted reports with lab branding

---

## 📥 Download & Install

Go to the [**Releases**](https://github.com/m0ayd/laboratory-reporting-system/releases) page and download the latest installer:

| File | Architecture |
|------|-------------|
| `Laboratory Reporting System-x.x.x-win-x64.exe` | Windows 64-bit (Recommended) |
| `Laboratory Reporting System-x.x.x-win-ia32.exe` | Windows 32-bit |

> The application will automatically check for updates and notify you when a new version is available.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop Shell | Electron 28 |
| Frontend | React 18 + TypeScript |
| Styling | TailwindCSS 3 |
| Database | better-sqlite3 |
| Build Tool | Vite 5 |
| Packaging | electron-builder |
| Auto-Update | electron-updater |

---

## 🚀 Development Setup

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Git](https://git-scm.com/)

### Install Dependencies
```bash
npm install
```

### Run in Development
```bash
# Vite dev server only (web preview)
npm run dev

# Full Electron + Vite development
npm run electron:dev
```

### Build for Production (Windows)
```bash
npm run build:win
```

The installer files will be generated in the `release/` directory.

---

## 📁 Project Structure

```
├── electron/           # Electron main process & preload scripts
│   ├── main.ts         # Main process entry point
│   ├── preload.ts      # Preload script (IPC bridge)
│   ├── ipc/            # IPC handlers
│   └── services/       # Backend services (database, etc.)
├── src/                # React frontend
│   ├── App.tsx         # Main application component
│   ├── components/     # UI components
│   ├── services/       # Frontend services
│   ├── styles/         # CSS styles
│   └── types/          # TypeScript type definitions
├── resources/          # Build resources (icons, fonts, templates)
├── scripts/            # Build scripts
├── tests/              # Integration tests
├── electron-builder.yml # Electron-builder configuration
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## 📦 Release Workflow

1. Update the version in `package.json`
2. Build the installer: `npm run build:win`
3. Create a new GitHub Release with the tag matching the version (e.g., `v1.0.1`)
4. Upload the following files from `release/`:
   - `Laboratory Reporting System-x.x.x-win-x64.exe`
   - `Laboratory Reporting System-x.x.x-win-ia32.exe`
   - `latest.yml`
5. Publish the release — users will be notified automatically!

---

## 📄 License

Copyright © 2026 Al-Radwan Advanced Laboratory. See [LICENSE.txt](LICENSE.txt) for details.
