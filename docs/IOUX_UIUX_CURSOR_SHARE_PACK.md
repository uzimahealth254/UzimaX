# IOUX UI/UX — Cursor Share Pack (for improving another product)

**Audience:** A Cursor agent working on a *different* product.  
**Job:** Rebuild that product’s UI/UX using IOUX’s **visual + interaction grammar**, while inventing that product’s own **mark, photography, copy, and IA**.

**Companion docs (same repo, optional):**
- Full construction bible: `docs/IOUX_UIUX_DESIGN_SYSTEM.md` (Parts A–C)
- Identity/taste: `docs/IOUX_TRANSFER_IDENTITY_TASTE.md`

**This pack is self-contained.** You do **not** need the IOUX codebase to apply it. Prefer this file when the user pastes or attaches one guide into another chat.

---

## How the receiving Cursor should use this

1. Read **§A (prompt)** and treat it as your standing orders.
2. Fill **§B (product world worksheet)** before touching colors or logos.
3. Port **§C–G (grammar, tokens, components, pages, motion)** exactly.
4. Invent **§H (identity)** for *this* product — never reuse IOUX’s U-mark or clinical/warehouse stock unless that *is* the product.
5. Run **§I (QA)** before claiming done. Failures in §I block ship.

**The last port failed because it copied the palette and invented a different composition.** Forest paint on an empty canvas, a flat illustration instead of a photograph, and a sign-in that is a list of people are not this system. Section **G** is the build order. Follow it before you restyle anything else.

**Split that agents get wrong:**

| Copy exactly (grammar) | Invent for the target product (soul) |
|---|---|
| Forest `#0E1F1A` + lime `#D3F36B` + gold `#F0C419` | Logo / favicon / OG / PDF mark |
| Fonts, radii, density, motion recipes | All photography & illustrations |
| Portal shell, page-hero, lime active nav | Nav labels, empty-state metaphors |
| Pill CTAs with circular **node** | Product name, taglines, microcopy |
| Flat panels, rare shadows, 105° forest shade | Domain icons that belong to *this* job |

> Copy the instrument. Play a different song.

---

# A. Paste-ready prompt (give this to the other Cursor)

```text
You are improving the UI/UX of THIS product using the IOUX visual + interaction grammar
from the attached share pack. Follow it as law for chrome. Do not invent a purple SaaS
theme, glassmorphism stack, cream+terracotta serif look, or broadsheet newspaper layout.

NON-NEGOTIABLES
1. Keep forest #0E1F1A, lime #D3F36B, gold #F0C419 and the recipes in the pack.
2. Portal primary buttons = forest fill + white text (NOT lime fill).
3. Lime = selection / accent / marketing energy. Gold = pending / attention only.
4. Dense operational UI in app portals. Editorial full-bleed heroes on marketing.
5. No cards in the marketing hero. One job per section.
6. The homepage hero is a FULL-BLEED PHOTOGRAPH with the forest shade on top
   and type sitting on the lower left. It is not a solid dark field, not a
   cartoon, not a flat SVG house, not an illustration floating in empty space.
7. Sign-in is a PHOTOGRAPH plus ONE white form card (email, password, submit).
   It is not a directory of people. It is not “there is no password”.
8. DO NOT ship the IOUX/Uzima “U” mark. Design a new mark for THIS product.
9. DO NOT reuse clinical, pharmacy, warehouse, or trade-finance stock unless THIS
   product is actually that domain. Photos must match THIS product’s world.
10. Rewrite all copy/nav/empty states for THIS product. Keep component patterns.
11. Prefer solid surfaces + borders over blur glass and multi-layer shadows.
12. Honor prefers-reduced-motion.

WORK ORDER
1. Write the one-sentence product world (who / what / room / banned stolen looks).
2. Rebuild the homepage exactly as section G.1, with THIS product’s photo and words.
3. Rebuild sign-in exactly as section G.2, including forgot-password and the code step.
4. Rebuild inner marketing pages as section G.3 (photo header, then alternating panels).
5. Install fonts + tokens + the portal shell. Invent ONE mark and use it everywhere.
6. Rebuild app pages with the portal recipes (dashboard, directory, detail, inbox).
7. Run section G.5. If the homepage can be described as “dark background plus a drawing”,
   it is not done. Screenshot hero, sign-in, and one inner page. Fix failures.

If something in the existing UI conflicts with this grammar, change the UI to match
the pack — do not “blend” toward Inter-purple defaults.
```

---

# B. Product world worksheet (do this first)

Fill before designing:

```text
Product name:
One-line promise:
Primary user(s):
Core job-to-be-done:
The “room” this product lives in (studio / shop / farm / desk / street / clinic…):
Objects that belong on screen:
Objects that would look stolen from another industry (ban list):
Tone (calm institutional / warm / playful-but-serious):
Mark metaphor (one sentence — NOT “like IOUX’s U”):
Photo brief (3–5 concrete subjects):
```

**Pass test:** A stranger seeing only the hero photo + mark should guess the right industry.  
**Fail test:** Forest+lime UI with a doctor photo on a wallet app, or IOUX’s U next to a new name.

---

# C. Design philosophy (non-negotiable)

