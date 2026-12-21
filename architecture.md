# Almasi Skin — Architecture & Design

## Product direction
Almasi Skin is a premium South African skincare technology brand that helps people understand their skin and make more confident decisions through AI-powered skin analysis, education, personalised recommendations, and an integrated product ecosystem.

## Design movement
**Trust-first product marketing** — a disciplined B2C technology website that combines the credibility of a SaaS product page with the warmth of a skincare brand.

## Core principles
- Lead with the business value and the consumer problem before showing brand personality.
- Use a clear conversion hierarchy: one primary action, supporting proof, then capabilities.
- Keep interface patterns consistent: compact labels, square-edged buttons, restrained cards, and predictable section spacing.
- Use South African warmth through teal, muted gold, and botanical neutrals without letting decoration compete with the product story.

## Color philosophy
Off-white is the canvas: clean, calm, and more approachable than pure white. Deep teal provides trust and legibility. A controlled violet accent connects to the Almasi identity, while muted gold is reserved for labels, proof points, and calls to attention.

Palette: `#F8F8F6` off-white, `#FFFFFF` white, `#182326` ink, `#0E5F61` teal, `#083F42` deep teal, `#736189` violet, `#B48743` muted gold, `#EEF3F1` soft mint.

## Layout paradigm
A conventional multi-page business website architecture: a focused home page for positioning, a dedicated Digital Skin page for Digital Skin, a Products page for the connected ecosystem, an About page for story/team/achievements, and a Contact page for enquiries and partnerships. Each page has one job, a page-specific hero, consistent navigation, and clear next actions.

## Signature elements
1. **Product preview window** — a grounded dashboard concept in the hero that makes the platform tangible.
2. **Trust strip** — a horizontal statement of the four capabilities Almasi combines.
3. **Capability cards** — consistent, information-first cards that make the platform understandable at a glance.

## Interaction philosophy
Interactions should clarify the path through the business story. Navigation uses smooth scrolling and a compact mobile menu. Buttons have a restrained lift and a clear arrow affordance. Scroll reveals are subtle and never hide essential content.

## Animation
Use short, low-amplitude transitions: 400–600ms opacity/translate reveals and 200ms hover states. Do not animate the core product preview continuously. Respect `prefers-reduced-motion` by disabling reveal motion.

## Typography system
Use modern sans-serif type throughout: `DM Sans` for headings and `Manrope` for navigation, body copy, labels, and UI. Headings are bold, compact, and sentence-cased. Labels use uppercase tracking. Body copy stays between 13–17px with a relaxed line-height.

## Brand essence
**Positioning:** Personalised skincare intelligence for people who want to understand their skin before they buy another product.

Personality: **considered, intelligent, optimistic**.

## Brand voice
Headlines are direct and quietly poetic. CTAs feel like a next step, not a hard sell. Avoid generic tech language and miracle claims.

Example lines:
- “Better skin decisions start with better information.”
- “From first assessment to everyday routine.”

## Wordmark & logo
Use a custom-feeling wordmark lockup: a serif “Almasi” with a small orbital star mark above the final letters, paired with a compact uppercase `SKIN / INTELLIGENCE` descriptor. The mark can be recreated in CSS/SVG for the prototype and replaced by the final brand asset later.

## Signature brand color
**Almasi Plum — `#75537F`**. It owns the space between botanical violet and digital intelligence, and should appear in the logo mark, key headings, scan UI, and primary CTA accents.

## Technical approach
The site is a Vite + vanilla JavaScript multi-page site. It uses five semantic HTML pages, shared CSS custom properties, shared navigation/footer components repeated per page, and IntersectionObserver reveals. The contact form posts to a PHP endpoint on cPanel, which validates enquiries and sends authenticated SMTPS email with PHPMailer. Credentials and rate-limit storage live outside the public document root. See `README.md` for deployment and configuration. The route manifest is served at `/manus-routes.json` for the Webdev runtime.
