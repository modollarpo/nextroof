# NextRoof Brand Style Guide

**Version:** 1.0
**Date:** July 2026
**Author:** Dolapo Ariyo, CEO

---

## 1. Brand Overview

| Attribute | Value |
|---|---|
| **Company Name** | NextRoof (stylised "nextroof" in logo) |
| **Tagline** | "The AI-powered OS for Global Property" |
| **Tone** | Confident, professional, innovative, accessible |
| **Voice** | Clear, direct, human — avoid jargon. "We help you manage property, not just list it." |

---

## 2. Colour Palette

### Primary Palette

| Token | Hex | RGB | Usage | Preview |
|---|---|---|---|---|
| `--nr-navy` | `#0F2942` | `15 41 66` | Primary backgrounds, headings, buttons | 🔵 Dark navy |
| `--nr-navy-dark` | `#0B1F33` | `11 31 51` | Hero gradients, darkest backgrounds | 🔵 Almost black |
| `--nr-navy-mid` | `#113658` | `17 54 88` | Gradient midpoints, hover states | 🔵 Mid navy |
| `--nr-teal` | `#0E7490` | `14 116 144` | Primary accent, CTAs, active states | 🟢 Teal |
| `--nr-teal-light` | `#14B8A6` | `20 184 166` | Secondary accent, logo mark, badges | 🟢 Light teal |
| `--nr-cyan` | `#2DD4BF` | `45 212 191` | Highlights, hover accents | 🟢 Cyan |

### Neutral Palette

| Token | Hex | Usage |
|---|---|---|
| `--surface` | `#FFFFFF` | Card backgrounds, page backgrounds |
| `--surface-subtle` | `#F4F7FA` | Dashboard body background |
| `--border` | `#E2E8F0` | Card borders, dividers |
| `--border-strong` | `#CBD5E1` | Table borders |
| `--text-primary` | `#0F172A` | Headings, body text |
| `--text-secondary` | `#334155` | Secondary text |
| `--text-muted` | `#64748B` | Labels, placeholders |

### Semantic Palette

| Token | Hex | Usage |
|---|---|---|
| `--success` | `#10B981` | Positive metrics, confirmed status |
| `--warning` | `#F59E0B` | Pending status, alerts |
| `--danger` | `#EF4444` | Errors, arrears, declined status |

### Gradient (Hero / Title Slides)

```css
background: linear-gradient(135deg, #0B1F33 0%, #113658 50%, #0E7490 100%);
```

### Gradient (CTA Buttons)

```css
background: linear-gradient(135deg, #0E7490, #14B8A6);
```

---

## 3. Typography

| Property | Value |
|---|---|
| **Primary Font** | DM Sans |
| **Weights** | 300 (light), 400 (regular), 500 (medium), 600 (semibold), 700 (bold), 800 (extrabold) |
| **Monospace Font** | DM Mono |
| **Fallback** | `system-ui, -apple-system, sans-serif` |
| **Import** | `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&family=DM+Mono:wght@400;500&display=swap');` |

### Type Scale

| Level | Size | Weight | Letter-Spacing | Usage |
|---|---|---|---|---|
| Hero | 52–72px | 800 | -3px | Landing page H1 |
| Slide Title | 32–44px | 700 | -1.5px | Pitch deck headings |
| Section Title | 20–24px | 700 | -0.5px | Dashboard section headers |
| Card Title | 15px | 600 | normal | Card headings |
| Body | 14px | 400 | normal | Paragraphs |
| Small | 12–13px | 400 | normal | Labels, metadata |
| Badge | 11px | 600 | 0.5px | Tags, status badges |
| Mono | 13px | 400 | normal | Code, numbers |

---

## 4. Logo

### Primary Logo (Light Background)
`frontend/public/logo.svg`
- Mark: `#14B8A6` (teal)
- Wordmark "extroof": `#0B1F33` (navy)
- Font: DM Sans 800, letter-spacing -3px

### White Logo (Dark Background)
`frontend/public/logo-white.svg`
- Mark: `#2DD4BF` (cyan)
- Wordmark: `#FFFFFF` (white)

### Mark Only (Icon)
`frontend/public/logo-mark.svg`
- Background: `#0B1F33` rounded rect (96px radius)
- Mark: `#14B8A6`
- Usage: Favicon, app icon, slide header

### Minimum Clear Space
- 24px on all sides for logos
- Full wordmark: min 160px wide
- Mark only: min 32px wide

---

## 5. UI Components (Reusable CSS)

### Buttons
```css
.btn-primary {
  background: #0E7490; border-radius: 12px; padding: 10px 24px;
  color: white; font-weight: 600; font-size: 14px;
}
.btn-teal {
  background: linear-gradient(135deg, #0E7490, #14B8A6);
  color: white; border-radius: 12px; padding: 10px 24px;
}
```

### Cards
```css
.card {
  background: #FFFFFF; border: 1px solid #E2E8F0;
  border-radius: 16px; padding: 20px;
}
```

### Dashboard
```css
.page-container { max-width: 1200px; margin: 0 auto; padding: 24px; }
.dashboard-shell { min-height: 100vh; background: #F4F7FA; }
```

---

## 6. Spacing & Layout

| Unit | Pixels | Usage |
|---|---|---|
| 4px | -- | Micro spacing |
| 8px | -- | Tight spacing |
| 12px | -- | Small gaps |
| 16px | -- | Standard gap |
| 24px | -- | Section spacing |
| 32px | -- | Large spacing |
| 48px+ | -- | Page sections |

---

## 7. Iconography

- **Library:** Lucide Icons (lucide-react)
- **Style:** Line icons, 1.5px stroke, rounded caps
- **Size:** 16px (inline), 20px (buttons), 24px (cards), 32px+ (hero)
- **Colour:** Inherit from text colour or `--nr-teal` for accent

---

## 8. Imagery Style

- **Property photos:** High-contrast, well-lit, 16:9 or 4:3
- **Illustrations:** Minimal, line-art style, teal + navy palette
- **Diagrams:** Clean lines, monochrome with teal accents
- **Data viz:** Recharts (dashboard), clean bars/lines, teal + emerald gradients

---

## 9. File Naming & Asset Structure

```
frontend/public/
├── logo.svg              # Full logo (light bg)
├── logo-white.svg        # Full logo (dark bg)
├── logo-mark.svg         # Icon only (navy bg)
├── logo-mark-white.svg   # Icon only (transparent)
├── favicon.svg           # Browser favicon
├── og-image.svg          # Social share (1200×630)
├── manifest.json         # PWA manifest
├── browserconfig.xml     # MS tile config
└── icons/
    ├── icon-72.png       # MS tile
    ├── icon-192.png      # PWA manifest
    ├── icon-512.png      # PWA manifest
    └── icon-512-maskable.png
```

---

## 10. Document Templates

All reusable templates are in `docs/business/templates/`:

| File | Purpose |
|---|---|
| `slide-deck-template.html` | Reusable HTML presentation framework |
| *(add more as needed)* | |

---

*Maintain this guide as the brand evolves. All hex values are source-of-truth from `globals.css` and `tailwind.config.js`.*