## C.1 Personality
- Calm, trustworthy, institutional — not neon crypto, not candy consumer fintech.
- **Forest + lime** is the brand signal.
- Portals are **dense and operational** (more data, tighter gaps, small labels).
- Marketing is **editorial**: full-bleed photography, brand-first, one job per section.

## C.2 Hard composition rules
1. First marketing viewport = **one composition**, not a dashboard.
2. Brand name is a **hero-level signal**, not only nav text.
3. Landing hero = **full-bleed**, edge-to-edge. No inset hero cards. No floating badge stickers on hero media.
4. Hero budget: brand, one headline, one short supporting line, one CTA group, one dominant image.
5. **No cards in the hero.** Cards only when they contain interaction (forms, tables, inboxes).
6. One job per section: one purpose, one headline, one short supporting sentence.
7. Avoid AI-default looks: purple gradients, cream+terracotta serif, broadsheet hairlines, glow piles, emoji clusters.
8. Prefer **borders + flat fills** over multi-layer shadows.
9. Prefer **rounded-2xl** for CTAs/chrome; **~10px** for content panels; **rounded-md** for badges.

## C.3 Two sub-systems (keep both)

| Surface | Audience | Density | Type |
|---------|----------|---------|------|
| Marketing | Public | Airy, large | Space Grotesk (display) + Inter (body) |
| App portals | Authenticated | Dense, tabular | Plus Jakarta Sans + IBM Plex Mono |

Do not force marketing type into portal forms, or portal density into the landing hero.

## C.4 UX principles (behavior, not just paint)

| Principle | Practice |
|-----------|----------|
| **Hierarchy** | Page-hero states the job; sections do one job; primary CTA is forest; secondary is quiet |
| **Scanability** | Mono IDs, uppercase muted table headers, soft status pills, left accent bars on stats |
| **Density with breath** | Tight gaps (`0.5–0.875rem`) but clear section heads on `#F7FAF6` |
| **Progressive commitment** | List → detail/modal → OTP/confirm for irreversible acts |
| **Feedback** | Inline errors; short toasts for success/fail; never silent submits |
| **Mobile truth** | Tables become stacked cards; bottom tab bar (≤4 primary + More); 44px touch targets |
| **Honesty** | Empty states explain next action; don’t fake “busy dashboard” chrome |
| **Continuity** | Same mark, same shade recipe, same button language across marketing / auth / portal |

---

# D. Tokens (copy exactly unless the client forbids)

## D.1 Core hex

| Token | Hex | Role |
|-------|-----|------|
| Forest / ink | `#0E1F1A` | Primary CTA, sidebar, page-hero, headings |
| Forest hover | `#1A3A2E` | Primary button hover |
| Forest soft | `#173028` | Sidebar user chip |
| Forest deep | `#0A1712` | Hero fallback / statement bands |
| Lime | `#D3F36B` | Active nav, accents, chips, marketing energy |
| Lime bright | `#C8F14A` | Marketing lime button hover |
| Lime wash | `#F4FBE3` | Callouts, success soft |
| Gold | `#F0C419` | Pending / attention / unread |
| Gold wash | `#FFF8E0` | Pending badges |
| Gold text | `#8A6A00` | Pending label text |
| Paper | `#FFFFFF` | Panels |
| Ambient | `#EEF2EE` | Portal shell behind content |
| Soft gray-green | `#F7FAF6` | Section heads, thead, field fills |
| Muted portal | `#5A6B7D` | Descriptions, labels |
| Muted marketing | `#5A6B60` | Marketing secondary |
| Line marketing | `#E3E7E0` | Marketing borders |
| Near-white | `#F3FAF5` | Text on forest heroes |
| Destructive | ~`hsl(4 72% 48%)` / red-50+red-700 soft | Errors |

## D.2 Semantic mapping

| Intent | Fill | Text |
|--------|------|------|
| Primary action (portal) | `#0E1F1A` | `#FFFFFF` |
| Selected / active nav | `#D3F36B` | `#0E1F1A` |
| Secondary | `#F7FAF6` + border | `#0E1F1A` |
| Success | `#F4FBE3` | `#1A3A2E` |
| Pending | `#FFF8E0` | `#8A6A00` |
| Danger | `bg-red-50` | `text-red-700` |
| Callout tip | `#F4FBE3` + lime border | `#0E1F1A` |

**Critical CTA rule:** Even if a design-token named `primary` is lime in HSL, **portal Submit/Confirm buttons use forest fill**. Lime is for selection, chips, bars, and marketing “lime” CTAs.

## D.3 CSS variables (drop into `:root`)

```css
:root {
  --background: 140 20% 97%;
  --foreground: 152 32% 9%;
  --card: 0 0% 100%;
  --card-foreground: 152 32% 9%;
  --primary: 74 85% 69%;          /* lime accent token */
  --primary-foreground: 152 32% 9%;
  --secondary: 140 18% 93%;
  --secondary-foreground: 152 28% 14%;
  --muted: 140 14% 92%;
  --muted-foreground: 152 12% 32%;
  --accent: 48 88% 52%;           /* gold */
  --accent-foreground: 152 32% 9%;
  --destructive: 4 72% 48%;
  --border: 140 14% 86%;
  --ring: 74 85% 55%;
  --radius: 0.75rem;
  --forest: 152 32% 9%;
  --lime: 74 85% 69%;
  --gold: 48 88% 52%;
  --forest-hex: #0E1F1A;
  --lime-hex: #D3F36B;
  --gold-hex: #F0C419;
  --ambient: #EEF2EE;
  --soft: #F7FAF6;
  --muted-text: #5A6B7D;
  --tab-bar-h: 64px;
}
```

