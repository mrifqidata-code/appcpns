# KisiCPNS Design System (`DESIGN.md`)

**Design Read:** SKD CPNS exam preparation web & mobile app for Indonesian civil service candidates, in a calm-editorial yet structured EdTech workspace style, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.

## Dials
- **ENERGY: 2 (Balanced)** — Confident hierarchy with clear focal points, never noisy or sterile.
- **RHYTHM: 2 (Consistent with intentional breaks)** — Split focal hero/dashboard, wide passing-grade tracker, compact action strip, and scannable topic lists.
- **MOTION: 1 (Hover & tap states only)** — Crisp 120ms background/border feedback; zero endless loops; respects `prefers-reduced-motion`.

## Color Palette (2 Core + 1 Deliberate Accent + Neutrals)
- **Canvas (`--bg`)**: `#F6F8FC` (Light) / `#0B1120` (Dark)
- **Surface (`--permukaan`)**: `#FFFFFF` (Light) / `#111827` (Dark)
- **Core 1 — Primary Royal Cobalt (`--brand`)**: `#1E40AF` (Light) / `#60A5FA` (Dark text/links) & `#2563EB` (`--brand-tombol` white-text buttons in Dark Mode for >= 4.5:1 WCAG AA contrast)
- **Core 2 — Slate Ink (`--fg` / `--muted`)**: `#0F172A` & `#475569` (Light) / `#F1F5F9` & `#CBD5E1` (Dark)
- **Deliberate Accent — Prestige Amber (`--aksen`)**: `#B45309` / `#F59E0B` — reserved strictly for Streak and Pro tier highlights.
- **Semantic States**: Success `#047857` (Light) / `#34D399` (Dark); Danger `#B91C1C` (Light) / `#F87171` (Dark).

## Typography
- **Heading & UI Font**: `Plus Jakarta Sans` (warm Indonesian EdTech character for headings, brand, navigation, buttons, and filter pills), loaded as a variable font via `next/font/google`.
- **Body & Exam Font**: `Inter` (high legibility for long TWK/TKP passages, options A–E, explanations, and `tabular-nums` alignment for timers, scores, and TIU sequences), loaded as a variable font via `next/font/google`.
- **No wide-tracked uppercase boilerplate**: Eyebrows and labels stay sentence/title-case or natural short labels.

## Radius & Elevation Discipline
- **Section / Primary Cards**: `16px` radius, flat `1px` hairline border (`#E2E8F0` / `#1F2937`), no nested bordered card stacks.
- **Controls & Inputs**: `12px` radius (`cursor: pointer` on all enabled controls, visible `3px` amber focus ring).
- **Filter Pills & Status Tags**: `999px` radius.
- **Elevation**: Flat by default; subtle elevation shadow reserved strictly for the single active focal card (`kartu.aktif`), modals, and fixed bottom navigation.

## Layout Architecture
- **Desktop (`>= 960px`)**: Left navigation rail (`236px` fixed, grouped destinations with active indicator) + fluid workspace (`max-width: 960px`) for signed-in app screens; hidden automatically in CAT exam, `/masuk`, and `/admin`.
- **Mobile (`< 960px`)**: Single-column `padding: 20px 16px 88px` + 5-tab fixed Bottom Navigation bar with active top bar indicator.
