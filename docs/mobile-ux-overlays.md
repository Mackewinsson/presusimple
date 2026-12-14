# Mobile UX: overlays and native feel

Conventions for keeping the SinFuga PWA feeling like a native mobile app.

## Overlay primitives

| Use case | Component | Notes |
|----------|-----------|--------|
| Action / content sheets (AI review, invites, prompts, tutorials) | `AppBottomSheet` (`components/ui/app-bottom-sheet.tsx`) | **Drawer (Vaul)** below `sm`, centered **Dialog** at `sm+`. Supports drag-to-dismiss on mobile. |
| Destructive confirms | `AlertDialog` | Keep; already slides up as a sheet on mobile. |
| Non-dismissible progress (AI parsing) | `AppBottomSheet` with `dismissible={false}` | See `AITransactionLoading` / `AILoading`. |

Do **not** force centered mobile modals with `top-[50%] translate-y-[-50%]` overrides unless there is a strong product reason. Prefer the default sheet pattern.

### Shared Drawer rules

- Z-index `z-[110]` so sheets cover `MobileBottomTab` (`z-[100]`).
- Safe-area bottom padding via `pb-[max(1rem,env(safe-area-inset-bottom))]`.
- Max height `max-h-[92dvh]` with internal scroll for tall content.

## Related native polish

- **Toasts**: Sonner `position="bottom-center"` with offset above the tab bar (`Providers.tsx`).
- **Keyboard**: sticky CTAs use `KeyboardAwareSticky` + `useViewportHeight`.
- **Lists**: expense rows support swipe-to-reveal delete on mobile (`ExpenseItem`).
- **Refresh**: `PullToRefresh` on budget and history mains.
- **Haptics**: `lib/haptics.ts` (`triggerHaptic`) — no-op when Vibration API is unavailable.

## Adding a new sheet

1. Import `AppBottomSheet` (+ Header/Title/Description as needed).
2. Control with `open` / `onOpenChange`.
3. Pass `contentClassName` for width (`sm:max-w-md`) and padding.
4. Use `dismissible={false}` only for blocking progress states.