## D.4 Fonts

| Context | Family | Weights |
|---------|--------|---------|
| Portal UI | **Plus Jakarta Sans** | 400–800 |
| Portal mono (IDs, OTP, badges) | **IBM Plex Mono** | 500–600 |
| Marketing body | **Inter** | 400–700 |
| Marketing display / labels / buttons | **Space Grotesk** | 400–700 |

Load (Google Fonts example):
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
```

## D.5 Type scale (portal practical)

| Element | Spec |
|---------|------|
| Page title (in dark hero) | `text-base sm:text-lg font-bold tracking-tight` white |
| Page subtitle | `text-xs font-medium text-white/65` |
| Section title | `13px` bold `#0E1F1A` |
| Section description | `11px` medium `#5A6B7D` |
| Table header | `11px` bold uppercase tracking-wide `#5A6B7D` |
| Stat value | `text-lg/xl` extrabold tracking-tight |
| Stat label | `11px` semibold `#5A6B7D` |
| Badge | `text-xs` medium mono uppercase |
| Field label | `10px` semibold `#5A6B7D` |

Portal body default: `16px` / weight `500` / `letter-spacing: 0.01em` / `line-height: 1.55` (16px inputs avoid iOS zoom).

## D.6 Radius & spacing

| Use | Radius |
|-----|--------|
| Global | `0.75rem` (12px) |
| Content sections | `0.625rem` (10px) |
| Portal primary buttons | `rounded-2xl` (16px) |
| Marketing CTAs | pill `999px` |
| Badges | `rounded-md` |
| Inputs (portal) | `rounded-lg` |
| Modals | `rounded-xl` |
| Auth card | `rounded-2xl` |

Spacing rhythm (portal): page gap `0.75–0.875rem`; section head pad ~`0.5–0.875rem`; main pad `0.5–1rem`; metrics gap `0.5–0.625rem`. **Prefer tight.**

Touch: min **44×44**; tab items `min-h 52px`; modal confirms `min-h 48px`.

## D.7 Icons
- **Lucide** (or equivalent outline set).
- Stroke **1.75** globally; sidebar icons size **18** / stroke **1.5**; stat icons **14**.
- Icon wells: `28×28` `rounded-md` with soft lime/gold/forest wash.

Choose metaphors from **this** product’s job. Ban leftover medical / logistics / receivables icons unless that is the product.

---

# E. Portable CSS recipes (framework-agnostic)

Use class names as-is or rename consistently. Values matter more than names.

## E.1 Portal page + section

```css
.portal-page {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
@media (min-width: 640px) {
  .portal-page { gap: 0.875rem; }
}

.portal-section {
  background: #fff;
  border: 1px solid rgba(14, 31, 26, 0.1);
  border-radius: 0.625rem;
  overflow: hidden;
}
.portal-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0.875rem;
  background: #f7faf6;
  border-bottom: 1px solid rgba(14, 31, 26, 0.08);
}
.portal-section__title {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #0e1f1a;
}
.portal-section__desc {
  font-size: 0.6875rem;
  font-weight: 500;
  color: #5a6b7d;
}
.portal-section__body--pad { padding: 0.75rem 0.875rem; }

.portal-callout {
  background: #f4fbe3;
  border: 1px solid rgba(211, 243, 107, 0.55);
  border-radius: 0.5rem;
  padding: 0.75rem 0.875rem;
  font-size: 0.75rem;
  color: #0e1f1a;
}
.portal-empty {
  border: 1px dashed rgba(14, 31, 26, 0.14);
  background: #f7faf6;
  border-radius: 0.5rem;
  padding: 1.5rem;
  text-align: center;
}
```

## E.2 Page hero (in-app title bar)

```css
.page-hero {
  border-radius: 0.5rem;
  padding: 0.625rem 0.75rem;
  background: #0e1f1a;
  border: 1px solid rgba(14, 31, 26, 0.2);
  box-shadow: none;
  color: #fff;
}
/* Lime tick: 4×16 capsule next to title */
.page-hero__tick {
  margin-top: 0.375rem;
  width: 0.25rem;
  height: 1rem;
  border-radius: 999px;
  background: #d3f36b;
  flex-shrink: 0;
}
```

## E.3 Fields + buttons

