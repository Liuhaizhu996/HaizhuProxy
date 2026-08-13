# HaizhuProxy — Design System (DESIGN.md)

> A premium proxy-distribution platform. Visual thesis: **"Network Operations Center"** — a dark, instrumented control-room aesthetic where the product *is* live infrastructure.

## 1. Design Brief
- **Product type:** Proxy IP distribution SaaS (CDK redemption + node management + traffic metering).
- **Audience:** Developers, data-collection engineers, growth/marketing teams, resellers.
- **Primary task:** Buy CDK from an external shop → redeem in console for traffic/node balance → extract proxies by country → monitor usage.
- **Secondary tasks:** Admin imports nodes, generates CDKs, monitors per-user traffic/balance, configures shop URLs and the Telegram support bot.
- **Platform:** Web, responsive (desktop-first console, mobile-friendly marketing).
- **Accessibility:** WCAG AA contrast, visible focus, keyboard-operable, `prefers-reduced-motion` respected.

## 2. Visual Thesis
One dominant idea: **a live network dashboard, not a marketing brochure.** Every surface should feel like it is reporting real-time state. Decoration is constrained; data and status lead.

- **Anti-patterns avoided:** generic indigo→purple AI gradients, excessive glassmorphism, floating decorative cards, animation on every element, uniform rounded rectangles.
- **Differentiation:** emerald = "node online / active" signal, amber = "traffic / bandwidth" signal. These map semantically to the product, so color carries meaning rather than decoration.

## 3. Color Tokens
| Role | HSL | Use |
|---|---|---|
| background | `165 30% 5%` | App base, near-black cool-green tint |
| card | `162 26% 7%` | Elevated surfaces |
| popover | `162 28% 6%` | Overlays, menus |
| primary | `158 84% 46%` | Emerald — primary CTA, "online", key data |
| traffic | `38 92% 50%` | Amber — bandwidth/traffic meters |
| warning | `38 92% 50%` | Alerts, expiring balances |
| destructive | `0 72% 52%` | Errors, revoke, delete |
| success | `142 72% 45%` | Confirmed states |
| muted-foreground | `152 12% 62%` | Secondary text |
| border | `158 20% 16%` | Hairline dividers |

## 4. Typography
- **Sans (UI/body):** Inter — geometric, neutral, legible at small sizes for dense tables.
- **Mono (data/code):** JetBrains Mono — IPs, ports, CDK codes, stats, code samples. Distinguishes technical data from prose.
- Scale: `text-xs` (mono labels) → `text-sm` (body) → `base` → `lg` → `display` (hero). Hero uses tight tracking (`-0.02em`).

## 5. Spacing, Radius, Elevation
- **Density:** compact. Console uses `gap-4`/`py-3`; marketing uses `gap-8`/`py-20`.
- **Radius:** single scale via `--radius: 0.75rem`. Cards `rounded-xl`, inputs `rounded-lg`, pills `rounded-full`.
- **Elevation:** 3 levels only — flat (default), hairline border (cards), glow (primary CTAs + live status dots). No soft drop-shadows except on popovers/menus.

## 6. Components
Built as shadcn-style accessible primitives (Radix + Tailwind): Button, Card, Input, Label, Badge, Dialog, Table, Tabs, Select, Switch, Progress, Tooltip, DropdownMenu, Avatar, Separator, Checkbox, Popover.

## 7. Motion Plan (restrained)
- **Hero:** one masked reveal of headline + ambient world-grid fade. Bounded.
- **Section entrance:** single `fade-up` on scroll into view, staggered by index, bounded total.
- **Micro-interaction:** CSS-only hover/press on buttons, copy-to-clipboard, live "online" pulse-ring on node status dots.
- **Ambient:** optional low-contrast grid/aurora behind hero only; disabled under reduced-motion.
- Motion stops when content leaves viewport. No continuous looping animation on text.

## 8. Iconography
`lucide-react`. Country flags via `flagcdn.com` (image) for node country lists.

## 9. Page Architecture
**Public:** `/` (landing) · `/pricing` · `/login` · `/register` · `/docs`(later)
**User console:** `/dashboard` (overview) · `/nodes` · `/redeem` (CDK) · `/traffic` · `/credentials` (API) · `/invite` · `/settings`
**Admin:** `/admin` (stats) · `/admin/users` · `/admin/cdk` · `/admin/nodes` · `/admin/shops` · `/admin/traffic` · `/admin/bot` · `/admin/settings`

## 10. Telegram Bot Widget
Floating bottom-right action button → expands to a small chat window (draggable-free, fixed). Bot token / welcome message / default placement are admin-configurable from `/admin/bot`.

## 11. Verification
`pnpm lint` · `pnpm typecheck` · `pnpm build`. Respect reduced-motion, keyboard nav, visible focus, and AA contrast.
