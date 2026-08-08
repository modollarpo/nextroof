# nextroof Design Language System (NDLS)
## Complete Enterprise UI/UX Architecture
**Version:** 1.0  
**Basis:** nextroof Autonomous UI/UX Design Meta-Prompt  
**Scope:** Web (PWA) · iOS · Android · All ten user roles  
**Classification:** Design Intelligence Document — No Code

---

# SECTION 1: DESIGN PHILOSOPHY

## 1.1 The Governing Statement

nextroof exists at the intersection of two truths that usually contradict each other: the emotional intimacy of home, and the cold precision of financial contracts. The design system must hold both truths simultaneously. It must feel safe enough for a tenant sharing bank statements for the first time, and fast enough for an agent running fifteen viewings on a Tuesday.

Every decision in this system is anchored to a single test: does this make the most important task for this user, in this context, easier to complete correctly? Not easier to use in the abstract. Easier to complete correctly — which includes understanding what happened, trusting that it happened, and knowing what to do next.

## 1.2 The Five Pillars as Decision Filters

The five design pillars are not values to aspire to. They are ranked filters for resolving conflict.

When clarity and speed are in tension — clarity wins. A faster flow that leaves the user uncertain about what happened is not faster in any real sense; it generates a support ticket, a second login, a call to an agent. Clarity is always upstream of speed.

When trust and aesthetics are in tension — trust wins. A more beautiful confirmation screen that looks ambiguous is a liability in a platform handling tenancy agreements and rent payments. The design must feel as competent as it is.

When accessibility and visual elegance are in tension — accessibility wins, always. Elegance that excludes users is not elegant. It is negligent.

When information density and cognitive load are in tension — the user's primary goal decides. Dense data is correct on a landlord's portfolio screen (they need it). Dense data is hostile on a tenant's payment screen (they need calm).

When mobile constraints and feature completeness are in tension — mobile constraints win. Design the mobile flow first, completely. If a feature cannot be expressed clearly on 390px, it is not mobile-ready. Ship it as desktop-only, clearly.

## 1.3 Emotional Register by Role

The design system does not have one emotional register. It has six, calibrated to the emotional state of the user arriving at the platform.

**Tenant register: calm and reassuring.** Off-white surfaces, generous spacing, large touch targets, minimal colour, clear typography. No urgency cues except when something genuinely is urgent. When something is urgent (rent overdue, maintenance emergency), the urgency is communicated precisely and once — not repeated across multiple elements on the page.

**Agent register: fast and decisive.** Higher information density, action-forward layout, quick-access patterns. The agent's screens feel like a professional tool that respects their competence. No hand-holding, no wizard flows for routine tasks. Directness is a sign of respect.

**Landlord register: clear and in-control.** Summary-first layouts. The most important financial figure is always the largest number on the screen. Actions are available but secondary — the landlord's primary activity is oversight, not operation.

**Contractor register: immediate and physical.** Very large touch targets. One primary action per screen. No tables. No filters. Job cards that communicate everything at a glance. The interface must work with a dusty thumb on a phone in a van.

**Developer register: analytical and strategic.** Data-rich project views. Pipeline visualizations. Long-horizon metrics. The developer is accustomed to financial modelling tools — the interface should feel equally precise without being equally cold.

**Admin register: weighty and accountable.** Admin actions carry consequence. The design communicates this through deliberate friction: confirmation steps that force the admin to articulate what they are doing, audit trails that are immediately visible, destructive actions that are visually distinct from all other actions on the page.

---

# SECTION 2: NEXTROOF DESIGN LANGUAGE SYSTEM (NDLS)

## 2.1 Colour System

### Brand Foundation

The colour system is built on a fundamental distinction: brand colours communicate identity; semantic colours communicate state. They must never be confused.