```css
.field-input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  background: #f7faf6;
  border: 1px solid rgba(14, 31, 26, 0.1);
  color: #0e1f1a;
  min-height: 2.5rem;
}
.field-input:focus {
  outline: none;
  border-color: rgba(211, 243, 107, 0.9);
  box-shadow: 0 0 0 2px rgba(211, 243, 107, 0.25);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.625rem 1.25rem;
  border-radius: 1rem; /* rounded-2xl */
  background: #0e1f1a;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  border: none;
  transition: background 0.15s, transform 0.1s;
}
.btn-primary:hover { background: #1a3a2e; }
.btn-primary:active { transform: scale(0.985); }
.btn-primary:disabled { opacity: 0.5; }

.btn-action-chip {
  background: #d3f36b;
  color: #0e1f1a;
  font-weight: 700;
  border-radius: 0.5rem;
  padding: 0.35rem 0.65rem;
  font-size: 0.6875rem;
}
```

## E.4 Marketing pill CTAs (with circular node)

```css
.btn {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: "Space Grotesk", sans-serif;
  font-weight: 600;
  font-size: 15px;
  padding: 14px 22px;
  border-radius: 999px;
  border: 1.5px solid transparent;
  transition: 0.18s ease;
}
.btn .node {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  display: grid;
  place-items: center;
}
.btn-lime { background: #d3f36b; color: #0e1f1a; }
.btn-lime .node { background: #0e1f1a; color: #d3f36b; }
.btn-lime:hover { background: #c8f14a; transform: translateY(-1px); }
.btn-dark { background: #0e1f1a; color: #fff; }
.btn-dark .node { background: #d3f36b; color: #0e1f1a; }
.btn-dark:hover { background: #183028; transform: translateY(-1px); }
```

## E.5 Sidebar active + content canvas

```css
.sidebar {
  background: #0e1f1a;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 1rem;
  box-shadow: 0 8px 28px rgba(8, 20, 16, 0.35);
}
.sidebar-nav-link {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 40px;
  padding: 0.55rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: rgba(232, 240, 234, 0.72);
  transition: 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.sidebar-nav-link:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #f3faf5;
}
.sidebar-nav-link.is-active {
  background: #d3f36b;
  color: #0e1f1a;
  font-weight: 600;
}

.content-canvas {
  background: #fff;
  border: 1px solid rgba(14, 31, 26, 0.08);
  border-radius: 0.75rem;
  min-height: 100%;
}
.portal-shell { background: #eef2ee; min-height: 100dvh; }
```

## E.6 Hero photo shade (marketing + auth) — copy exact alphas

```css
.hero-shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      105deg,
      rgba(10, 23, 18, 0.92) 0%,
      rgba(10, 23, 18, 0.72) 42%,
      rgba(10, 23, 18, 0.35) 68%,
      rgba(10, 23, 18, 0.55) 100%
    ),
    linear-gradient(
      0deg,
      rgba(10, 23, 18, 0.75) 0%,
      transparent 45%
    );
}
/* Auth variant (slightly darker left): */
.auth-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    105deg,
    rgba(8, 18, 15, 0.94) 0%,
    rgba(14, 31, 26, 0.82) 42%,
    rgba(14, 31, 26, 0.4) 68%,
    rgba(14, 31, 26, 0.62) 100%
  );
}
```

Portal backdrop photo whisper: `opacity: 0.12` under solid `#EEF2EE` veil — never put tables on a busy photo.

## E.7 Signature cuts (marketing)

```css
.mk-slash {
  height: 64px;
  background: #0e1f1a;
  clip-path: polygon(0 40%, 100% 0, 100% 100%, 0 100%);
  margin-top: -1px;
}
.cta-band {
  background:
    radial-gradient(ellipse 60% 80% at 10% 120%, rgba(14, 31, 26, 0.08), transparent 50%),
    #d3f36b;
  clip-path: polygon(0 8%, 100% 0, 100% 100%, 0 100%);
  margin-top: -8px;
  padding: clamp(64px, 8vw, 96px) 0;
}
/* Hard lime plate behind marketing photos (signature — not a soft drop) */
.photo-plate-light {
  border-radius: 0 48px 0 48px;
  box-shadow: 28px 28px 0 rgba(211, 243, 107, 0.35);
}
.photo-plate-dark {
  border-radius: 48px 0 48px 0;
  box-shadow: 28px 28px 0 rgba(211, 243, 107, 0.22);
}
```

## E.8 Shadow catalog (rare — do not invent more)

| Surface | Shadow |
|---------|--------|
| Portal panels / page-hero / tables | **none** |
| Nav dropdown | `0 18px 44px rgba(14,31,26,0.14)` |
| Sidebar | `0 8px 28px rgba(8,20,16,0.35)` |
| Auth login card | `0 24px 64px rgba(0,0,0,0.35)` |
| Photo plate | hard offset `28px 28px 0` lime alpha (above) |
| Field focus | `0 0 0 2px rgba(211,243,107,0.25)` |

---

# F. Component recipes (JSX-shaped; adapt to any framework)

## F.1 Canonical portal page

```tsx
<div className="portal-page animate-fade-in">
  <PageHeader title="…" subtitle="…" actions={…} />
  {/* optional */}
  <div className="portal-callout">Tip or policy note</div>
  <div className="portal-metrics">{/* StatCards */}</div>
  <section className="portal-section">
    <header className="portal-section__head">
      <div>
        <h2 className="portal-section__title">…</h2>
        <p className="portal-section__desc">…</p>
      </div>
    </header>
    <div className="portal-section__body--pad">{/* form */}</div>
    {/* OR flush DataTable with no pad */}
  </section>
</div>
```

