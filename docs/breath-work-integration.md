# Breath Work — ZeusTek integration

Requested on 1 December 2026: integrate the dry breath practice trainer into the ZeusTek Diving navigation and theme, after reviewing current GitHub code.

The candidate starts from GitHub main `a1b82a3cab6f4aabce78606426b6d8ed2dc7a2d7` (1.0.114, PR #105). The older local 1.0.105 checkout is preserved. Newer phone/offline work, rich-text dependencies, cylinder sorting and existing release records are retained.

## Navigation and interface

- Adds the **Breath Work** workflow section with overview, Dry Practice, Skills & Demos, Practice Journal, and Safety & Guidance.
- Uses the existing workflow destination parser and history, sidebar/mobile drawer, shared shell and authentication. Each view has a `/?section=...` deep link. `/breathwork` redirects to the integrated overview.
- The phone interface offers Breath Work from More through its existing full-interface transition, preserving its draft and pending-write safeguards. Full-interface Breath Work is responsive; it does not claim to be part of the phone interface's offline download groups.
- Removes the separate Still identity, sidebar and light palette. Controls, panels, typography, borders, focus and 44-pixel targets use existing `--zt-*` and `--brand-*` tokens. Existing approved navigation artwork remains unchanged; new routes use the existing vector fallback.
- Reuses `AccessibleDialog`, `useRecordRefresh`, `recordNavigation`, the canonical store and the shell's sync/status controls. No replacement backend or database is added. The workspace is lazy-loaded.

## Practice and privacy

The trainer retains natural breathing, a body scan, supervised gentle holds, four illustrated educational skill demos, explicit session saving, comfort/notes, JSON export and confirmed deletion. The additive `breath-practice` record kind uses existing account isolation, mutation history/outbox, sync and backup/restore.

Holds require acknowledgement of a trained, attentive buddy and a dry supported position. Defaults are three 15-second holds, each followed by 90 seconds of recovery, after 60 seconds of normal breathing. App caps and fixed recovery periods are product choices, not medically validated safe limits for an individual. No hyperventilation, escalating maximal tests, lung packing or forced empty-lung exercises are provided. The app cannot observe a participant or verify a buddy's competence.

Stop and Escape end practice immediately. Closing an active session first stops it. Ending a hold early starts the complete following recovery. Hidden/suspended pages stop practice. The shared navigation guard also stops an active session and retains its unsaved reflection before navigation. Existing root authentication protects all integrated views. No live owner data is written by local testing.

## Version and delivery

The GitHub candidate is 1.0.115. The existing changelog and aligned static/phone-shell cache names advance to v62. No hosting identity, household permissions, protected calculation implementation, approved icon file or production record is changed.

Local validation: **1,817 tests / 257 files PASS**, TypeScript PASS, changed-feature lint PASS, production/PWA build PASS, and deterministic 21st UI review **zero findings**. All nine protected calculation files match their canonical Git blob hashes, and all 31 supplied navigation artworks retain their existing byte checks. Initial Windows checkout CRLF conversion was corrected to exact Git blob bytes for local verification; calculation source and the hash manifest are unchanged.

Browser verification used the real ZeusTek shell: navigation/deep links, skill steps, unchecked buddy gate, active-session Back interception, journal save/reload, and 320/390/820/1440-pixel layouts. The new workspace rendered the existing Inter typography, #121212 cards, orange primary controls and aqua accents. Narrow hold settings use two columns with full-width recovery to retain readable selected values. Native browser screenshots were inspected. Tests and demo records used the local Sites preview identity only.

A GitHub source update alone does not publish the separately hosted Sites application. The repository has no GitHub Actions deployment workflow.
