# Mobile UX: overlays and native feel

Conventions for keeping the SinFuga PWA feeling like a native mobile app.

**Desktop must stay unchanged.** Gate mobile-only behavior with `useIsMobileChrome()` (`max-width: 767px`, same as `MobileHeader`). Overlays use `AppBottomSheet` (Drawer below `sm`, centered Dialog at `sm+`). Do not apply pull-to-refresh, swipe transforms, or keyboard lift padding on desktop.

## App shell

| Piece | Location | Notes |
|-------|----------|--------|
| Mobile header | `MobileAppShell` → `MobileHeader` | Sticky + `.safe-area-top`; returns `null` on desktop (`useViewport`). History / settings / advisor icons on budget home. |
| Transaction add | `DailySpendingTracker` tabs | Primary add/AI/history live on the budget page — no bottom tab bar or separate Add entry in chrome. |
| Page enter | `.page-enter` in `globals.css` | Mobile-only (`max-width: 767px`) |

## Overlay primitives

| Use case | Component | Notes |
|----------|-----------|--------|
| Action / content sheets (AI review, invites, prompts, tutorials) | `AppBottomSheet` (`components/ui/app-bottom-sheet.tsx`) | **Drawer (Vaul)** below `sm`, centered **Dialog** at `sm+`. Supports drag-to-dismiss on mobile. |
| Destructive confirms | `AlertDialog` | Keep; already slides up as a sheet on mobile. |
| Non-dismissible progress (AI parsing) | `AppBottomSheet` with `dismissible={false}` | See `AITransactionLoading` / `AILoading`. |

Do **not** force centered mobile modals with `top-[50%] translate-y-[-50%]` overrides unless there is a strong product reason. Prefer the default sheet pattern.

Unused shadcn `Sheet` / `Popover` scaffolds were removed; prefer `AppBottomSheet` or `Dialog` / `AlertDialog`.

### Shared Drawer rules

- Z-index `z-[110]` so sheets sit above sticky header chrome.
- Safe-area bottom padding via `pb-[max(1rem,env(safe-area-inset-bottom))]`.
- Max height `max-h-[92dvh]` with internal scroll for tall content.

## Related native polish (mobile chrome only)

- **Splash**: cold-open logo splash in standalone PWA (`PWASplashScreen` + early-paint script in `app/layout.tsx`). Once per session; desktop/browser tabs skip it. iOS also has static `startupImage` splash assets under `public/splash/`.
- **Safe area (top)**: `.safe-area-top` on `MobileHeader`; standalone `body` top inset when no header (auth/landing). Prefer `constant()` then `env()`.
- **Toasts**: `MobileAwareToaster` — bottom-center + home-indicator offset below `md`; desktop keeps default Sonner placement.
- **Keyboard**: `KeyboardAwareSticky` (+ optional `stickyOnMobile`) only lifts / pins when `useIsMobileChrome()`.
- **Lists**: swipe-to-reveal delete on mobile only (`ExpenseItem`); desktop keeps icon delete.
- **Refresh**: `PullToRefresh` is a no-op wrapper on desktop (children only).
- **Haptics**: `lib/haptics.ts` — light feedback on save/delete/confirm; no-op when Vibration API is unavailable.

## Adding a new sheet

1. Import `AppBottomSheet` (+ Header/Title/Description as needed).
2. Control with `open` / `onOpenChange`.
3. Pass `contentClassName` for width (`sm:max-w-md`) and padding.
4. Use `dismissible={false}` only for blocking progress states.