## F.2 PageHeader

```tsx
<div className="page-hero flex … justify-between">
  <div className="flex items-start gap-2.5">
    <span className="page-hero__tick" aria-hidden />
    <div>
      <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">{title}</h1>
      {subtitle && <p className="text-xs font-medium text-white/65">{subtitle}</p>}
    </div>
  </div>
  {actions}
</div>
```

## F.3 StatCard

- White surface, **2px left accent bar** (lime | gold | forest | red).
- Label `11px` muted; value extrabold; icon in `28×28` soft well.
- **No drop shadow.**

## F.4 StatusBadge

- Soft pastel pill, **mono uppercase**, `rounded-md px-2 py-0.5 text-xs`.
- Map: success → mint wash; pending → gold wash; danger → red-50; neutral → gray-100.
- Prefer semantic mapping over inventing new neon colors.

## F.5 DataTable

- Desktop: real table in white surface; row hover `#F7FAF6`.
- Mobile: **stacked cards** (primary field emphasized; rest in 2-col grid) — do not force sideways full-table scroll.
- Empty: centered muted text or dashed `.portal-empty`.

## F.6 Confirmation / OTP modal

- Mobile: bottom sheet (`items-end`), drag hint bar.
- Desktop: centered `max-w-md`.
- Scrim: `bg-slate-900/40` (+ light blur OK on scrim only).
- Irreversible accept: OTP mono `tracking-widest` + Request OTP + confirm.
- Lock body scroll while open.

## F.7 Underline tabs (portal multi-view)

```
flex border-b border-[#0E1F1A]/10
button: px-3 py-2 text-xs font-bold border-b-2
  active → border-[#0E1F1A] text-[#0E1F1A]
  idle   → border-transparent text-[#5A6B7D]
```

Different language from marketing **lime pills**.

## F.8 Detail tiles

```
rounded-md bg-[#f7faf6] border border-[#0E1F1A]/6 p-2
  label: text-[10px] font-semibold text-[#5A6B7D]
  value: font-medium or font-mono font-bold text-[#0E1F1A]
```

## F.9 Inbox / work-queue pattern (high reuse)

1. Dense rows in `.portal-section` (not marketing card grids).
2. Row: mono ID · party/name · amount mono · status badge · actions.
3. Expand or modal for confirm.
4. Critical accept → OTP.
5. Decline → reason required.
6. Metadata at `11–12px`.

---

# G. Build these screens (this is the part the last port skipped)

Read this section before painting. The grammar is a **composition**, not a green background.

## G.0 What a failed port looks like

Reject the page and rebuild it if any of these are true:

| What shipped | Why it fails |
|---|---|
| A solid dark green field with a headline on the left and a flat drawing on the right | The hero is a photograph. The drawing is decoration, not the picture. |
| A cartoon stall, house, chart, or geometric “scene” as the only visual | Illustrations may appear later, small, in a section. They never replace the hero photo. |
| Huge empty dark areas with a few dots or a thin line | Empty forest is not a layout. Type, rule, and photo fill the first viewport. |
| A nav that is only a home icon, a word, and one circle button | The public nav is a real bar: mark, wordmark, 3–5 links, one pill CTA. |
| Sign-in as a list of named people (“Members”, “Buyers”) with no password | Sign-in is a form. Accounts are credentials, not a picker. |
| A white sheet stuck to the right edge over an empty dark left half | The photograph covers the **entire** viewport. The card floats on the right third. The left third carries the brand line on top of the shaded photo. |
| Inner pages that are the same dark hero again, or a stack of identical white cards | Each inner page opens with a shorter photo header, then light panels that alternate with a real photograph. |

## G.1 Homepage — build in this order

The first screen is `100dvh`, edge to edge, nothing inset.

**Layer 1 — photograph.** One real photo of this product’s world (a market floor, a workshop, a counter, a street of shops — whatever the worksheet says). `object-fit: cover`, focal point about 30% from the top. Slow Ken Burns scale from about `1.06` toward `1.1` over ~22s. No illustration in this layer.

**Layer 2 — shade, exactly:**

```css
background:
  linear-gradient(105deg,
    rgba(10, 23, 18, 0.92) 0%,
    rgba(10, 23, 18, 0.72) 42%,
    rgba(10, 23, 18, 0.35) 68%,
    rgba(10, 23, 18, 0.55) 100%),
  linear-gradient(to top, rgba(10, 23, 18, 0.75) 0%, transparent 45%);
```

The left side stays dark enough to read type. The right side lets the photograph show through. If you cannot see the photo on the right half, the shade is too heavy. If the headline is hard to read, the shade is too light.

**Layer 3 — type, bottom-left, inside a centered container.** Vertical alignment is `flex-end`, with padding roughly `88–140px` on top (room for the nav) and `40–72px` on the bottom. Do not center the headline in the middle of the screen.

Stack, and only this stack:

