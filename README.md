# LudarpCivil (Ludarp Civil) — AEC & Civil Engineering Tools Hub

Official **LudarpCivil** web portal for **Pradul P (Ludarp Civil)** featuring AutoCAD AutoLISP utilities, the **LUDARP pyRevit Toolkit (v2.1)** for Revit, **Drawing Packager (v3.0)**, and an interactive **201 AutoCAD & Revit Shortcuts Quiz + Cheat Sheet**.

Official Website: **[LudarpCivil Portal (https://pradul-p.github.io/Ludarp.Civil/)](https://pradul-p.github.io/Ludarp.Civil/)**

---

## Project Structure

```text
Ludarp.Civil/
├── index.html                  # Main AEC Tools Hub (Tools, Shortcuts, Private Admin & Google Sheet Sync)
├── studio.html                 # Interactive CAD & BIM Quiz (with local user login/history) & Cheat Sheet
├── profile.jpg                 # Brand logo & OpenGraph preview image
├── robots.txt                  # Search engine crawler configuration
├── sitemap.xml                 # Sitemap for Google Search indexing
├── tailwind.config.js          # Tailwind CSS build config (scans index.html + assets/js/hub-app.js)
├── assets/
│   ├── css/
│   │   ├── hub-style.css       # Custom theme, grid pattern, animations, dark/light tokens
│   │   ├── hub-tailwind.css    # Compiled & minified local Tailwind CSS (no external CDN dependency)
│   │   ├── src-tailwind.css    # Tailwind CSS source entry
│   │   └── studio-style.css    # Stylesheet for studio.html
│   └── js/
│       ├── hub-app.js          # Main Hub controller (search, filters, modals, downloads, telemetry, sharing)
│       ├── tools-data.js       # Published (20) & Upcoming/Testing (18) tools registry
│       ├── ludarp-data.js      # Master 201 AutoCAD + Revit shortcuts dataset
│       └── revit-shortcuts-data.js
├── downloads/
│   └── Ludarp_pyRevit_Extension_Full.zip   # Packaged v2.1 pyRevit extension bundle
├── data/
│   └── shortcuts_master.csv    # Exportable CSV of all 201 AutoCAD & Revit shortcuts
└── scripts/
    └── google-apps-script.js   # Google Apps Script backend for Google Sheets leads, Gmail auto-mailer & WhatsApp webhook
```

---

## Running Locally

Start any static HTTP server from the repository root:

```bash
python -m http.server 3000
```

Then open http://localhost:3000 in your browser.

---

## Rebuilding Tailwind CSS (After UI Class Changes)

```bash
npx tailwindcss -i ./assets/css/src-tailwind.css -o ./assets/css/hub-tailwind.css --minify
```

---

## Related Repositories

- AutoCAD LISP Tools: https://github.com/PRADUL-P/Tools-for-AutoCAD
- Revit pyRevit Toolkit: https://github.com/PRADUL-P/Tools-for-Revit
- Drawing Packager Desktop App: https://github.com/PRADUL-P/Drawing-Packager