**Navy (#0F2942)** is the platform's authority colour. It appears where the platform asserts itself as a professional system: the topbar, the sidebar, primary buttons, major headings, hero sections. It anchors every page. Its presence signals "this is the nextroof system." It is never used in states that change (it does not turn amber when something is urgent). It is structurally fixed.

**Teal (#0E7490)** is the platform's action colour. It appears only on interactive elements and their active states: CTA buttons, active navigation items, focus rings, progress indicators, active tab underlines. The rule is categorical: if the user sees teal, there is something to do or something that is currently selected. Teal on a decorative element is a design error — it trains users to expect interaction where none exists.

**Teal Light (#14B8A6)** and **Teal Lighter (#2DD4BF)** exist only as gradient endpoints and highlights on dark surfaces. They are the optical adjustment that prevents flat teal from reading as blue-green on navy backgrounds. They are never used as standalone accent colours on light backgrounds.

### Semantic Palette

The semantic colours are a communication protocol, not a palette. They appear only when communicating a genuine state of their type. Using amber for "interesting" or red for "important" degrades the system — when amber loses its meaning, the user who sees amber for an actual warning must work harder to decide whether it matters.

**Success green (#10B981):** Payment confirmed. Document signed. Application approved. Job completed. Tenancy active. The system uses green only when something has been successfully completed or is currently in a healthy active state.

**Warning amber (#F59E0B):** Something requires attention before it becomes urgent. Rent due in three days. Document expiring in thirty days. Lead not contacted in 48 hours. Compliance item due soon. Warning is not an emergency — it is an advance notice system. When warning items become overdue, they transition to danger.

**Danger red (#EF4444):** Something is wrong and requires immediate attention. Rent overdue. Document expired. Compliance failed. Payment declined. Tenancy at risk. Danger is used sparingly, because scarcity preserves its signal value. A screen full of red means nothing. Three red items on a screen means everything.

**Info blue (#3B82F6):** Neutral informational states. New items not yet actioned. System messages. Progress notifications. In-process states with no implied urgency. Blue is the ambient information colour — it communicates "FYI" rather than "act now."

**AI purple (#8B5CF6):** Reserved exclusively for Kiki AI outputs, indicators, and surfaces. This creates an immediately recognisable visual grammar: purple means the intelligence system has produced this. It is not a general accent colour. When the user sees purple, they know it is Kiki.

### Neutral Scale

The neutral scale does the majority of the visual work in the platform. Rich colour is deliberately rare, which means the neutrals must be precisely calibrated.

**Surface (#FFFFFF):** Primary card and content backgrounds. Never pure white on a pure white page — it is the card surface against a slightly-off-white page background.

**Surface Raised (#FAFBFC):** The page background behind cards. Subtly warm off-white that makes pure-white cards read as elevated. The distinction is 3% lightness — barely perceptible individually, but creates clear hierarchy across the full page.

**Surface Muted (#F8FAFC):** Table row hover states, alternate section backgrounds, sidebar background, form field backgrounds. Slightly cooler than Surface Raised to read as "contained" or "recessed."

**Surface Subtle (#F4F7FA):** The most recessed surface — used for tag backgrounds, informational callout backgrounds, disabled states.

**Border (#E2E8F0):** The standard boundary line. Used for card outlines, input field borders, table cell borders, dividers. At 1px, it separates without dividing. It is the visual equivalent of a conversation pause — present but not assertive.

**Border Strong (#CBD5E1):** Used when a border needs to read as a boundary rather than a separator. Table headers, section dividers, modal footers, highlighted input states.

**Text Primary (#0F172A):** Headings, primary content, active labels, values that are the answer to a question. Near-black but with blue undertone — reads cleanly on all neutral backgrounds without the harshness of pure black.

**Text Secondary (#334155):** Body copy, field values, secondary data. The working text of the platform. Slightly lighter than primary — enough to establish hierarchy, not enough to compromise legibility.

**Text Muted (#64748B):** Labels, timestamps, helper text, secondary data, inactive states. Passes contrast requirements against white but reads as clearly secondary.

**Text Faint (#94A3B8):** Placeholders only. Nothing else. If text is this light, it is placeholder text — meaning it disappears as the user types. Using this colour for real content is a legibility failure.

### Module Accent System

Each major module of the platform has a tinting system for module-specific surfaces and decorative elements. These are never the same as semantic colours — they are purely contextual identifiers.

**Maintenance module:** Amber-tinted — communicates the physical, real-world nature of the work.
**Compliance module:** Blue-tinted — communicates regulation, documentation, authority.
**Finance module:** Navy-tinted — communicates precision and seriousness.
**Messages module:** Teal-tinted — action, connection, flow.
**Kiki AI module:** Purple-tinted — intelligence, insight, AI-generated.
**Documents module:** Slate-tinted — permanence, formality.

These module accents appear on section headers, icon backgrounds, and module-specific empty states. They never override the semantic colour system.

### Dark Mode Token Structure

All colour decisions exist as token pairs. The light token is the default; the dark token is the override. The token names are semantic, not visual.

`--color-surface` resolves to `#FFFFFF` in light, `#1A1F2C` in dark.
`--color-surface-raised` resolves to `#FAFBFC` in light, `#151A24` in dark.
`--color-text-primary` resolves to `#0F172A` in light, `#F1F5F9` in dark.
`--color-navy` remains `#0F2942` in light mode; in dark mode the navy surfaces become `#1A3A5C` (slightly lighter, preserving its navy character without appearing dark-on-dark).
`--color-teal` remains `#0E7490` in both modes — it performs identically on dark and light backgrounds and requires no adjustment.

Dark mode is a theme toggle, not a different design. No component is redesigned for dark mode. All components use tokens, and tokens resolve to the appropriate value.

## 2.2 Typography System

### Type Hierarchy

The typography system uses a single type family throughout: DM Sans. One family, seven weights, two subfamilies (Sans and Mono). This is not a limitation — it is a discipline. A single family creates a single voice. The hierarchy is achieved through weight and size variation, not through family switching.

The monospace companion (DM Mono) is used exclusively for data contexts: financial figures, reference numbers, transaction IDs, account numbers, timestamps in data tables, hash values, sort codes, postcode lookups. The distinction between DM Sans and DM Mono is semantic, not decorative. When a user sees DM Mono, they know: this is a specific value, not flowing text.

### Scale Definition

**Display (48px / 800 weight / −0.04em tracking / 1.1 line-height):** Marketing pages only. Homepage hero, onboarding welcome screen. Never used in the authenticated product. The scale is too large for a dashboard context — it reads as shouting.

**H1 (28px / 700 weight / −0.025em tracking / 1.2 line-height):** Page titles only. One per page, always. The H1 is the answer to "where am I?" — it must be unambiguous and immediate.

**H2 (22px / 700 weight / −0.02em tracking / 1.3 line-height):** Section headings within a page. Separates major content blocks. Dashboard section headings, module group titles.

**H3 (18px / 600 weight / −0.015em tracking / 1.35 line-height):** Card titles, panel headings, drawer headings. The primary label for a bounded content unit.

**H4 (16px / 600 weight / −0.01em tracking / 1.4 line-height):** Sub-section headings, accordion labels, tab panel titles, detail section labels.

**H5 (14px / 600 weight / −0.005em tracking / 1.4 line-height):** Widget titles, sidebar section item labels, compact card headings.

**H6 (13px / 600 weight / 0em tracking / 1.4 line-height):** The minimum heading level — used for dense UI contexts, table section headers, nested accordion headers.

**Body (14px / 400 weight / 0em tracking / 1.57 line-height):** The primary reading size. The workhorse. Every description, every instruction, every piece of flowing content that is not a heading, label, or data value.

**Body Small (13px / 400 weight / 0em tracking / 1.54 line-height):** Secondary body text. Used alongside primary body in two-tier content hierarchies — e.g., an address (Body) with a postcode below it (Body Small).

**Body XS (12px / 400 weight / 0.01em tracking / 1.5 line-height):** Timestamps, IDs, meta information. The smallest body text. Never used for primary content.

**Label (13px / 600 weight / 0.01em tracking / 1.4 line-height):** Form labels, interactive list labels. The visual weight distinction from Body (same size, heavier weight) communicates "this is a label, not content."

**Label Caps (11px / 700 weight / 0.08em tracking / 1.4 line-height / uppercase):** Section dividers within the sidebar, table column headers, module category labels. Always uppercase. Always muted colour. Never used for content the user needs to read carefully — the tight letter-spacing and small size communicate "I am a category organiser, not a value."

**Mono Regular (13px / 400 weight / 0em tracking / 1.5 line-height / DM Mono):** Financial values in reading context. Reference numbers inline with other text. Amounts in confirmation screens.

**Mono Tabular (13px / 400 weight / 0em tracking / 1.5 line-height / DM Mono / font-variant-numeric: tabular-nums):** All financial values in table columns. This is the critical distinction from Mono Regular: tabular numeric figures have equal advance widths, so decimal points align vertically across rows. This is non-negotiable for any table displaying money.

### Mobile Typography Adjustments

On screens below 640px, the following adjustments apply:

Body text does not reduce below 14px. The temptation to reduce body text on small screens to fit more content is wrong — legibility on mobile is already challenged by viewing distance variation and environmental light. 14px is the floor.

All input fields render at 16px font-size minimum on iOS to prevent viewport zoom on focus. This is a mandatory browser behaviour override, not a design choice.

H1 scales down from 28px to 24px on mobile — page titles need to fit on one line. H2 scales from 22px to 19px. H3 and below remain constant.

Line-heights increase by 0.05 units across all scales on mobile, because shorter line lengths require more line-height for comfortable reading flow.

## 2.3 Spacing System

### The 8-Point Grid

Every spatial value in the system — padding, margin, gap, border-radius, line-height units — is a multiple of 4. The primary unit is 8px. This is not arbitrary: 8-point grids align with pixel display densities (2x, 3x) and create a rhythm that reads as coherent even at a subconscious level.

The scale in practical use:

**4px:** Micro-spacing. Icon-to-label gap. Badge internal gap. The minimum meaningful space between elements.

**8px:** Base unit. Tight spacing within compound components. Gap between form field and its label. Space between icon and button text.

**12px:** Standard compact spacing. Card internal padding in dense mode. Row item internal padding. Table cell vertical padding.

**16px:** Standard comfortable spacing. Form field internal padding. List item padding. Default small card padding.

**20px:** Default card padding. The standard internal breathing room for a content card. Establishes the "comfortable" register.

**24px:** Section gap. Space between cards in a grid. Between a heading and its first content element.

**32px:** Module separation. Space between sections within a page. The visual "paragraph break" of a dashboard.

**40px:** Page-level section separation. The space between the topbar and first content in a dashboard.

**48px:** Major structural gaps. Space between the hero section and first content block on marketing pages.

**64px:** Marketing page section separation. Used only on public-facing pages, never in the authenticated product.

### Structural Constants

These values are fixed for the lifetime of the design system. They are changed only by a documented decision affecting the entire system — not for individual page adjustments.

Topbar height: 60px. Sidebar expanded width: 256px. Sidebar collapsed width: 64px. Maximum page content width: 1440px. Mobile bottom navigation height: 60px + safe-area-inset-bottom. Dashboard content padding: 24px horizontal on desktop, 16px on mobile.

### Elevation Model

Elevation is communicated through shadow, not through z-index alone. The shadow system has six levels, each with a specific context.

**Level 0 — Flush:** No shadow. Used for elements that are part of a surface, not floating above it. Table rows, list items, form fields.

**Level 1 — Card:** `0 0 0 1px rgba(15,41,66,0.05), 0 2px 8px rgba(15,41,66,0.06)`. The standard card shadow. Subtle navy-tinted shadow that matches the brand's colour temperature. The 1px ring (first shadow) prevents cards from disappearing on very light backgrounds.

**Level 2 — Card Hover:** `0 0 0 1px rgba(14,116,144,0.15), 0 8px 24px rgba(14,116,144,0.12)`. On hover, the card shadow shifts from navy-tinted to teal-tinted, reinforcing the "teal = interactive" signal. The increased blur creates the physical sensation of the card lifting from the surface.

**Level 3 — Dropdown:** `0 4px 16px rgba(0,0,0,0.10), 0 1px 4px rgba(0,0,0,0.06)`. Neutral (not brand-tinted) because dropdowns are utility elements, not interactive brand expressions.

**Level 4 — Modal:** `0 20px 60px rgba(0,0,0,0.15), 0 4px 16px rgba(0,0,0,0.08)`. Substantial. The modal must read as clearly separate from the page behind it. The two-layer shadow (far + near) creates physical depth.

**Level 5 — Toast:** `0 12px 32px rgba(0,0,0,0.18)`. The highest level of depth for non-modal elements. Toasts float above everything. Their shadow must communicate this.

## 2.4 Iconography System

### Philosophy

The icon system has a single purpose: to support text labels, not to replace them. Icons in nextroof are labels in visual form — they reduce cognitive load in familiar contexts (a returning user recognises the wrench icon as maintenance without reading the label) but they never carry meaning without text in contexts where the user might be new or infrequent.

The rule: any icon-only element (a button, a tab, a nav item in collapsed sidebar) must carry a tooltip or accessible label. The visual design does not require the icon to be self-explanatory — the system does.

### Library and Stroke System

The primary icon library is Lucide (already integrated in the platform). The secondary library is Phosphor, used for real-estate-specific concepts not covered by Lucide (certain building types, property categories, smart home elements, financial instruments).

All icons use a 2px stroke weight at the 24px reference size. At 16px (inline text icons), the effective visual stroke weight reduces to 1.5px — this is acceptable and handled by the icon SVG geometry, not by overriding the stroke property.

Never override the stroke width. Never use filled variants mixed with outline variants in the same UI region. Never mix Lucide and Phosphor in the same component.

### Sizing Grid

**12px:** Used only inline with Body XS text. The smallest readable icon size. Reserved for compact meta-information contexts.

**16px:** Standard inline icon. Used with Label text, Body Small text, in badges, in compact button labels.

**20px:** Standard list icon. Used in sidebar nav items, list item icons, standard button icons (default button size uses 20px icons).

**24px:** Default icon size. Sidebar expanded state, card action buttons, modal headers, tab icons. The reference size at which the icon is designed.

**32px:** Feature icon. Settings category icons, onboarding step icons, permission category icons.

**48px:** Empty state icon. The primary illustrative icon in empty state components.

**64px:** Confirmation/success state icon. Used in payment confirmed, contract signed, application approved screens — large enough to read as a visual statement, not a data point.

### Semantic Icon Assignments

The following icon associations are fixed across the platform. They are never repurposed:

Dashboard: LayoutDashboard. Properties: Home (outline). Tenancies: Key. Rent/Payments: CreditCard. Maintenance: Wrench. Contracts/Documents: FileText. Messaging: MessageSquare. Compliance: Shield. Analytics: BarChart3. Settings: Settings (gear). Notifications: Bell. Search: Search. Add/Create: Plus (never a "+" as text). Delete/Remove: Trash2. Edit: Pencil. Close/Dismiss: X. Confirm/Approve: CheckCircle. Reject/Decline: XCircle. Warning: AlertTriangle. Information: Info. Arrears/Risk: AlertOctagon. Kiki AI: Sparkles or Brain. Contractor: Hammer. Viewing: Calendar or Eye. Offer: DollarSign (or CurrencyPound for UK). Blockchain: Link2. IoT: Cpu. Upload: Upload (arrow up from platform). Download: Download (arrow down to platform).

### Animated Micro-Icons

Certain system states benefit from animated icons. These are defined as specific state animations, not general decorative motion:

**AI processing state:** The Kiki Sparkles icon rotates slowly (360° / 2000ms / linear / infinite) while Kiki is generating an analysis. It stops and is replaced by the output when complete. Never use this animation for non-AI processing.

**Loading/syncing state:** A circular arc progress indicator (not a full spinner) rotates for general async operations. The arc is teal on white.

**Success transition:** When an action succeeds (payment processed, document signed), the action button icon transitions from its neutral state (e.g., Upload) to a CheckCircle with a teal fill-in animation (0 to full in 400ms). This is the only place where a 400ms animation is permitted — success states warrant a slightly slower reveal.

**Notification bell:** When a new notification arrives, the bell icon performs a single 15° tilt and return (200ms, ease-in-out). One instance only — not a continuous animation.

## 2.5 Interaction Model

### The Velocity Contract

Every interaction in nextroof has a defined velocity. Users develop expectations for how fast the system responds. Violating those expectations — in either direction — creates friction.

**Instantaneous (< 100ms):** Button hover state, input border transition to focus state, tab switching within an already-loaded section, badge colour update, dropdown appearance after click. These feel like physical properties of the element, not network operations.

**Snappy (100–300ms):** State transitions, card hover lift, modal appearance, toast entry, menu close, page section reveal on scroll. These feel like the system responding immediately.

**Deliberate (300–600ms):** Full-page transitions, drawer panel slide-in, bottom sheet reveal, complex chart animations on first load. These feel like the system doing something meaningful, not just responding.

**Progress (600ms+):** Any operation taking longer than 600ms must show progress indication. Not a generic spinner — a state-appropriate progress signal (skeleton screens for data loading, a labelled progress bar for file uploads, a Kiki-specific "Analysing..." state for AI operations).

### State Transition Rules

Every interactive element transitions between states using the timing and easing defined in the Interaction Model. The key rule: easing must match the physical metaphor of the interaction.

State changes (colour, shadow, border) use ease-out: the element arrives at its new state and stops. It does not oscillate. The end state is defined.

Spatial movements (card lift, element shift) use ease: symmetric, because objects moving in space have equal momentum in both directions.

Entries (appearing, expanding) use ease-out: things decelerate as they arrive. A dropdown that arrives fast and slows to rest feels physical.

Exits (disappearing, collapsing) use ease-in: things accelerate as they leave. A menu that starts slow and then quickly disappears feels natural.

The one exception: modals and bottom sheets use `cubic-bezier(0.34, 1.56, 0.64, 1)` — a slight overshoot that communicates the physical weight of a substantial element arriving in the viewport. This overshoot is calibrated to be imperceptible as a bounce but perceptible as a sense of mass.

### Prohibited Interactions

These are design errors at the system level. Any screen that includes them must be redesigned.

No auto-advancing steps without user action. No auto-closing modals (except toasts, which auto-dismiss after defined timeframes). No animations that loop more than twice without user interaction. No animations over 600ms in the authenticated product. No transitions using linear easing. No hover states that move content and cause layout shift. No scroll-hijacking. No animations that play while data is loading — loading states have their own visual language and must not compete with decorative animation.

---

# SECTION 3: COMPLETE COMPONENT LIBRARY

## 3.1 Atoms

### Button

The button component carries more semantic weight than any other interactive element. Its visual design is a direct communication to the user about what kind of action they are being offered.

**Primary (Navy):** Background navy. White text. Subtle inner highlight (1px top inset). Box shadow: `0 1px 2px rgba(15,41,66,0.2)`. On hover: navy-mid background, shadow deepens. On press: scale 0.98, shadow reduces to zero. The primary button appears once per page maximum. It is the answer to the question "what is this page for?" If you cannot identify the single primary action, the page architecture needs review.

**Teal CTA:** Linear gradient from teal to teal-light (135°). White text. Box shadow: `0 1px 3px rgba(14,116,144,0.3)`. On hover: shadow shifts to `0 4px 12px rgba(14,116,144,0.4)`, translate Y −0.5px. On press: scale 0.98. Used for confirmations, submissions, "go" actions. Multiple permitted per page when they serve distinct parallel actions.

**Secondary:** White background. Text-secondary colour. Border: 1.5px Border colour. On hover: Surface Raised background, border darkens to Border Strong. Low visual weight — it exists alongside higher-weight actions without competing.

**Ghost:** Transparent background. Text-muted colour. No border. On hover: Surface Muted background, text darkens to text-primary. Used for tertiary actions, row actions, icon-only buttons. Ghost buttons are contextual — they appear in context and recede when not needed.

**Destructive:** Red (#EF4444) background. White text. Used exclusively for irreversible actions: permanent deletion, tenancy termination, license revocation, account suspension. Never used for "decline," "reject," or "cancel" — those are reversible decisions that use Secondary.

**Size system:**  
SM: 34px height, 12px horizontal padding, 13px font-size, 8px radius. Used in table row actions, dense toolbars, compact filter bars.  
MD: 44px height (minimum WCAG touch target), 16px horizontal padding, 14px font-size, 10px radius. Default size for all standard interface contexts.  
LG: 52px height, 24px horizontal padding, 16px font-size, 14px radius. Hero sections, modal primary actions, key workflow CTAs.  
XL: 56px height, 32px horizontal padding, 17px font-size, 18px radius. Marketing pages, onboarding primary CTA.

**Loading state:** The button label and any icon are hidden. A 16px circular spinner (2px stroke, current button text colour) appears centered. The button retains its full dimensions — no layout shift. The button is non-interactive while loading. `aria-busy="true"` is applied.

**Icon variants:** Icon-left (icon precedes label with 6px gap), icon-right (icon follows label with 6px gap), icon-only (equal padding all sides, aria-label required, tooltip on hover).

**Disabled state:** 50% opacity, pointer-events none, cursor not-allowed. The disabled state does not change the button's colour or shape — only its opacity and interactivity. A disabled destructive button is still red at 50% opacity.

### Input Field

Every input field in nextroof is a high-stakes data entry point. The input system is designed to make correct data entry effortless and incorrect data entry visible immediately upon departure from the field.

**Default state:** 1.5px Border border. Surface background. Text-primary text. 10px border radius. 44px minimum height (48px on mobile for iOS zoom prevention). Internal padding: 11px vertical, 14px horizontal. Subtle box shadow: `0 1px 2px rgba(0,0,0,0.05)`. Font: Label weight and size.

**Focus state:** Border transitions to teal (150ms). Box shadow expands to `0 0 0 3px rgba(14,116,144,0.12)` — a soft teal glow that extends 3px beyond the border. This transition happens on the CSS level; no JavaScript required. The glow is visible even for users with reduced contrast sensitivity.

**Error state:** Border becomes danger red. Box shadow becomes `0 0 0 3px rgba(239,68,68,0.12)` — a red glow mirroring the focus glow in structure. Below the input, an error icon (16px AlertCircle, red) precedes the error text in the same red colour, same line. The triple-channel error (border, glow, icon+text) ensures the error is unmissable for users with colour blindness, attention limitations, or small screens.

**Disabled state:** Surface Muted background. Text-muted text. Not-allowed cursor. 0.5 opacity. The border remains visible but no interaction is possible.

**Read-only state:** Same visual as default but with a lock icon inside the input right edge. The border is present. The input is focusable (for text selection/copying) but not editable.

**Label:** Always above. Never inside (placeholder-as-label is an accessibility and UX failure). 13px / 600 weight / Text-secondary colour. A red asterisk (*) appears after required field labels. A "* Required fields" note appears at the top of any form containing required fields.

**Hint text:** 12px / Text-muted. Appears below the input. Provides format guidance, context, or examples. When error state activates, error text replaces hint text in the same position — they do not stack.

**Character count:** When an input has a maxLength, a "N / M" character count appears right-aligned below the input in Text-faint. When within 20% of the limit, it turns amber. When at the limit, it turns red.

**Variants:**  
Text: standard single-line input  
Password: right-aligned show/hide toggle icon  
Search: left-aligned search icon, clear (×) icon when value present, optional loading spinner  
Numeric: right-aligned up/down arrows hidden by default, visible on hover/focus  
Select: custom styled select with right-aligned chevron icon, custom dropdown panel  
Textarea: resizable by default (vertical only), min-height 100px  
Date: system datepicker with custom styled trigger  
Phone: international prefix selector + number input  
Currency: left-aligned currency symbol or flag, right-aligned currency code

### Badge / Tag / Chip

These three components are related but distinct in purpose.

**Badge:** Communicates status. It is not interactive. Height 22px. 99px border radius (pill). 11px / 600 weight font. 9px horizontal padding. Available in all eight semantic colours (navy, teal, green, amber, red, blue, slate, purple). The background is the semantic colour at 0.10–0.12 opacity; the text is the semantic colour at full opacity. This provides colour association while maintaining readability.

Badge with dot variant: a 5px circle in current colour precedes the text. Used for "live" states where the dot communicates continuous status (Active, Online, In progress).

Badge Caps variant: 11px / 700 weight / uppercase / 0.08em letter-spacing. Used for category labels ("NEW", "BETA", "AI"), module context labels, and section dividers within navigation.

**Tag:** Communicates a category applied to an item. Unlike a badge, a tag describes the item rather than its state. Height 24px. Slightly lighter background (0.08 opacity). Used for property types, maintenance categories, compliance document types. Tags never change colour to indicate state — that is the badge's job.

**Chip:** Interactive. Used for multi-select filters, tag input, and applied filter indicators. Height 28px. Default state: Border border, Text-secondary text. Selected state: teal-tinted background, teal text, teal border. Remove state: a × icon appears to the right of the label on hover or when selected, allowing removal. Chips must have a minimum 32px height for mobile touch targets — the visual height is 28px, but the invisible touch target extends to 32px minimum.

### Avatar

Avatar components communicate identity throughout the platform — in messages, lead cards, tenancy records, team lists.

**Priority hierarchy:** Photo (if available) → Initials (2 characters: first initial of first name + first initial of last name, or first two characters of a single name) → Generic icon (person outline or building outline for agency accounts).

The background colour for initials avatars is deterministic: it is derived from the hash of the user's full name, mapped to one of eight brand-adjacent background colours. The same person always produces the same colour. This is not random — it creates consistency across sessions and across different users viewing the same person.

**Border radius:** `size / 4`. So a 40px avatar has 10px radius. This produces an enterprise-appropriate rounded square rather than a circle. Circles are appropriate for consumer social apps. Rounded squares communicate professional identity.

**Sizes:** 24px (inline mention in messages), 32px (compact list item), 40px (standard card, drawer header), 48px (profile summary, tenancy overview), 64px (profile page header), 80px (onboarding, account page).

**Avatar group:** When displaying multiple avatars together (e.g., multiple tenants on a tenancy, multiple agents on a team), avatars overlap by 8px in a right-to-left stack (each new avatar appears behind the previous). Maximum 4 visible. When more than 4, a "+N" indicator in the same size and style as the avatar is appended. The "+N" uses Surface Muted background with Text-muted text.

### Toggle (Switch)

Track: 44px × 24px. Thumb: 20px × 20px, white fill, slight shadow. Thumb is centred vertically within the track. Off state: Border colour track. On state: Teal track. Transition: 200ms. The thumb slides horizontally using the system's spatial movement timing.

Touch target is expanded to 44px × 44px minimum via invisible padding — the visual toggle is smaller than the tap zone.

Toggles are never used for critical or irreversible settings without a confirmation step. A toggle that deletes data or removes a user is not appropriate — use a destructive button with a confirmation modal.

The toggle label is always to the right of the toggle, separated by 10px. The label describes the on state: "Receive rent reminders" not "Rent reminder toggle." When on, the label confirms the state. When off, the label describes what turning it on would do.

### Checkbox and Radio

Both components share a fundamental rule: the visible interactive element (18px × 18px) is always accompanied by a label, and the touch target for the entire row (label + element) expands to 44px × 44px minimum.

**Checkbox states:** Unchecked (border, white fill), Checked (teal fill, white checkmark icon), Indeterminate (teal fill, white horizontal dash — used for "select all" when some but not all items are selected), Disabled (50% opacity, cursor not-allowed).

**Radio states:** Unselected (border circle, white fill), Selected (teal fill with white inner dot at 8px), Disabled (50% opacity).

Radios and checkboxes in form groups have 12px gap between each option. The group has a 4px border-left at the active/focused option for keyboard navigation orientation.

### Pagination

Pagination communicates position within a dataset and enables navigation. It must never leave the user uncertain about how much data exists and where they are within it.

Full variant: First | ‹ Prev | [N pages] | Next › | Last. Active page: teal background, white text, no hover state (it is already selected). Adjacent pages (current ± 1) are always shown. When the total exceeds 5 pages, ellipsis (...) replaces non-adjacent pages.

The component always shows: "Showing 1–20 of 347 results" alongside the page controls. The count is in Body-sm / Text-muted.

A rows-per-page selector (select element with options: 10, 20, 50, 100) appears to the left of the page controls on desktop. On mobile, the rows-per-page selector moves to a bottom sheet triggered by a tap on the count text.

### Selection System (Checkboxes in Tables)

When a table supports row selection, the first column is a checkbox column. The header checkbox is the "select all" indeterminate state toggle. Individual row checkboxes are standard checkboxes.

When rows are selected, a selection action bar appears above the table (slides down from beneath the table header) showing: "N rows selected" and action buttons relevant to the selected items (e.g., "Assign contractor," "Export," "Archive"). The action bar is teal-tinted Surface background with a teal left border. It dismisses when selection is cleared.

## 3.2 Complex Components

### Property Card

The property card is the most-used content unit on the platform. It appears in search results, agent listings, landlord portfolios, and developer unit grids. Every instance of the property card communicates the same structured information in the same visual order.

**Grid card (standard):** Image at top (4:3 aspect ratio, lazy loaded, blur-up placeholder). Over the image, two badge slots: listing type badge (To Rent / For Sale / New Build) top-left; feature badge (Featured / Premium / Boosted) top-right when applicable. A save/heart icon is positioned top-right of the image overlay, appearing on hover with a 200ms fade. The heart fills on saved state.

Below the image: Price (H3 weight, Text-primary), rental period qualifier (/mo for rentals). Address line (Body, Text-primary, truncated at one line). City + area (Body Small, Text-muted). Beds · Baths · Size row (icons at 16px + values at Body-sm). Optional: EPC rating badge, virtual tour indicator. Agent avatar + name row (shown when `showAgent` prop is set — agent dashboards show agent, tenant search does not).

**List card (compact):** 90px wide image (4:3 within the 90px width), right-side text column showing price, address, city, and beds/baths in condensed form. Used when the user needs to scan many properties efficiently.

**Hover state:** Level 2 shadow (teal-tinted), border transitions to teal at 0.3 opacity, translateY −1px. All transitions at 200ms ease.

**Loading skeleton:** Exact dimensions mirrored — same image area height (image:4:3 ratio of card width), same text line heights, same spacing. Skeleton lines use the system wave animation.

### Notification / Toast System

Notifications communicate system feedback. They must arrive when relevant, say what happened precisely, and leave without requiring user attention beyond an initial glance.

**Toast component:** Fixed position, top-right on desktop, top-centre on mobile, z-index level 5. Width 360px desktop, full-width on mobile with 16px horizontal margin. Border radius 14px. White background. Level 5 shadow.

Left-edge border: 3px, semantic colour matching the notification type. An icon (24px, semantic colour) in a circular semantic-coloured background (opacity 0.12) precedes the message text. Message text is Body / Text-primary. Optional action link (teal, inline) for actions like "View" or "Undo."

A dismiss (×) button is top-right. It is ghost, 36px × 36px, text-faint colour.

Auto-dismiss timers: Success 4s, Info 5s, Warning 6s, Error 8s (errors stay longer because users may need to read the message). A subtle linear progress bar runs along the bottom of the toast during the auto-dismiss countdown — it communicates how long the toast will persist without requiring the user to guess.

Maximum 3 toasts visible simultaneously. When a 4th arrives while 3 are visible, the oldest is dismissed to make room.

**In-app notification panel:** Triggered by the bell icon in the topbar. A 380px drawer panel slides in from the right (desktop) or occupies the full screen (mobile). Shows the last 50 notifications in chronological order (newest first). Notifications are grouped by date (Today, Yesterday, This Week, Earlier). Unread notifications have a teal-filled dot at the left edge of their row and a very subtle teal tint on their background.

### Data Table

The data table is the primary interface for enterprise data management. It must be readable at a glance, sortable, filterable, paginated, and accessible.

**Structure:** Table container has border (1px, Border colour) and border radius 14px. White background. Overflow hidden (so the rounded corners clip the table content). Horizontal scroll enabled on mobile with -webkit-overflow-scrolling: touch.

**Header row:** Surface Raised background. Label-caps typography (11px / 700 / uppercase / 0.06em tracking). Text-muted colour. 12px × 16px cell padding (vertical × horizontal). Bottom border 1px Border. Column headers for numeric columns are right-aligned to match column content.

Sortable column headers: the column heading is wrapped in a button element. An arrow icon (16px) appears to the right of the label. Arrow-up = ascending, arrow-down = descending, neutral arrows = not currently sorted. The `aria-sort` attribute is on the `<th>` element, not the button within it. Active sort column has teal-tinted header text.

**Body rows:** 52px row height (standard), 44px (compact mode). 14px × 16px cell padding. Bottom border at 0.6 opacity between rows. Last row: no bottom border. Row hover: Surface Muted background, 100ms transition. Row actions: ghost buttons that appear on hover, positioned right, fade-in over 150ms. On keyboard navigation (Tab into row): actions become visible.

**Numeric columns:** Right-aligned. DM Mono Tabular. This combination is never optional — it is the correct treatment for any column containing money, quantities, or identifiers.

**Status columns:** Centre-aligned. Badge component.

**Empty state:** Spans the full table width. The empty-state component (icon + heading + body + optional CTA) is centred within a 200px tall area. The empty state is always specific: "No maintenance requests yet" not "Nothing here."

**Skeleton rows:** Five rows minimum, each at the exact row height of real rows. Column skeleton widths approximate real content proportions. All skeleton elements are aria-hidden.

### Modal

The modal system has three sizes, one behaviour pattern, and zero exceptions to its structure.

**SM Modal (max-width 480px):** Confirmation dialogs, single-field inputs, short information displays. The SM modal must not contain content requiring scroll.

**MD Modal (max-width 600px):** Standard form modals, detail views, multi-step confirmations. Can have a scrollable body section.

**LG Modal (max-width 780px):** Document previews (not full documents — those use full-screen), complex multi-field forms, data review flows.

**Structure:** Backdrop (rgba black at 0.45, blur 4px). Container (white, 24px border radius). Header: H4 title, left-aligned. Close button (×), right-aligned, ghost icon button. Body: scrollable section with 24px horizontal padding. Footer (when present): right-aligned action row separated from body by 1px top border. Footer always: Cancel (secondary, left), Confirm/Action (primary colour for context, right).

**Mobile adaptation:** All modals become bottom sheets below 640px viewport width. Same content, different presentation. Border radius is 24px top-left/top-right only, 0 bottom-left/bottom-right. Drag handle (36px × 4px, Border Strong colour, centred, 12px from top) is present on all mobile sheets to communicate swipe-to-dismiss. Animation: translateY(100%) → translateY(0) over 300ms cubic-bezier(0.34, 1.56, 0.64, 1).

**Destructive modal:** When the primary action is destructive, the Confirm button is red (destructive variant). The modal title explicitly states what will be destroyed: "Delete this property listing" not "Are you sure?" For high-consequence actions (permanently delete all data, revoke KYC status, terminate tenancy), the body includes a text input requiring the user to type a specific confirmation string (e.g., "DELETE" or the item's name). This friction is not an obstacle — it is a trust mechanism.

### Drawer Panel

Drawers provide contextual detail without losing the user's place in the primary view. They are used for record detail views, settings panels, and extended forms that don't warrant a full page navigation.

**Size:** 400px (SM) or 540px (MD) from the right edge. Full-width on mobile (with a sticky header showing a close/back button). The overlay behind the drawer is rgba black at 0.3 — lighter than the modal overlay, communicating that the primary view is still accessible and relevant.

**Header:** Sticky within the drawer. Contains the drawer title (H3), an optional close button (×), and an optional back button (←) for multi-level drawers.

**Body:** Scrollable. Preserves the full record detail with the same information density as the full-page view where applicable.

**Footer:** When the drawer contains actionable content (a form, an approval decision), a sticky footer with action buttons is present. It uses the same pattern as modals: Cancel left, Confirm right.

**Animation:** Slides in from the right: translateX(100%) → translateX(0), 250ms ease-out. Slides out in reverse on dismiss. The overlay fades in/out at 200ms.

### Skeleton Loading System

Skeleton screens are designed components, not CSS hacks. Each major content type has a corresponding skeleton variant.

**Text skeleton:** Uses the system wave animation (background gradient from Border through Surface Muted and back, moving left-to-right over 1500ms). Line height matches the text size it represents. Width varies per line to simulate natural text: Line 1: 100%, Line 2: 82%, Line 3: 67%. This irregularity is deliberate — uniform-width skeleton lines look mechanical.

**Card skeleton:** The card container at full size. Image area skeleton at 4:3 aspect ratio. Three text line skeletons below. All aria-hidden.

**Table row skeleton:** At exact row height. Skeleton cells at proportional widths. Five rows shown by default.

**Stat card skeleton:** Large number placeholder (wider, taller skeleton). Label placeholder (narrower, shorter). Trend indicator placeholder.

**Avatar skeleton:** Circle or rounded square at the avatar's exact size.

The skeleton state never persists for more than 5 seconds. If data has not loaded in 5 seconds, the skeleton transitions to an error state explaining what failed and offering a retry action.

### Empty States

Empty states are content, not the absence of content. They communicate context, cause, and next action.

**Structure:** 48px icon (semantic to the empty context — a wrench for no maintenance requests, a building for no properties, a person for no leads) in a circular or square container using the module accent colour at 0.1 opacity. H4 heading: "No [specific things] yet." Body text: 1–2 sentences explaining why this might be empty and what to do. CTA button (optional, teal): the one action that would populate this view.

**Specific empty states (examples):**  
CRM with no leads: "No leads in your pipeline. Add your first lead to start building your client list." → "Add lead" button.  
Properties with no listings: "You haven't listed any properties yet. Add your first listing to start attracting enquiries." → "Add listing" button.  
Maintenance with no requests: "No maintenance requests open. When tenants report issues, they'll appear here." → No CTA (agents don't create maintenance requests).  
Notifications with no notifications: "You're all caught up. New activity will appear here." → No CTA.  
Wallet with no transactions: "No transactions yet. Your rent payments and payouts will appear here." → No CTA.

The principle: if the empty state is caused by a user action (they haven't added anything yet), offer the action. If it is caused by system state (nothing has happened yet), explain it without an action.

### AI Indicator States

Because Kiki AI is integrated throughout the platform rather than siloed in a single module, its states must be immediately recognisable anywhere they appear.

**Processing state:** A small purple animated indicator (the Kiki icon rotating slowly, or a three-dot pulse in purple) appears where the Kiki output will be. Beneath it: italic Body-sm text in Text-muted: "Kiki is analysing..." followed by context ("...this tenancy's payment history" / "...comparable properties" / "...this maintenance request"). This specificity matters — it tells the user what Kiki is doing, not just that something is loading.

**Output state:** The purple processing indicator is replaced by the Kiki output card. The card has a purple-tinted Surface Muted background, a 2px purple left border, and a Kiki icon (Sparkles, 16px, purple) in the header. The output content uses the standard typography system. The bottom of the output card always contains a two-button "Was this helpful?" component: thumbs up (ghost, becomes teal on press) and thumbs down (ghost, becomes red on press). One press per output, logged silently.

**Error state:** If Kiki fails to produce an output, the output card shows: the Kiki icon (grey), "Analysis unavailable" heading, a brief explanation of why (if known: "Not enough comparable data in this area" / "This tenancy has no payment history yet"), and optionally a retry button.

**Inline AI badge:** When a piece of data was generated or influenced by Kiki (e.g., a risk score, a valuation estimate, a listing quality score), a small "AI" badge (purple, caps variant) appears beside the value. Hovering over this badge shows a tooltip explaining the basis for the value. Clicking it (on desktop) or tapping it (on mobile) opens a Kiki explanation drawer showing the full analysis.

## 3.3 Layout Components

### Dashboard Shell

The dashboard shell is the container that wraps all authenticated product screens. It defines the structural relationship between navigation and content at every viewport size.

**Desktop (1024px+):** CSS Grid. `grid-template-columns: var(--sidebar-w) 1fr`. `grid-template-rows: var(--topbar-h) 1fr`. The topbar spans both columns (`grid-column: 1 / -1`). The sidebar occupies the first column from the topbar to the bottom of the viewport. The content area occupies the second column from the topbar to the bottom of the viewport. Both sidebar and content area scroll independently. The page header within the content area is sticky within that column (not fixed to the viewport).

The sidebar width is a CSS custom property (`--sidebar-w`), defaulting to 256px. When the user collapses the sidebar to icon-only, this property is updated to 64px, and a CSS transition on the property handles the animation. No JavaScript re-render required for the layout adjustment.

**Tablet (768px–1023px):** Sidebar remains in the layout at 64px (icon-only) permanently. No toggle — the icon-only sidebar is the permanent tablet layout. Content area is wider than mobile but narrower than desktop. The topbar remains 60px. Content grids shift from 3-column to 2-column.

**Mobile (< 768px):** The sidebar is removed from the layout flow entirely. It becomes a `position: fixed` overlay triggered by a menu button in the mobile header. The mobile header replaces the topbar: 56px height, sticky, containing the back button or nextroof logo (depending on navigation depth), page title, and up to 2 right-side action icons. The bottom navigation bar (60px + safe area) replaces the sidebar as the primary navigation system.

### Page Container

Within the content area, the page container sets the maximum width and consistent horizontal padding.

Maximum width: varies by page type. List pages and dashboards: 1280px. Forms and detail pages: 960px. Document and reading contexts: 780px. Map views: 100% (no maximum).

Horizontal padding: 16px mobile, 24px tablet, 32px desktop. Vertical padding: 24px top (below page header), 48px bottom.

### Master-Detail Layout

Used for CRM (lead list + lead detail), messaging (conversation list + chat), compliance (document list + document viewer), and any module where a list and a detail view coexist.

**Desktop:** Two panels side by side. List panel: 340px fixed width, full height, scrollable, sticky position. Detail panel: fills remaining content width. A 1px Border divider separates the panels.

**Tablet:** When a detail is selected, the list panel slides off-screen to the left (translateX(-100%), 250ms ease-out). The detail panel expands to full width. A back button in the detail panel header allows return to the list.

**Mobile:** Full-screen navigation stack. List is the base screen. Selecting an item pushes the detail screen onto the navigation stack. Back button in the mobile header returns to the list. This is native navigation on iOS (UINavigationController-equivalent) and Android (Fragment back stack).

### Section Container

Within a page, sections are the primary organisational unit. Each section has a consistent header pattern:

Section title (H2 or H3 depending on hierarchy level) on the left. Optional action (typically a text link or ghost button: "View all →") right-aligned with the title. These are always vertically centred with each other, regardless of whether one is multi-line.

The gap between the section header and its content is 16px. The gap between sections is 32px on desktop, 24px on mobile.

## 3.4 Mobile-Specific Components

### Bottom Navigation Bar

The bottom navigation bar is the primary navigation system on mobile. It is always visible, always the same, and never changes during a session.

**Structure:** Fixed to the bottom of the viewport. Full width. 60px visible height + safe-area-inset-bottom. Background: Surface at 0.96 opacity with backdrop-filter: blur(16px) saturate(1.8). This frosted glass effect communicates that content can scroll behind the navigation bar. Top border: 1px Border.

**Items:** 4 or 5 items per role. Each item: icon (24px) centred above label (9px / 600 / uppercase / 0.04em tracking). Active state: teal icon, teal label, teal top-border pill (2.5px × 18px, centred above the icon). Inactive state: text-faint icon, text-faint label.

**Unread badge:** When an item has pending notifications (e.g., Messages with unread messages, Notifications with unread notifications), a badge appears top-right of the icon. Red background, white text, 16px diameter (or wider for 2-digit numbers). The badge is absolutely positioned relative to the icon, not the tab item.

### Floating Action Button (FAB)

The FAB represents the primary create action for the current module on mobile. It appears only when a create action is contextually relevant and when the module's primary activity is creation.

**Design:** 56px × 56px. Border radius 16px (not a circle — the platform uses rounded squares for identity elements). Teal gradient background (matching the teal CTA button gradient). Level 4 shadow. White icon (Plus or module-specific icon) at 24px. The FAB is always positioned 20px from the right edge and 20px above the bottom navigation bar (or above the safe area if the bottom nav is not present).

**Behaviour:** On scroll down (content moving up), the FAB hides with a 200ms fade + translateY(20px). On scroll up (content moving down) or scroll stop, the FAB reappears with 200ms fade-in. This prevents the FAB from obscuring content while the user is reading.

### Mobile Page Header

The mobile page header replaces the topbar and sidebar on mobile. It is 56px tall, sticky, white background with 1px bottom border.

**Navigation depth 1 (top-level module page):** Left side: nextroof logo mark (28px) when at root. Centre: module name (H5, centred). Right side: up to 2 icon-only ghost buttons (common: filter, search, or more-actions [⋯]).

**Navigation depth 2+ (sub-page):** Left side: back arrow icon button (44×44 tap target). Centre: page title (H5, centred, truncated with ellipsis). Right side: same as depth 1.

**More-actions menu:** When right-side actions exceed 2, a ⋯ icon button appears. Pressing it opens a bottom sheet listing the additional actions as a simple list of rows (icon + label, 52px row height, full width).

### Pull-to-Refresh

On all scrollable list pages in the mobile app, pull-to-refresh is the standard refresh pattern. The user pulls down more than 64px from the top of the list to trigger a refresh.

During the pull: a teal circular indicator appears at the top of the list, expanding from 0 to 32px as the pull distance increases. At 64px (the trigger threshold), the indicator completes its circle and rotates continuously.

On release at or beyond threshold: the list content moves down 64px to accommodate the indicator, which continues spinning. On data return: indicator fades out (200ms), content snaps back to natural position (300ms spring), updated content replaces old content.

---

# SECTION 4: ROLE DASHBOARDS

## 4.1 Tenant Dashboard

### The Design Intention

The tenant arrives at this dashboard in one of three emotional states: anxious (rent is due), concerned (something is broken), or neutral (checking in). The dashboard must resolve anxiety by providing immediately visible, unambiguous status information. It must not add complexity — every additional piece of information that is not directly relevant to the tenant's situation is a source of additional cognitive load they did not invite.

### Desktop Layout

**Above the fold (the visible area before any scroll):**

Left column (2/3 width):

The first element is the rent card. Not a dashboard widget — a dedicated panel that communicates the most important financial fact in the tenant's month. It shows: the property address as context (in Body-sm / Text-muted), "Rent due" in Label-caps / Text-muted, the amount in H1 weight with currency symbol, the due date in Body with a relative qualifier ("in 5 days" / "Today" / "Yesterday" — the relative qualifier is coloured: teal for future, amber for today, red for past), and a full-width Teal CTA button: "Pay £1,850 now." The rent card is bordered — not boxed in a card shadow — when rent is not due. When rent is due within 3 days, the card gains an amber left-border. When overdue, a red left-border and red urgent badge.

Below the rent card: the tenancy status card. Property address (Body / Text-primary). Status badge (Active / Ending / notice period). Start date and end date in Body-sm. A link: "View tenancy agreement →" (teal text link).

Right column (1/3 width):

Open maintenance requests. A count badge (number of open requests, amber or red depending on urgency). A list of up to 3 open requests showing: category icon, brief description (truncated), status badge. A "View all" link if more than 3. A "Report new issue" ghost button at the bottom.

Below the three-column fold:

Recent messages section. The last 3 message conversations. Each row: avatar, name, last message preview (one line, truncated), timestamp. "View all messages" link.

Documents due section. Any documents requiring action in the next 30 days (signature pending, renewal due). Empty if none — do not show section header if empty.

### Mobile Layout

**Bottom navigation:** Home, Tenancy, Pay, Fix, Docs — five tabs covering the five primary tenant tasks.

**Home screen:**

Full-screen layout. Navy gradient header (60px) with "Good morning, [First Name]" greeting and a notification bell.

Directly below the header: the rent card, edge-to-edge with 16px horizontal margin. Rent amount prominent (H2). Due date. Pay button (full width, teal, LG size). This is the first thing the user sees on their phone. It must be impossible to look at this screen and not know what to do.

Below the rent card: maintenance summary (circular count badge in amber/red if any open, grey if none, with label). Tapping opens the Fix tab directly.

Below maintenance: two most recent messages. Tapping navigates to messaging.

The home screen has no decorative elements. No illustrations. No marketing copy. No upsells. It is purely a status view.

### States

**Rent fully paid this month:** The rent card turns teal-tinted. The button becomes "Paid — View receipt →" (secondary style, disabled-looking but interactive). The amount shows in teal. A small checkmark icon precedes the amount. This state communicates "you have nothing to do here" clearly.

**Overdue rent:** Entire rent card background becomes a very subtle red tint (danger surface colour). The due date text is danger red. A danger badge: "Overdue — N days". The Pay button uses LG size and the teal-to-teal-light gradient (urgent, but not red — the payment action should feel reassuring, not alarming). Above the button, in Body-sm / Danger: "Overdue rent accrues late charges. Please pay immediately."

**Tenancy ending:** An amber banner appears below the rent card: "Your tenancy ends on [date] — [N days]. Contact your agent if you wish to renew." A "Message agent →" link in the banner.

## 4.2 Agent / Estate Agent Dashboard

### The Design Intention

The agent checks this dashboard multiple times per day. They scan it in seconds. It must immediately surface: what requires action right now, what has changed since last visit, and their overall performance state. The agent should leave the dashboard feeling oriented and prepared — not overwhelmed.

### Desktop Layout

**Topbar addition:** A global search bar is prominent in the topbar for agents (agents search constantly — properties, leads, tenancies, contacts). The search is always available without leaving the current page.

**Above the fold:**

Far-right column (1/4 width): Today's viewings. A compact timeline showing viewing slots for the current day. Each slot: time, property address (truncated), lead name. Colour-coded left border: teal (confirmed), amber (awaiting confirmation), slate (cancelled). A "Schedule viewing" button at the top of this column.

Left 3/4 width, top: A Kiki AI insights banner. Background: navy/dark gradient. The Kiki icon (animated subtly when Kiki is active). A single insight in rotating display: "3 leads not contacted in 48h — risk of going cold." "Your listing at 14 Kensington receives 40% above-average views — consider a price drop test." "Rent arrears risk detected on tenancy T-2024-0847." Each insight has a single action link: "Review now →". The banner rotates insights every 8 seconds (or on manual arrow press) — it is a news ticker for intelligence, not a spam wall.

Left 3/4 width, below Kiki: Four stat cards in a row. Hot leads (count, danger badge if > 5). Active listings. Viewings this week (vs last week, with trend arrow). Commission MTD (vs monthly target, with mini progress bar). Each stat card: H2 value, Body-sm label, Body-xs trend indicator.

Below stats: CRM pipeline preview. A horizontal strip showing lead counts per stage (New / Contacted / Qualified / Proposal / Negotiating / Closed). Clicking any stage navigates directly to that filtered CRM view. This gives the agent a pipeline health snapshot without opening the CRM.

Below pipeline: Recent activity feed. The last 10 events across all modules (new lead enquiry, viewing confirmed, contract signed, rent received, maintenance raised). Each event: icon (semantic to event type), description, relative timestamp, optional action link.

**Below fold:**

Properties requiring action. Listings with quality score below 60 (Kiki flags). Listings with no enquiries in 7 days. Listings with pending compliance items. Shown as a table (address, issue, action) with inline "Fix now →" links.

### Mobile Layout

**Bottom navigation:** Home, Pipeline, Properties, Viewings, Profile — five tabs.

**Home screen:**

Header greeting with live metrics strip: 3 circular badges showing (1) unread messages count, (2) viewings today count, (3) hot leads count. These badges are always visible and always accurate — they update every 60 seconds.

Kiki insight banner (compact, one line + action link).

Three action cards stacked: "Add lead" (large, navy), "Add listing" (large, navy), "Schedule viewing" (large, navy). These are not just shortcuts — they are the three most common agent actions, given visual weight that communicates their importance.

Today's viewings list (if any).

Recent lead activity list (last 5 contacts).

**Quick capture:** From any screen in the mobile app, a floating add button (+) in the topbar right opens a bottom sheet with four quick-add options: Lead, Viewing, Property note, WhatsApp to lead. This capture sheet appears in under 200ms and is dismissible by tap outside or swipe down.

### States

**All caught up (no urgent items):** The Kiki banner shows a calm insight (market data, performance stats). The stat cards are all in good health colours. The activity feed shows recent positive events. The overall feeling is "you're on top of things."

**Action required:** Hot leads badges are amber or red. The pipeline preview shows a stage bottleneck (one stage with disproportionately more leads than others). The properties requiring action list is non-empty. The Kiki banner rotates through urgent insights.

**High-performance state (end of month, near target):** The commission stat card shows the progress bar near completion in teal. A Kiki insight: "You're on track to close [N] more deals this month to hit your target." This is motivational, not gamified — it is a factual observation.

## 4.3 Landlord Dashboard

### The Design Intention

The landlord spends 10 minutes on this platform, several times per week. They are in oversight mode. They need financial truth at a glance, and they need to see problems before problems become emergencies. The design must compress the most important financial intelligence into the smallest cognitive footprint.

### Desktop Layout

**Above the fold:**

Top row: Five financial stat cards spanning the full width. Total portfolio value (largest, left). Monthly income expected vs actual (with a delta showing shortfall or surplus in amber/green). Total arrears (if any, red — if none, shows "£0 — all paid" in green with a checkmark). Gross yield across portfolio. Upcoming renewals count (within 90 days, with amber badge if any).

The total arrears card is the most important element on this page. If there are arrears, it is the first thing a landlord must see. Its visual weight (larger font, red colour) ensures this.

Below stat cards: two-column layout.

Left column: Portfolio map. A simple interactive map showing the locations of all properties, colour-coded by tenancy status (teal = active, amber = ending, red = vacant/overdue). Clicking a pin navigates to the property detail. This is a navigation tool, not a decorative element.

Right column: Rent schedule. A 12-month calendar grid (3 columns × 4 rows of months). Each month: paid months (teal check), current/upcoming (neutral), overdue (amber → red by severity). Below the grid: a legend. This is the fastest possible format for understanding rent collection health across a portfolio.

Below the fold: Maintenance requiring approval. Any maintenance requests with a quote awaiting landlord sign-off. Three key pieces of information per row: property address, issue category, quoted cost, days waiting. A single "Review & approve →" link per row. No inline approval — approval requires seeing the full details (to prevent misclicks on significant financial commitments).

Tenancy lifecycle events. Renewals due, break clauses approaching, move-out dates within 60 days. Shown as a timeline view — next 60 days across the top, events plotted as chips on a timeline row per property.

### Mobile Layout

**Bottom navigation:** Portfolio, Rent, Maintenance, Reports, Account.

**Portfolio home screen:** The five stat cards become a horizontal scroll strip (each card is 140px wide, cards scroll left-right with no pagination dots — this is content to scan, not navigate). The portfolio map is hidden on mobile (not useful at this scale). The rent schedule grid becomes a simple "3 overdue / 12 paid / 2 upcoming" summary with a "View schedule →" link.

A prominent card for arrears: if any, it dominates the top of the screen after the stats strip, showing which tenancies are overdue and for how long, with a direct "Message tenant" action.

## 4.4 Contractor Dashboard

### The Design Intention

The contractor is on the move. They may be in a van, on a roof, or in a basement with poor signal. The interface must function with one hand, work in bright sunlight (high contrast), load fast on patchy mobile data, and communicate everything needed without requiring the user to read dense text.

### Mobile Layout (Primary — this role is mobile-first)

**Bottom navigation:** Jobs, My Work, Wallet, Profile — four tabs. No fifth tab. Simplicity is not laziness here — it is accuracy. The contractor has four concerns and nothing else.

**Jobs tab (Available jobs):**

A list of available jobs matching the contractor's trade and location radius. Each job card is large (96px tall, full-width with 16px margin). The card communicates: urgency badge (Emergency / Urgent / Routine), job category icon (24px), property address (H5 weight), brief description (Body-sm, max 2 lines), distance from current location (if location permission granted), quoted amount (DM Mono, Body weight, Text-primary, right-aligned).

Two buttons on each job card: "Accept" (teal, 40% of card width) and "Decline" (ghost, 40% of card width), side by side at the bottom of the card. These buttons are large enough to press reliably with a work glove on. Accept and decline happen immediately — no confirmation modal — because contractors need speed. After accepting, the job moves to "My Work."

**My Work tab (Active jobs):**

Jobs the contractor has accepted. Each card shows the current stage: Accepted → En route → On site → Work complete → Invoice submitted. A stage indicator (five dots with the active stage in teal) is visible on each card.

From the card, stage advancement is a single button: "Mark as en route" → "Mark as on site" → "Upload completion photos" → "Submit invoice." Each stage transition is a single tap with no intermediate steps unless the transition requires information (completing requires photos, invoicing requires an amount confirmation).

**Photo upload:** The camera button is prominently placed in the job detail. It opens directly to the camera (not the photo library first — contractors capture new photos, not select old ones). Multiple photos can be added. Each photo shows a thumbnail with a remove (×) button. Upload happens in the background while the contractor continues using the app.

**Invoice submission:** Pre-populated with the agreed quote amount. The contractor sees: "Invoice for £[amount] — is this correct?" with a Yes / Edit Amount choice. If the amount is correct, one tap submits. If editing, a numeric input appears with the agreed amount pre-filled. The field has a minimum value of the agreed amount — the contractor cannot invoice below the agreed price without agent approval.

### Desktop Layout (Secondary — admin/review context)

The contractor may occasionally use the desktop version to review their history, update their profile, or check payment status.

The desktop layout shows a simple list/detail view: a table of all jobs (past and present) with sortable columns (date, property, status, amount). The detail panel shows the full job record including photos, messages, quotes, and invoices. This is a record-review tool, not a workflow tool.

## 4.5 Property Developer Dashboard

### The Design Intention

The developer thinks in projects and timelines, not individual properties. They care about absorption rates, sell-out forecasts, pipeline health, and yield projections across entire schemes of 20–500 units. The interface must match this perspective — showing project-level intelligence as the default, with unit-level drill-down available on demand.

### Desktop Layout

**Above the fold:**

Breadcrumb: nextroof / Development.

A project portfolio summary strip: total projects count, total units across all projects, units sold (with percentage of total), units available, total projected revenue (in DM Mono). These figures update in near-real-time via WebSocket.

Below the summary: a card grid of all projects. Each project card: Project name (H3). Location badge. Status badge (Planning / Approved / Under Construction / Selling / Sold Out). A horizontal sell-through bar (custom progress bar showing sold/reserved/available proportions — three colour zones: navy for sold, amber for reserved, teal for available). Below the bar: unit counts for each zone. Completion date. "From £[price]" if in sales phase. A "View project →" link.

**Clicking a project opens the Project Detail view:**

Left panel (60% width):

Tabs: Overview, Unit Inventory, Sales Pipeline, Analytics, Documents.

Overview tab: Project details, team members, key milestones timeline (horizontal timeline component showing planning, approval, construction start, show home, launch, completion dates — teal for past, amber for current, slate for future).

Unit Inventory tab: A visual grid representation of the project's units. Units are arranged in a grid approximating their floor plan layout (if floor data is available) or a logical alphabetical/numerical grid. Each unit cell: unit number, floor, bed count, status colour (available=teal, reserved=amber, sold=navy, held=slate). Hovering a cell shows a popover with: price, buyer name (if sold), reservation expiry (if reserved). Clicking opens a drawer with full unit details.

Sales Pipeline tab: A Kanban board showing units in each pipeline stage. Columns: Enquiry, Viewing, Offer made, Reservation, Exchange, Completion. Each card shows unit number, buyer name, price. Cards can be moved between stages by agents with appropriate permissions.

Analytics tab: Charts — absorption rate over time (line chart), revenue projection (area chart with optimistic/expected/conservative scenarios), unit type breakdown (horizontal bar chart showing performance by bed count). Kiki AI analysis button: "Get Kiki forecast →" generates an on-demand Kiki analysis.

Right panel (40% width): A property location map with unit marker. Scrollable activity feed: all recent events on this project (offers, reservations, completions, Kiki insights).

## 4.6 Investor Dashboard

### The Design Intention

The investor makes decisions based on numbers. They want yield data, comparative market performance, ROI projections, and portfolio analytics. They are financially sophisticated — the design should not oversimplify. But sophistication does not mean complexity: it means precision.

### Desktop Layout

**Above the fold:**

Portfolio summary header. Total portfolio value (large, H1-equivalent weight, DM Mono). Unrealised gain/loss vs acquisition cost (in green/red with direction arrow). Weighted average gross yield across portfolio. Cash invested vs current value (two-bar comparison).

Below: Two panels side by side.

Left panel: Portfolio holdings table. Columns: Property, Location, Purchase price, Current value, Gross yield, Net yield, Status. All numeric columns use DM Mono Tabular. Sortable by any column. Clicking a row opens the investment detail drawer showing: AVM history chart, rental income trend, expense breakdown, and Kiki investment analytics.

Right panel: Market intelligence. A regional yield index table showing average gross yields across the 6 nextroof markets. A Kiki market insight for the user's primary investment market. An "Analyse a new investment →" button that opens the ROI calculator.

**ROI Calculator:** Full-page view (or wide modal on desktop). Input fields: Purchase price, deposit percentage, mortgage rate, estimated monthly rent, annual costs, holding period, expected capital growth. Below inputs: instantly-updating output panel showing: gross yield, net yield, IRR, cash-on-cash return, monthly cashflow, exit value, Kiki risk rating. The output updates in real-time as inputs change (debounced 300ms). The Kiki rating (Excellent/Good/Caution/Avoid) is shown as a coloured badge with a brief one-sentence Kiki reasoning.

## 4.7 Buyer Dashboard

### The Design Intention

Buyers are searching — they do not yet have a property relationship with nextroof. Their dashboard is a search-and-discovery interface with financial tools. It transitions into a purchase-management interface once they have made an offer.

### Desktop Layout

The buyer's experience is split into two phases:

**Pre-offer phase (default):** The dashboard is a sophisticated search interface. A search bar (full-width, with listing type toggle: For Sale / New Build) is the dominant element above the fold. Below: saved properties grid. Below: mortgage affordability snapshot (calculated from the buyer's stored preferences). Below: market intelligence for their saved search area.

**Post-offer phase (once offer submitted):** A transaction timeline appears at the top of the dashboard. It shows the journey from Offer submitted → Accepted → Survey → Mortgage offer → Exchange → Completion, with the current stage highlighted in teal and a progress percentage. Upcoming required actions are shown in a card below the timeline. Documents for the transaction are listed with status badges.

## 4.8 Property Manager Dashboard

### The Design Intention

The property manager is operational. They manage the day-to-day of multiple landlords' portfolios. Their dashboard must support rapid context-switching between clients, bulk operations, and exception handling.

### Desktop Layout

The property manager dashboard has a client selector at the top — a dropdown showing all managed landlords (with property count). Selecting a landlord filters the entire dashboard to show that landlord's portfolio.

**All landlords view:** A summary table of all managed clients. Columns: Landlord name, Properties, Occupancy rate, This month's income, Open maintenance, Arrears. This is the property manager's health check across all clients. Rows with arrears or open maintenance are highlighted.

**Single landlord view:** Identical to the Landlord dashboard (Section 4.3) but with the property manager's additional capabilities: ability to action items on behalf of the landlord, access to the landlord's full financial record, ability to add/remove properties and tenancies.

## 4.9 Accountant / Finance Ops Dashboard

### The Design Intention

The accountant deals in transactions, reconciliations, ledgers, and payouts. They need complete financial data with the precision of accounting software, but with the accessibility of a modern SaaS interface.

### Desktop Layout

**Above the fold:**

Financial summary strip: Total rent collected (MTD), Total payouts processed, Outstanding balances, Deferred income (future rent paid in advance), Refundable deposits held.

Below: Two tabs dominating the page layout.

**Transactions tab:** A complete transaction ledger. Columns: Date, Type (rent payment / payout / refund / deposit / fee), Reference, Amount (DM Mono Tabular, positive in green, negative in red), Status, Counterparty. Filterable by date range, transaction type, status, and counterparty. Bulk exportable to CSV and PDF. Column widths are fixed for all numeric columns — the table never reflows when sorting.

**Reconciliation tab:** A list of periods (months) with reconciliation status. For each period: expected income vs actual income, variance, and whether the period has been reconciled. Unreconciled periods have an "Reconcile →" action link.

**Payout processing view:** Shows all pending payouts to landlords. Each row: landlord name, amount, bank details, scheduled date, status. Batch processing: select multiple rows and process as a batch. A confirmation modal shows the total batch amount and requires acknowledgment before processing.

## 4.10 Admin / Super Admin Dashboard

### The Design Intention

The admin's actions have platform-wide consequences. The dashboard communicates system health with precision and surfaces the information needed to act on anomalies. It is not a business metrics dashboard — it is a system health dashboard with ethics at its centre.

### Desktop Layout

**Above the fold:**

System status strip: Active users (right now), API response time (average, last 5 minutes), Active transactions (in-flight), Failed events (in the last hour). Each metric has a status indicator: green for normal, amber for degraded, red for critical.

Below: four sections:

**Recent flagged events:** Any items automatically flagged by Kiki AI for admin review — KYC failures, suspicious transaction patterns, agency terms violations. Each item: severity badge, description, timestamp, action link.

**Agency overview:** A table of all registered agencies. Columns: Agency name, Agents, Properties, MTD revenue, Status, Joined date. Status can be: Active, Suspended, Under review. Filtering by status. Clicking an agency opens the agency detail page (full agency management view).

**Audit log:** The 20 most recent admin actions across the platform. Each entry: admin user, action description, timestamp, affected entity. The full audit log is accessible via "View full log →".

**Platform health charts:** API latency trend (last 24h), Active users trend (last 7d), Transaction volume trend (last 30d). These are purely informational — no actions in this section.

---

# SECTION 5: SCREEN-BY-SCREEN FLOWS

## 5.1 Tenancy Flow — Apply → Verify → Accept → Move-In

### Screen 1: Property Listing (Public)

The tenant finds the property through the public search. The listing page shows a full property detail view. The primary action button is "Apply for this property" (Teal CTA, LG size, sticky in the sidebar on desktop, sticky at the bottom of the screen on mobile). Secondary: "Request viewing" (secondary button). The application button is visually dominant — it is why the tenant is on this page.

**State: Already applied.** The button changes to "Application submitted — [date]" (success badge + secondary button styling). This prevents duplicate applications and communicates status.

### Screen 2: Application Flow (5 steps, wizard)

**Step 1 — Identity:** Full name, date of birth, current address (with address lookup autocomplete), nationality, right-to-rent status (UK citizens: checkbox; non-UK: document type selector). Progress bar at top showing 1/5.

**Step 2 — Employment:** Employment status (employee / self-employed / retired / student / other — large tap-target radio cards, not a dropdown). If employed: employer name, job title, annual income, employment start date. If self-employed: business name, trading start date, accountant contact. All inputs validated against the Kiki AI income assessment rules on submission.

**Step 3 — References:** Previous landlord reference (name, address, phone, email — optional if first renter, with a clear "First-time renter" option). Character reference (name, relationship, phone, email).

**Step 4 — Identity Verification:** KYC upload. Clear instruction: "Please take a clear photo of your passport or driving licence." Camera button or file upload. A live Kiki check runs in the background. Status shown: "Verifying identity... (this usually takes 30 seconds)." On success: green checkmark + "Identity verified." On failure: red alert + specific reason + retry option.

**Step 5 — Open Banking (optional but prominent):** "Share your bank statements to strengthen your application." A clear explanation: what is shared (3 months of transaction data), why (affordability verification), who sees it (agent and landlord only), and what happens after (data is deleted 30 days after tenancy decision). A large "Connect bank →" teal button. A smaller "Skip — I'll provide bank statements manually" text link below. This framing respects autonomy while communicating the value of the digital route.

**Confirmation screen (not a toast — a page-level state):** A full-screen confirmation. Large green checkmark icon (64px). "Application submitted" in H2. Property address and reference number. "What happens next:" three bullet points with timeline estimate. A "Save to PDF" link. A "Message the agent →" teal button.

### Screen 3: Agent Review (Agent-side)

On the agent's CRM, a new lead card appears in the "Qualified" stage with the application badge. Opening the application detail shows a structured review:

Left column: Applicant profile. Identity confirmed badge, income stated vs required, affordability ratio, Kiki AI screening report (risk band, risk factors, narrative explanation, right-to-rent confirmed). Open banking data shown as a 3-month income chart (bar chart showing transaction pattern by month) if consent given.

Right column: Application actions. "Shortlist" (secondary), "Reject" (secondary), "Accept →" (teal CTA). Rejection requires selecting a reason from a dropdown (insufficient income / failed right-to-rent / references unavailable / etc.) and optionally adding a note. The rejection reason triggers the correct rejection message template. Acceptance triggers the tenancy creation workflow.

### Screen 4: Tenancy Creation (Agent)

A wizard triggered by accepting an application. The wizard pre-populates all available data from the application.

**Step 1 — Tenancy details:** Start date, end date (or periodic), rent amount (pre-filled from listing), rent due day (1st–28th of month, select), deposit amount (calculated by default as 5 weeks' rent per UK law, editable), deposit protection scheme selection.

**Step 2 — Parties:** Tenant details (auto-filled from application). Additional tenants (up to 4 total). Guarantor (optional toggle, opens guarantor detail fields if toggled on).

**Step 3 — Document generation:** "Generate AST" button creates the Assured Shorthold Tenancy agreement using the tenancy details. A preview of the generated PDF is shown in a document viewer (LG modal or inline panel). Key terms are highlighted. Agent can review and edit before sending.

**Step 4 — Send for signing:** "Send for e-signature →" sends the document to all named parties via email and WhatsApp (if phone numbers provided). The agent sees a confirmation: "Document sent to 2 signatories. Awaiting signatures."

The tenancy record now appears in the agent's tenancy list with status "Awaiting signatures."

### Screen 5: E-Signing (All parties)

Each signatory receives an email and WhatsApp with a unique signing link. The signing experience:

A dedicated full-screen view (no nextroof navigation chrome — this is a document context, not an app context). The nextroof logo and a "Secure signing powered by nextroof" banner at the top. A progress indicator: "Your signature required on page 3 and page 7 of 12."

The document is displayed in a PDF viewer. Required fields are highlighted in yellow. A floating "Next required field →" button guides the user through the document.

At each required field: a modal or inline signature drawer opens. The user can: draw their signature (finger on mobile, mouse on desktop), type their name (rendered in a cursive font to visually distinguish from typewritten content), or upload a signature image.

After all signatures: a confirmation page. "Document fully signed." The signed PDF downloads automatically. Blockchain hash displayed with tooltip. "Return to nextroof →" button. The tenancy status updates in real-time for all parties.

### Screen 6: Move-In Checklist (Agent and Tenant)

When the tenancy start date arrives, a move-in checklist appears on both the agent's and tenant's dashboards.

Agent side: "Send keys," "Complete inventory," "Upload move-in photos," "Register deposit," "Set up standing order mandate." Each item is checkable with completion tracked.

Tenant side: "Receive keys," "Check meter readings," "Review inventory report," "Set up rent payment." Each item links to the relevant action.

The checklist is not mandatory — it is a guided best-practice flow. All items can be dismissed. The list disappears once all items are checked or dismissed.

## 5.2 Rent Payment Flow

### Tenant Journey

**Entry points:** The rent card on the home screen (Pay Now button). A push notification received when rent is due. A deep link from a WhatsApp reminder message.

**Screen 1 — Payment review:** The full-screen payment review. Large property address at top (context — the tenant knows exactly what they are paying). Rent amount in H1 (DM Mono). Due date. Payment method currently selected (showing card last 4 digits, or "Open Banking"). An "Edit" text link to change payment method. A legal disclaimer in Body-sm / Text-faint (payment will be processed within 1 business day).

A single large teal "Pay £[amount] →" button fills the width of the lower third of the screen. This button is the only action.

**Screen 2 — Processing:** The pay button triggers an immediate visual response: the button transforms into a loading state (spinner, "Processing payment..."). The screen does not navigate away during processing. A progress bar appears below the button with status messages: "Authorising..." → "Processing..." → "Confirming..."

If processing takes more than 3 seconds, the message updates to include a specific reason: "Verifying bank account..." or "Awaiting card issuer confirmation..." This specificity prevents user anxiety.

**Screen 3 — Confirmation (success):** A full-page transformation. The entire screen background transitions to a very subtle teal tint over 300ms. A large green checkmark icon (64px, animated fill from outline to solid over 400ms — the only 400ms animation permitted in the platform). "Payment confirmed" in H1. The amount paid (DM Mono). Transaction reference (DM Mono, copyable via tap). Date and time. "Your landlord has been notified." A "Download receipt →" link. A "Return home" button (secondary, below the fold).

This screen remains until the user navigates away. It does not auto-redirect. The user must consciously leave this screen — the permanence of the confirmation is part of its reassurance.

**Failure state:** If the payment fails, the button returns to active state and an alert banner appears above it: red-tinted, with the specific failure reason: "Your card was declined. Please check your card details or try a different payment method." A "Change payment method →" link in the banner. The Keal button remains available for a retry.

### Landlord/Agent Journey

A notification (push and in-app) arrives: "[Tenant name] paid £[amount] — [property address]." The notification taps through to the tenancy record, where the rent schedule now shows this month's payment as confirmed (teal, with a checkmark).

The financial ledger entry is created automatically. No landlord action required. The payout schedule updates to reflect the new payment.

## 5.3 Maintenance Flow

### Tenant: Reporting an Issue

**Entry point:** The "Fix" tab on the bottom navigation (mobile) or the maintenance widget on the home screen (one tap or click).

**Screen 1 — Category selection:** A grid of category tiles. 8 categories: Plumbing (pipe icon), Electrical (lightning icon), Heating/Gas (flame icon), Structural (building icon), Pest (bug icon), Appliances (settings icon), Doors/Windows (door icon), Other (plus icon). Tiles are 80px × 80px with the icon centred at 32px and the label in Body-sm below. Large, easy to tap with confidence.

**Screen 2 — Description:** A textarea with placeholder "Describe the issue — the more detail, the faster we can help you." A character counter (showing used/max). A photo upload button: "Add photos (optional)" — up to 4 photos. Each photo shows a thumbnail with a remove button. Below the textarea: a toggle "Is this an emergency?" (with tooltip: "Emergencies include gas leaks, flooding, or complete loss of heating in winter"). If toggled on: an amber alert appears: "Emergency requests are escalated immediately. For life-threatening emergencies, call 999 first."

**Screen 3 — Urgency selection:** If the emergency toggle was not used on the previous screen, a simple three-option screen: Emergency (red icon), Urgent (amber icon), Routine (teal icon). Large tap targets. One selection required.

**Screen 4 — Confirmation:** Summary of the request. Category, description (first 100 characters + "...more"), photos count, urgency. A single "Submit request →" teal button. Text below the button: "We'll confirm receipt within 2 hours and keep you updated."

**Submitted state (page-level transformation):** The same large confirmation pattern as the payment flow. Green checkmark. "Request submitted." Reference number (copyable). "What happens next:" three steps explaining the process (confirmation, contractor assignment, scheduling). A "View request status →" teal button. A "Message your agent →" ghost button.

### Agent/Landlord: Triage and Assignment

A notification arrives: "New maintenance request — [property address] — [urgency badge]."

**Maintenance detail page:** Full request information. Tenant photos displayed in a gallery. Kiki AI categorisation shown: "Kiki has classified this as: Plumbing — Leak repair, Urgency: Urgent. Estimated cost range: £150–£400."

The Kiki suggestion is advisory, not binding. The agent can override the category and urgency.

**Contractor assignment section (below request details):** A list of available contractors filtered by trade type and proximity. Each contractor row: name, trade, rating (star rating with count), distance, last job completion time, availability indicator (Available now / Next available: [date]). A single "Assign →" ghost button per row that becomes primary when hovered.

Assigning: A confirmation modal (SM size): "[Contractor name] will be notified immediately and given 2 hours to accept or decline. The tenant will be notified of the assignment." Two buttons: "Cancel" / "Assign contractor." On confirmation: the contractor receives a notification, the maintenance record status updates to "Contractor assigned," and the tenant receives a notification.

**If the contractor declines:** The maintenance record returns to "Finding contractor" status. The agent receives a notification. The system automatically tries the next highest-ranked contractor if auto-assignment is enabled.

### Contractor: Accepting and Completing

See Section 4.4 (Contractor Dashboard) for the acceptance flow.

On job acceptance: the contractor receives the full job pack — address, photos, description, urgency, contact details for agent, a link to navigate to the property. All information is available offline (cached on the device).

Stage progression from within the app:
- En route: one tap. The tenant is notified "Your contractor is on their way."
- On site: one tap. The time is logged.
- Work complete: requires uploading at least one photo. The photo upload is the gate — no photo = no completion. This is a quality control mechanism built into the UX.
- Invoice submitted: the form flow described in Section 4.4.

### Completion and Verification

When the invoice is submitted, the agent receives a notification with a review link. The agent reviews the completion photos and invoice. They can: Approve (triggers escrow release), Request amendment (sends a message to the contractor with specific feedback), Reject (requires a reason, triggers a re-quote flow).

On approval: the maintenance record status updates to "Resolved." The tenant is notified "Your maintenance request has been resolved." The tenant is shown a satisfaction survey (1–5 star rating + optional comment). The contractor receives a payment confirmation notification.

## 5.4 Payment Reconciliation Flow (Accountant)

**Entry point:** The Transactions tab on the Finance dashboard.

The accountant reviews transactions grouped by period. For a given period, all expected income (rent due) is listed alongside received income (rent paid). The variance column shows the difference. Transactions are automatically matched where possible (amount + reference number match). Unmatched transactions are flagged for manual review.

**Manual reconciliation:** Flagged transactions appear in a dedicated queue. Each item shows: the incoming transaction details (amount, date, sender reference, bank reference) and a search field: "Match to tenancy or charge." The accountant types a property address, tenant name, or reference number. Matching results appear instantly. They select the correct match. The reconciliation is recorded with the accountant's name and timestamp.

**Period close:** When all transactions for a period are reconciled, the accountant marks the period as reconciled. A confirmation modal: "Close [Month Year]? This will lock all transactions for this period and cannot be undone." Teal confirm, secondary cancel.

## 5.5 Compliance Flow

### Document Expiry Management

Compliance documents (Gas safety certificates, EPCs, electrical installation reports, HMO licences) have expiry dates. The compliance module tracks all documents across all properties and alerts at 90, 60, 30, and 7 days before expiry.

**Compliance overview:** A traffic-light table. Three sections: Overdue (red section header, red badges), Due within 30 days (amber section header, amber badges), Compliant (green section header, green badges). Each row: property address, document type, expiry date, days remaining, action link.

**Document renewal flow:** Clicking "Renew →" on a compliance item opens a drawer: document type confirmation, upload button, expiry date input, submission confirmation. On save: the document is logged, the compliance record updates, and the previous document is archived (not deleted — audit trail preservation).

## 5.6 Analytics and Reporting Flow

Analytics in nextroof serves four audiences with different questions:

**Agents:** Which leads are converting? What is my viewing-to-offer ratio? Which properties generate the most enquiries per day on market?

**Landlords:** What is my portfolio yield trending over time? Which properties are underperforming? What is my net income after all costs?

**Developers:** What is the absorption rate for each unit type? Am I on track for the projected sell-out date?

**Admins:** What is platform revenue trending? What is the KYC pass rate? Are there unusual transaction patterns?

Each analytics view shares common UX patterns:

A date range selector (top-right, always visible). A chart type toggle (when multiple visualisation types are available). A "Download as PDF" or "Export CSV" button. A Kiki AI "Get summary →" button that generates a plain-language narrative of the current chart data.

All charts use the same visual system: teal for primary series, navy for secondary, amber for comparison. Gridlines in Border colour at 30% opacity. Axis labels in Body-xs / DM Mono / Text-faint. Tooltip: white card, Level 3 shadow, teal left border.

---

# SECTION 6: INTERACTION LOGIC, STATES, AND TRANSITIONS

## 6.1 State Machine for Core Entities

Every core entity in nextroof has a defined state machine. The UI must accurately represent the current state and the available transitions from that state.

### Tenancy States

Pending (grey badge) → Active (green badge) → Periodic (teal badge, when fixed term ends and becomes month-to-month) → Notice given (amber badge) → Ending (amber badge, within 30 days of end) → Ended (slate badge) → Archived (slate badge, lighter).

From Active: can transition to Notice given (via formal notice), or directly to Ended (via early termination agreement). Cannot transition directly to Archived.

Transition events that require agent action: Pending → Active requires signed tenancy agreement. Ended → Archived requires deposit return processed.

### Payment States

Scheduled (slate badge) → Processing (blue badge) → Completed (green badge) → Failed (red badge) → Refunding (amber badge) → Refunded (slate badge).

From Failed: transition to Scheduled again (retry) or Cancelled (via agent action). From Processing: only transitions to Completed or Failed — never back to Scheduled.

### Maintenance Request States

Open (slate) → Assigned (blue) → Accepted (teal) → En route (teal, animated dot indicator) → On site (teal, animated dot) → Complete (amber, pending review) → Verified (green) → Paid (green, darker shade) → Archived (slate).

From Open: if no contractor accepts within 24 hours → system notification to agent. From Complete: agent must verify before payment releases.

## 6.2 Real-Time Updates

The platform uses WebSocket connections for real-time updates in specific contexts:

**Messaging:** All message delivery is real-time. No polling. The WebSocket connection persists for the session. On reconnection after network loss: messages sent while offline are queued and delivered in order on reconnect.

**Notifications:** Real-time for in-app notifications. The notification bell badge updates without page refresh.

**Tenancy dashboard (tenant):** The rent status on the tenant's home screen updates in real-time when a payment completes. The tenant does not need to refresh to see "Paid."

**Contractor job board:** New jobs appear in real-time on the contractor's available jobs list. A new job slides in from the top of the list with a brief highlight animation (the row has a teal tint for 2 seconds) to draw attention.

## 6.3 Form Auto-Save

All multi-step forms (tenancy application, new tenancy wizard, listing creation, KYC submission) auto-save every 30 seconds and on every step transition.

Visual indication: a discreet "Saved" indicator appears in Body-xs / Text-faint in the top-right of the form section, replacing the previous "Last saved: [time]" text. It fades in and remains until the next save event. It is never prominently visible — it is background reassurance, not a notification.

If the user closes the browser/app mid-flow: on return, the system detects the incomplete form and shows an inline banner at the top of the relevant page: "You have an unfinished [application / listing / KYC] from [date]. Continue?" with a "Resume" teal button and a "Discard" ghost button.

## 6.4 Optimistic Updates

For actions that are highly likely to succeed (adding a comment to a thread, marking a notification as read, saving a property, toggling a preference), the UI updates immediately before the API response confirms success. This makes the interface feel instantaneous.

If the optimistic update is wrong (the API returns an error), the UI rolls back the change and shows a toast: "Couldn't save — please try again." The rollback is accompanied by the state-change transition in reverse.

Optimistic updates are never used for financial transactions, document actions, or status transitions. These actions require confirmed server state before the UI updates.

---

# SECTION 7: ACCESSIBILITY AND RESPONSIVENESS

## 7.1 Accessibility System

### Colour Contrast Minimum Requirements

All text must meet the following contrast ratios against their background:

Body text and larger (14px+): 4.5:1 minimum. This includes all standard interface text, form labels, badge text, button labels, navigation items. Verified at design time using contrast calculation tools.

Large text (18px+ regular, 14px+ bold): 3:1 minimum. Applied to major headings on coloured backgrounds.

Non-text indicators (focus rings, status borders, required asterisks): 3:1 minimum against adjacent colours.

Critical pairings that must be pre-validated before any design is considered complete: teal text on white (#0E7490 / #FFFFFF = 4.6:1 — passes). Navy text on white (#0F2942 / #FFFFFF = 14.2:1 — passes). Success text on success surface (#065F46 / #F0FDF4 = 7.1:1 — passes). Warning text on warning surface (#92400E / #FFFBEB = 8.4:1 — passes). Danger text on danger surface (#991B1B / #FEF2F2 = 8.1:1 — passes). Text-muted on white (#64748B / #FFFFFF = 4.6:1 — passes, just).

### Focus Management Protocol

Focus must always be visible and always logical.

The system-wide focus indicator is: 2px solid teal outline, 2px offset, 4px border radius. This indicator is never suppressed with `outline: none` without a visible replacement. The only acceptable alternative to the default focus indicator is a custom focus ring of equal or greater visibility.

Modal and drawer focus management: on open, focus moves to the first interactive element. On close, focus returns to the element that triggered the open. For operations that remove the triggering element (e.g., a delete modal that deletes the button's parent), focus falls to the nearest logical parent element.

Skip navigation: a "Skip to main content" link is the first focusable element on every web page. It is visually hidden until focused, at which point it appears as a teal-background white-text button anchored to the top of the viewport.

### Screen Reader Protocol

All images have meaningful alt text or `alt=""` for decorative images. Property photos: alt text includes the property address. Avatar photos: alt text is the person's name. Icons in buttons: the icon is `aria-hidden="true"`, the accessible name comes from the button's text or `aria-label`.

Status updates (payment confirmed, form submitted, real-time notifications): use `aria-live` regions. `role="status"` for non-urgent updates (polite). `role="alert"` for urgent updates (assertive). All toasts use the appropriate live region type.

Loading states: `aria-busy="true"` on the container being loaded. `aria-label="Loading [specific content type]"` on the skeleton container. When loading completes, `aria-busy` is removed and a live region announces the completion: "Properties loaded — [N] results."

Form validation: error messages are associated via `aria-describedby`. When validation runs: the first erroneous field receives focus, and its error message is read by the screen reader.

## 7.2 Responsive Design System

### Breakpoint Logic

The breakpoints are not just size thresholds — they represent qualitative shifts in interface paradigm.

**Below 640px (Mobile):** Single-column layout throughout. Bottom navigation primary. All modals become bottom sheets. No persistent sidebar. Tables replaced by list-view cards or horizontal scrolling tables (with a "scroll right →" indicator when content is wider than screen). Form fields full-width. Charts simplified to most essential data set.

**640px–1023px (Tablet):** Two-column layouts where appropriate. Icon-only sidebar at 64px. Bottom navigation replaced by sidebar navigation. Modals maintain their centred desktop design (not bottom sheets). Tables maintain full column display. Charts display standard complexity.

**1024px and above (Desktop):** Three-column layouts possible. Full 256px sidebar. Topbar with full search. All features at full capability. No mobile adaptations present.

### Content Priority by Breakpoint

Content priority rules govern which elements appear at each breakpoint. When space is reduced, content is not simply scaled — it is prioritised.

**Properties grid:** 3-column at xl+, 2-column at lg, 1-column at sm and below. The grid never tries to fit 3 columns on mobile — it shows one column at full width.

**Dashboard stat cards:** 4-across at xl+, 2-across at md, horizontal scroll at sm and below (cards remain at minimum 160px wide, user scrolls to see all).

**Data tables:** All columns at xl+. At md: secondary columns (created date, ID, rarely-needed details) hide. At sm: only the most essential 2–3 columns remain; all others are accessible via row expansion.

**Side-by-side panels:** Full side-by-side at lg+. Stacked vertically at md. The secondary panel (sidebar content) moves below the primary panel — not hidden.

### Platform-Native Adaptations

**iOS-specific:** The nextroof iOS application uses SF Pro Rounded as the display font substitute for DM Sans at heading sizes (DM Sans is available but SF Pro Rounded is preferred for its system font performance and True Type rendering). All navigation transitions use iOS-native push animations where possible. Long-press on property cards reveals a context menu (iOS UIContextMenuConfiguration) with Quick Actions: Save, Share, Request Viewing. The keyboard toolbar above the iOS keyboard includes a "Done" button on all form inputs.

**Android-specific:** Material Design ripple feedback is used on all touchable elements. The ripple colour is teal-tinted (#0E7490 at 0.2 opacity) to maintain brand coherence within the Material interaction model. The Android back gesture (swipe from left edge) is handled correctly throughout — navigating back, not dismissing (except for modals and drawers, which dismiss on back gesture). The status bar is transparent, with content-appropriate icon tinting (light icons on dark surfaces, dark icons on light surfaces).

**PWA-specific:** The PWA install experience uses a custom install banner (not the browser's default prompt). The banner appears at the bottom of the screen after the user's third visit, or after their first interaction with a "paid feature" (e.g., attempting to pay rent). The banner: nextroof logo, "Install nextroof for instant access" text, Install button (teal), Not now link. The banner is permanently dismissible ("Don't show again" — stored in localStorage).

Offline mode: a service worker caches the most recently accessed pages. When offline, the platform remains viewable. Actions that require network (payments, form submissions) show an inline message: "This action requires an internet connection. We'll submit automatically when you reconnect." The offline queue shows in an amber banner at the top of all pages while offline: "You're offline — [N] actions queued." On reconnect, the queue processes silently and a success toast confirms.

---

# SECTION 8: NAVIGATION SYSTEM

## 8.1 Information Architecture

The global information architecture is a three-tier hierarchy:

**Tier 1 — Platform level:** The nextroof platform. A user navigates here via the topbar logo or home/dashboard link.

**Tier 2 — Module level:** The primary modules (Properties, Tenancies, Maintenance, Payments, Messages, etc.). A user navigates between modules via the sidebar or bottom navigation.

**Tier 3 — Record level:** A specific property, tenancy, maintenance request, lead, or document. A user navigates to a record from a module-level list view.

There is no Tier 4 in the primary navigation. All detail levels below a specific record (e.g., a specific payment within a tenancy within a property) are accessible via tabs, drawers, or expandable rows within the Tier 3 view — not via further navigation pushes. This keeps the navigation stack shallow and the breadcrumb trail legible.

## 8.2 Role Navigation Maps

Each role has a defined navigation set. The navigation set is fixed at login and does not change mid-session.

**Tenant navigation (4 items + utility):**
Tier 2: Home, My Tenancy, Pay Rent, Maintenance, Messages.
Utility: Notifications (topbar bell), Profile & Settings (topbar avatar).

**Agent navigation (8 items + utility):**
Tier 2 groups:
WORKSPACE: Dashboard, CRM / Pipeline, Properties, Tenancies, Viewings, Messaging.
TOOLS: Kiki AI, Boosted Listings.
FINANCE: Wallet, Contracts.
SETTINGS: Notifications, Profile, Security.

**Landlord navigation (6 items + utility):**
Tier 2: Dashboard, My Properties, Tenancies, Maintenance, Finances, Reports.
Utility: Notifications, Profile.

**Contractor navigation (4 items):**
Tier 2: Available Jobs, My Work, Wallet, Profile.

**Developer navigation (5 items + utility):**
Tier 2: Dashboard, My Projects, Unit Inventory, Investor Analytics, Mortgage Tools.
Utility: Kiki AI, Wallet, Notifications.

**Investor navigation (4 items + utility):**
Tier 2: Portfolio, ROI Calculator, Market Intelligence, Saved Properties.
Utility: Notifications, Profile.

**Property Manager navigation (7 items + utility):**
Tier 2: Client Dashboard (with client selector), Properties, Tenancies, Maintenance, Finance, Compliance, Reports.

**Accountant navigation (5 items):**
Tier 2: Transactions, Reconciliation, Payouts, Invoices, Reports.

**Admin navigation (all items + admin panel):**
All agent items + Admin Panel (agency management, user management, audit log, system health).

## 8.3 Deep Linking

All nextroof URL paths are deep-linkable and shareable. A URL contains enough information to navigate directly to any entity in the system, provided the requesting user has permission.

URL structure: `/dashboard/[module]/[record-id]?[context-params]`

Examples: `/dashboard/tenancies/T-2024-0847` opens the specific tenancy record. `/dashboard/maintenance/M-2024-0123?tab=quotes` opens the maintenance request at the quotes tab. `/dashboard/crm/leads/L-2024-0456` opens the specific lead in the CRM.

If a user attempts to access a deep link without permission, they see a permission gate screen (not a 404): "You don't have permission to access this record. If you believe this is an error, contact your administrator." with a "Return to dashboard →" button.

## 8.4 Command Palette (⌘K / Ctrl+K)

The command palette is the fastest navigation path in the platform. It is available on all pages, at all times, for users on desktop.

**Trigger:** ⌘K on Mac, Ctrl+K on Windows/Linux, or clicking the search icon in the topbar.

**Design:** Full-screen overlay (backdrop blur 4px, rgba black 0.4). A centred input field, 640px wide, white background, 16px border radius, Level 4 shadow. The field auto-focuses. Placeholder: "Search nextroof — properties, leads, tenancies, or type a command..."

**Results:** Appear below the input in grouped sections. Each group has a Label-caps header. Maximum 4 results per group. Results navigate via arrow keys (active result highlighted in Surface Muted background with a left teal border). Enter navigates to the result. Esc closes the palette.

**Result groups (in order):**
Recent (last 5 visited records, shown when no query is entered).
Properties (matched by address, postcode, or reference).
Leads (matched by name or contact number).
Tenancies (matched by address, tenant name, or reference).
Maintenance (matched by address or description).
Actions (shortcuts: "New lead," "Add property," "Schedule viewing," "Pay rent").

**Command shortcuts (typed with a > prefix):** >new lead, >add property, >pay rent, >schedule viewing. These open the relevant creation flows directly.

---

# SECTION 9: ENTERPRISE SCALABILITY AND MULTI-MARKET DESIGN

## 9.1 Multi-Tenant Architecture Design Implications

nextroof operates as a multi-tenant SaaS platform. Each agency is a tenant in the system. The design must support this without each agency having a custom design:

All agencies share the same design system. The agency identity is expressed through: the agency logo in the sidebar header (replacing or accompanying the nextroof logomark in white-label or co-branded contexts), the optional agency accent colour applied to the sidebar background (if the agency provides a brand colour, it is applied at 15% opacity over the navy sidebar background — maintaining nextroof brand while providing agency identity).

Data isolation is absolute and invisible. An agent at Agency A never sees Agency B's data. The design does not need to communicate this — the absence of crossed data is sufficient. But: audit trails, data export, and compliance views must always show the agency context alongside the record.

## 9.2 Multi-Market Currency and Locale

The platform serves six markets. The design system handles currency and locale automatically, without requiring the user to configure it.

Each user account has a home market (set during onboarding, changeable in Settings). The platform defaults all financial display, date formatting, and regulatory language to the home market.

Currency display rules: The currency symbol or code is always shown with any financial value. In UK: "£1,850 / month." In Nigeria: "₦4,200,000 / year." In Ghana: "₵22,500 / month." In Kenya: "KSh 85,000 / month." In South Africa: "R12,500 / month." In UAE: "AED 4,800 / month."

When viewing a property in a different market from the user's home market, a currency conversion indicator appears: "(approx. £1,200 / month)" in Body-sm / Text-faint. This is a convenience indicator, not a financial commitment.

Date formats: en-GB for UK users (14 Feb 2025), en-NG for Nigeria (14/02/2025). No US-style MM/DD/YYYY anywhere in the platform — it creates ambiguity for international users who cannot distinguish month from day in this format.

Legal and regulatory language adapts by market. The AST (Assured Shorthold Tenancy) is UK-specific. Nigerian tenancies use local tenancy agreement terminology. Compliance requirements (gas safety certificates, EPC ratings) are UK-specific features shown only to UK-market users.

## 9.3 Audit Trail Design

Every action on the platform that affects another party (a tenancy, a payment, a document, a compliance record) generates an immutable audit log entry. The design surfaces this in three ways:

**Record-level:** Every record (tenancy, property, maintenance request) has an "Activity" tab or section showing all events on that record: who did what, when, from what device. The activity feed is chronological, newest first. Events use the system icon set (see 2.4) with a description in Body format and a timestamp in Body-xs / DM Mono.

**Admin-level:** The admin's audit log shows all admin actions across the platform. Non-admin users cannot see the admin audit log.

**Export:** Any audit trail can be exported as a PDF (formatted as a formal log document with nextroof header, date range, and paginated table) or CSV (for compliance evidence requirements). The export includes the nextroof digital signature confirming the log's integrity.

## 9.4 Scalability Mindset

### Navigation Scalability

The sidebar navigation is designed to hold up to 12 items per role without becoming unwieldy. Beyond 12 items, a second-level navigation layer is introduced: a sub-navigation strip below the topbar, visible when a parent module is selected. This keeps the sidebar clean while supporting deep feature sets.

### Data Volume Scalability

Tables handle large datasets via virtualised rendering — only the visible rows are in the DOM. On very large datasets (1000+ rows), a "Load more" pattern replaces pagination to avoid the complexity of maintaining page-level state across data mutations.

Search is always available within any list view of significant length. A search field appears above the list, filtering the visible items in real-time (client-side for local data, debounced server-side for remote data).

### Team and Permission Scalability

As agencies grow, the team management system must scale. The design supports: agency-level roles (Senior Agent, Junior Agent, Viewing Assistant, Compliance Officer), custom permission groups (visible in Settings / Team), and individual permission overrides.

Permission changes take effect immediately. When a user's permissions change mid-session, their navigation updates on next page load (not instantly — instant updates could cause confusing mid-session shifts). A banner informs them: "Your permissions have been updated. Please refresh to see changes."

---

# SECTION 10: CHANGELOG AND DESIGN GOVERNANCE

## 10.1 Version Control for Design Decisions

Every change to the NDLS (nextroof Design Language System) follows a documented process. The document itself is versioned:

**Major version (e.g., 1.0 → 2.0):** Breaking changes. A colour system overhaul, a navigation restructure, a fundamental component pattern change. Requires a migration guide for existing implementations.

**Minor version (e.g., 1.0 → 1.1):** Additive changes. New components, new states for existing components, new role-specific patterns. Does not break existing implementations.

**Patch version (e.g., 1.0 → 1.0.1):** Corrections. A contrast ratio that fails validation. An icon that was assigned the wrong semantic meaning. A spacing value that was inconsistently documented. Corrections are applied immediately and noted in the changelog.

## 10.2 Governance Model

**Design System Owner:** One designated person (typically the Lead Product Designer) holds authority over changes to the NDLS. They are the final decision-maker when design decisions are in dispute.

**Contribution process:** Any team member can propose a change to the NDLS by creating a design proposal document. The proposal must include: current state, proposed change, rationale (with reference to a design principle or user need), and impact assessment (which existing components or screens are affected). Proposals are reviewed weekly.

**Deprecation protocol:** No component is removed from the NDLS without a 3-sprint deprecation period. During deprecation: the component is marked as deprecated in the library, a migration guide is published showing the replacement, and the existing component continues to function. After 3 sprints: the component is removed.

## 10.3 Design–Development Alignment

The NDLS Figma library and the codebase component library must maintain 1:1 alignment. The alignment principle: every Figma component has a corresponding code component with the same name, same variant names, and same prop names.

When the design system is updated: the Figma component is updated first. The component's annotation includes the exact CSS token values (not hex values — token names). Developers implement using the tokens, not by looking up hex values from the Figma colour swatches.

Weekly design–development sync: a 30-minute session reviewing any NDLS changes from the previous week. Design explains the change and rationale. Development confirms feasibility and flags technical constraints. Conflicts are resolved in the session, not async.

---

# APPENDIX: THE THREE ACID TESTS

This document represents the complete nextroof Design Language System and UI/UX architecture. Every element, every decision, every component specification is anchored to the three acid tests established in the meta-prompt:

**Can a first-time tenant pay their rent without instructions?**

The answer must be yes. The Pay Now button is on the home screen. The payment flow is three steps. The confirmation is permanent and clear. There is no way to complete the payment flow and be uncertain whether the payment succeeded.

**Can a landlord new to the platform find out who owes them money in their first thirty seconds?**

The answer must be yes. The total arrears figure is the most prominent red element on the landlord's dashboard. If it reads £0, the landlord knows in three seconds that all is well. If it reads any other amount, it is the first element their eye goes to. The arrears breakdown is one click away.

**Can a contractor who has never used this platform before accept their first job entirely from a notification?**

The answer must be yes. The notification arrives. It contains enough information for the contractor to decide (property, trade, urgency, amount, distance). The notification tap-through lands on the job card with the Accept button visible above the fold. One tap. Confirmed. The contractor did not need to log in from the sign-in page, navigate to the jobs section, find the right job, and then accept. The deeplink handles all of that.

If at any point in the implementation process, a design decision is made that would change the answer to any of these three tests from yes to uncertain, that decision must be reviewed against this document. The answer must remain yes. That is the standard.

---

*nextroof Design Language System (NDLS) v1.0*  
*Based on: nextroof Autonomous UI/UX Design Meta-Prompt*  
*Scope: Web (PWA), iOS, Android — All 10 user roles*  
*Classification: Design Intelligence Document — No Code*