1. Product name in Space Grotesk, uppercase, tracking `0.22em`, color `#D3F36B`, about 14–18px.
2. A lime rule, `72×3` px, that grows from the left.
3. Headline in Space Grotesk, color `#F3FAF5`, size `clamp(32px, 6.2vw, 92px)`, line-height `1.05`, **max-width 11 characters**. Two short lines. Not a sentence.
4. One supporting sentence, max-width `38ch`, about 15–19px, white at 78% opacity.
5. Two buttons in a row, 14px gap:
   - Primary: lime fill `#D3F36B`, forest text, pill, with a small circular forest node holding an arrow.
   - Secondary: transparent, white hairline border, white text, same node.

**Nav over the hero.** Fixed, about 72–84px tall, transparent on the first screen. Contents left to right: rounded forest mark tile, wordmark in white, then links (this product’s sections — not “Home” alone), then one lime pill (“Enter” / “Sign in” / the product’s own verb). On scroll of ~180px the bar fades to white, links turn forest, and a light shadow appears. Mobile: the same bar plus a menu button; the menu is a full-screen forest sheet, not a tiny dropdown.

**Then the rest of the homepage, in this order. Do not stop after the hero.**

1. **Problem band** on `#F3FAF5`. Two columns, aligned to the bottom. Left: small uppercase label, then a headline at most 11 characters wide, up to ~58px. Right: two short paragraphs with a 3px lime border on their left. A huge faint word or number (this product’s unit — days, lots, members) sits behind the band at ~5% forest, cropped by the section. No cards.
2. **How it works** on forest `#0E1F1A`. Label in lime, white headline. Then **four steps in one row**, not cards. Each step is a 56px lime disc with `01`–`04` in forest, a white title, and a muted sentence under 28 characters wide. A 1px lime line runs through the discs. On small screens the row stacks.
3. **Who it is for.** White page. A short intro (label + headline). Then full-bleed ribbons, each at least ~340px tall, split ~48/52. One half is a real photograph (`object-fit: cover`). The other half is copy: a mono index (`01 — Role`), a ~32px headline, one paragraph, a text link with the arrow node. Alternate which side the photo is on. Three ribbons is the right count. The photos are specific (a person at the work, a place, a material), not another illustration.
4. **Close band.** Forest or near-white band, one headline, one sentence, two buttons (forest pill and a ghost pill). Then a real footer: mark, four columns of links, a quiet legal line. Not a single lonely circle.

## G.2 Sign-in — build in this order

The page is `100dvh` and does not scroll on desktop.

**Full-bleed photograph** of the same world as the homepage, tighter crop, `object-position: center 30%`. Shade:

```css
background: linear-gradient(105deg,
  rgba(8, 18, 15, 0.94) 0%,
  rgba(14, 31, 26, 0.82) 42%,
  rgba(14, 31, 26, 0.40) 68%,
  rgba(14, 31, 26, 0.62) 100%);
```

**Left half, on top of the photo** (hidden on small screens except the mark):

- Top: mark + wordmark, linking home.
- Middle: lime uppercase label “Secure access” (tracking ~0.18em). Then the product’s one-line promise in white, `clamp(1.5rem, 2.8vh, 2.75rem)`, max-width ~16ch. Then one sentence in white at 75%. Then one line with a small lime shield icon: who issues accounts.
- Bottom: a quiet copyright line at 35% white.

**Right half:** one white card, `max-width: 400px`, `border-radius: 1rem`, padding 28px, shadow `0 24px 64px rgba(0,0,0,0.35)`, vertically centered. The card is a **form**, never a list of users.

Card contents, top to bottom:

1. Title “Sign in” in Space Grotesk, ~20px, forest, extrabold. Subtitle in 12px muted: “Organisation access” rewritten for this product (one line). “Home” as a text link on the right of that row.
2. Label “Work email” (11px, bold, `#3D4F5C`). Input 44px tall, white, border `#D8E0DA`, radius 8px, forest text. Placeholder is a real address pattern for this product.
3. Label “Password” on the left, “Forgot password?” as a forest text button on the right. Password input with an eye toggle inside the right edge.
4. Error: red-50 fill, red-200 border, 12px red-700 text. Success/info: `#F4FBE3` fill, forest text.
5. Submit: full width, 46px, forest `#0E1F1A`, white bold label, a 24px lime chip on the right with a small icon. Hover `#1A3A2E`.

**Other modes of the same card. Do not make new pages for these.**

- **Forgot password:** same card, title changes, only the email field, button “Send reset code”.
- **Enter code:** one numeric field, “Continue”, and “Back”.
- **Reset password:** code, new password, confirm password. Minimum 12 characters. Mismatch is an inline error. Success returns to Sign in.

There is no screen that says the people are fictional or that there is no password. If the product truly has a demo picker, put it **under** the form as three small text links, never as the page.

On viewports under `1024px`: hide the left essay, keep the photo and shade, and center the same card. The mark stays at the top.

## G.3 Pages inside the marketing site

Every public page uses the same nav and the same footer. Do not restyle each route from scratch.

**Inner hero** (Solutions, About, Security, a directory landing): the same photo + shade stack as the homepage, but the section is `min(70vh, 640px)`, not a second full screen. Brand label, lime rule, headline up to ~16 characters wide at `clamp(36px, 5.5vw, 68px)`, one sub line, and text jumps to the sections on the page (`#suppliers` style), not a row of cards.

