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
**Public:** `/` (landing) · `/products` · `/locations` · `/pricing` · `/api-docs` · `/docs` · `/faq` · `/login` · `/register`
**User console:** `/dashboard` (overview) · `/dashboard/proxies` (My Proxies) · `/dashboard/generator` (Proxy Generator) · `/dashboard/redeem` (CDK) · `/dashboard/orders` (CDK History) · `/dashboard/traffic` (Usage) · `/dashboard/credentials` (API Keys) · `/dashboard/invite` (Referral) · `/dashboard/settings` (Account Security)
**Admin:** `/admin` (stats) · `/admin/users` · `/admin/cdk` · `/admin/nodes` · `/admin/shops` · `/admin/traffic` · `/admin/bot` · `/admin/settings`

## 10. Telegram Bot Widget
Floating bottom-right action button → expands to a small chat window (draggable-free, fixed). Bot token / welcome message / default placement are admin-configurable from `/admin/bot`.

## 11. Interaction States (Loading / Empty / Error / Disabled)

Every data-driven surface must implement all four states explicitly. No screen is allowed to ship without them.

### Loading
- **Skeleton**: shimmer-free bone blocks (`bg-muted/40 animate-pulse`) shaped to match final content. Tables use row skeletons; cards use `h-4 w-2/3` blocks.
- **Spinner**: 16px lucide `Loader2` with `animate-spin` for inline actions (copy, generate, redeem). Never block full screen.
- **Latency rule**: actions < 200ms show no indicator; 200ms–1s show inline spinner; > 1s show skeleton/disabled button with `Processing…`.
- **Disabled-during-load**: primary action buttons set `disabled` + swap label to `Processing…` to prevent double submit (critical for CDK redeem).

### Empty
- Centered icon (lucide, 32px, `text-muted-foreground`) + headline + helper line + primary CTA.
- Examples: no proxies → "Extract your first proxy" → `/dashboard/generator`; no CDK history → "Redeem a CDK" → `/dashboard/redeem`.
- Never render a bare empty table.

### Error
- Inline error card (`border-destructive/30 bg-destructive/5`) with message + `Retry` button.
- Network errors auto-retry up to 2× with backoff, then surface error.
- Form errors: red helper text below field + `aria-invalid` + focus ring.
- Toast (`sonner`) for non-blocking action errors (copy failed, generate failed).

### Disabled
- `disabled` buttons: `opacity-50 cursor-not-allowed`, no hover, no focus glow.
- Offline nodes: "Extract proxy" disabled with `Tooltip` "Node is offline".
- Store disabled: all "Buy CDK" buttons disabled with Tooltip "Store temporarily unavailable".
- Quota exhausted: generate/redeem disabled with inline banner.

## 12. Accessibility
- **Contrast**: AA minimum (4.5:1 body, 3:1 large text). `muted-foreground` verified against `background`.
- **Focus**: visible `ring-2 ring-ring ring-offset-2 ring-offset-background`; never `outline-none` without replacement.
- **Keyboard**: all interactive elements reachable via Tab; Dropdown/Dialog/Popover use Radix focus trap; `Esc` closes overlays.
- **Touch target**: ≥ 40×40px on mobile (nav items, table row actions expand on small screens).
- **ARIA**: `aria-label` on icon-only buttons; `aria-busy` on loading regions; `aria-invalid` + `aria-describedby` on form errors.
- **Reduced motion**: `prefers-reduced-motion` disables all Framer Motion reveals (see globals.css) and pulse rings.

## 13. Verification
`npm run lint` · `npm run typecheck` · `npm run build`. Respect reduced-motion, keyboard nav, visible focus, and AA contrast.