**Then alternating panels.** Each panel is one job:

- A mist panel (`#F3FAF5`): label, headline, a numbered tick list (lime or forest dots, not emoji), one button, and a photograph on the other half with a slight lime offset plate (28px).
- A forest panel: the photograph and the copy swap sides. Button on forest is the lime pill.
- A paper panel: white, copy and photo swap back.

Three panels is enough. A directory (the list of businesses, members, or lots) is **not** the homepage and **not** the sign-in card. It is its own page: inner photo hero, then a white section with search, filters, and rows (name, place, one fact, a text link). Rows are hairline-separated, not a pile of equal grey cards.

**Contact** is a two-column paper section: the form on the left (same field style as sign-in), a short address/expectation column on the right. Submit is a forest pill.

**FAQ** is a single paper column, questions as rows that open. No accordion made of heavy cards.

## G.4 App pages (after sign-in)

Once someone is in, drop the marketing scale. The shell is a forest sidebar (mark, role, links; the active link is a lime chip) and a white canvas on `#EEF2EE`.

Every app page starts with a forest page bar: a 4×16 lime tick, the page title, one subtitle. Then sections, not a dashboard of random cards.

| Page | What to build |
|---|---|
| Home / dashboard | Page bar, then 3 or 4 stat tiles (forest number, muted label, a left accent). Under that, one main list and one side column. |
| Directory / registry | Page bar, a search field and one or two filters, then a table. Headers are 11px uppercase muted on `#F7FAF6`. IDs are mono. On a phone the table becomes stacked rows. |
| Detail | Page bar with a status pill, a short lifecycle, a 2-column grid of fact tiles, then the actions. |
| Inbox / queue | Dense rows: mono id, name, amount, status pill, one action. Confirming something irreversible opens a small dialog and asks for a code. |
| Settings | Page bar and two columns of quiet panels. Tabs are underlines, not pills. |

Portal submit buttons are forest with white text. Lime inside the app means “you are here” or “selected”, not the submit button.

## G.5 Check the three screens before you stop

Open the homepage, the sign-in page, and one inner page at a desktop width and at 390px.

- Homepage: you can name the industry from the **photograph**, not from a drawing. Headline is bottom-left, about 11 characters wide, with a lime rule above it. A second button sits beside the lime pill. Scrolling reveals a problem band, four numbered steps, and photo ribbons.
- Sign-in: the photo covers the window. The white card contains email, password, forgot-password, and a forest submit. There is no list of people.
- Inner page: shorter photo header, then at least two panels that alternate copy and a real photo.
- Nothing on these three screens is a flat SVG standing in for the photography.

The short names for those same screens: marketing home is hero → problem → four steps → photo ribbons → close band. Sign-in is shaded photo, brand essay on the left, one form card on the right. App pages are page bar plus the table in G.4.

---

# H. Identity (invent — do not photocopy IOUX)

## H.1 Logo pattern (frame vs glyph)

**Reuse the frame:** forest rounded tile (`rx ≈ 8–12`) + light glyph + optional small lime accent node.  
**Invent the glyph:** monogram / object / metaphor of *this* product.  
**Never paste** IOUX’s U path or lime-node-as-logo from IOUX assets.

Ship the **same** mark in: favicon, marketing nav, auth, portal sidebar, PDF header, OG image.

## H.2 Photography

| Surface | Job |
|---------|-----|
| Marketing hero | World of the work, readable under forest shade |
| Auth | Same world, tighter crop |
| Portal whisper | ~12% opacity under `#EEF2EE` veil |
| Ribbons | Specific on-domain beats |

Stack always: media → forest shade → optional grain ~14% → content.  
Never put white/lime body text on an unshaded photo.

## H.3 Copy voice
- Short, concrete, calm.
- Section = one headline + one supporting sentence.
- Empty states: what happened + what to do next.
- Ban leftover words from the source product (“receivable”, “SPV”, “IOU”, “pharmacy”) unless true here.

## H.4 Real failure modes (from prior ports)
1. Shipped IOUX’s U because it was in a template component.
2. Kept clinical/warehouse stock on a non-matching product.
3. Made a generic file glyph “to avoid the U” — still not the product.
4. Oscillated marks instead of locking one.
5. Changed colors “to be original” and lost the grammar — user asked for grammar + *their* soul, not a new palette.
6. Painted the page forest and put a flat drawing (a stall, a house, a chart) where the photograph goes. The hero never got a real picture or the 105° shade.
7. Built sign-in as a directory of named people on a white sheet, with an empty dark panel beside it, and no email or password fields.
8. Stopped after one viewport. The homepage has no problem band, no numbered steps, and no photo ribbons. Inner pages repeat the same dark screen.

---

# I. Motion

| Name | Recipe |
|------|--------|
| Page enter | fade + translateY 10→0, ~350ms ease-out |
| Soft rise | ~550ms `cubic-bezier(0.22, 1, 0.36, 1)` |
| Button press | `scale(0.985)` |
| Marketing reveal | scroll-triggered rise Y 28→0, ~700ms; stagger 80ms |
| Ken Burns | slow scale ~1→1.04 over ~18–22s on hero media |
| Marketing CTA hover | `translateY(-1px)` |
| Hero lime rule | scaleX 0→1 from left ~1s delayed |

Always gate decorative motion behind `prefers-reduced-motion: reduce`.

---

# J. Accessibility & mobile

- `viewport-fit=cover`; theme-color `#0E1F1A`.
- Aria-labels on icon-only controls.
- Visible lime-tinted focus rings — never remove outline without replacement.
- Contrast: white on forest; forest on lime; avoid lime body text on white.
- Safe-area padding on mobile chrome.
- Hide scrollbars visually if desired, but keep scroll working.

---

# K. What NOT to do

**Generic AI UI**
- Purple/indigo gradient kits; glassmorphism stacks; neon glows
- Inter-only + purple buttons
- Cream + terracotta + display serif broadsheet
- Pill spam, emoji bullets, sticker badges on heroes
- Oversized card dashboards as the first marketing viewport
- Heavy multi-shadow elevation systems

**Source-product leakage**
- IOUX/Uzima U-mark on a renamed product
- Wrong-domain stock photos
- Source IA/labels/jargon on an unrelated product
- “We kept the theme” as excuse for mismatched imagery

---

# L. Implementation checklist

### Phase 0 — Domain
- [ ] Product world worksheet filled
- [ ] New mark designed; IOUX U banned from repo
- [ ] Photo ban-list written

### Phase A — Foundation
- [ ] Fonts installed
- [ ] Tokens + Tailwind/CSS variables
- [ ] Portal + marketing CSS recipes
- [ ] Domain-correct photos + shade stacks

### Phase B — Shell
- [ ] Ambient portal shell, forest sidebar, mobile top + tab bar, white content canvas
- [ ] Active nav = lime chip on forest
- [ ] PageHeader = forest bar + 4×16 lime tick
- [ ] Nav labels match **new** IA

### Phase C — Primitives
- [ ] StatCard, StatusBadge, DataTable (mobile cards), Modal, EmptyState
- [ ] Field: 10px muted label + soft-fill input + lime focus
- [ ] Underline tabs

### Phase D — Pages
- [ ] Every app page uses portal-page + PageHeader + sections
- [ ] Homepage matches G.1: photo, shade, bottom-left type, problem band, four steps, ribbons
- [ ] Sign-in matches G.2: full-bleed photo, left brand line, one white form card
- [ ] An inner page matches G.3: short photo header, then alternating photo panels
- [ ] Marketing hero obeys budget; no cards, no cartoon, no member list on the hero
- [ ] Inboxes dense; OTP on irreversible accepts

### Phase E — Polish
- [ ] fade-in; reduced-motion guards
- [ ] Toasts for success/error
- [ ] Favicon/OG/PDF mark match

### Phase F — Blocking QA
- [ ] No IOUX U anywhere
- [ ] Photos match domain and read under shade
- [ ] Forest/lime/gold roles intact (lime ≠ gold)
- [ ] Portal primary CTA is forest, not lime
- [ ] Stranger test: industry guess from hero+mark is correct
- [ ] Screenshot: marketing hero + one dense portal page

---

# M. Quick reference card

```
Forest:  #0E1F1A
Hover:   #1A3A2E
Lime:    #D3F36B
Mint:    #F4FBE3
Gold:    #F0C419
GoldBg:  #FFF8E0
Ambient: #EEF2EE
Soft:    #F7FAF6
Muted:   #5A6B7D
White:   #FFFFFF

Font portal:  Plus Jakarta Sans
Font display: Space Grotesk
Font body mk: Inter
Font mono:    IBM Plex Mono

CTA portal: forest / white / rounded-2xl
Active nav: lime / forest
Pending:    gold wash
OK:         mint wash
Icons:      Lucide ~1.75 stroke
Motion:     fade-in 350ms; ease (0.22,1,0.36,1)
Hero shade: 105deg forest alphas 0.92→0.72→0.35→0.55
Photo plate: 28px 28px 0 lime hard offset
```

---

# N. Mapping IOUX concepts → any product

| IOUX example | Generic pattern to keep |
|--------------|------------------------|
| Offers / Opt-in / Consent inboxes | Work queue: dense rows + confirm modal + OTP for irreversible |
| IOU registry | Searchable directory + mono public IDs |
| Assignments trail | Post-accept ownership / lifecycle detail |
| Escrow legs | Multi-step money/event recording with explicit honesty (“records event, doesn’t pay bank”) |
| Packaging | Bundle → status pipeline with clear states |
| SPV / Buyer / Supplier portals | Role-based shells sharing one grammar, different IA |
| Page-hero lime tick | In-app “you are here” title chrome |
| Marketing `.mk-flow` discs | Numbered how-it-works on forest band |

Rebuild **your** nouns into these **patterns**. Do not paste IOUX nouns.

---

*End of share pack. If you also have `IOUX_UIUX_DESIGN_SYSTEM.md`, use it for extra measurement fidelity (nav 84px, scroll fade 180px, exact clip-paths). If you only have this pack, you have enough to ship a faithful port.*
