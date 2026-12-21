'use client';

import * as React from 'react';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useIsDesktopOverlay } from '@/hooks/useMediaQuery';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

export interface AppBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  /** When false, blocks dismiss via overlay / drag / escape (e.g. AI loading). */
  dismissible?: boolean;
  /** Extra classes for the sheet / dialog content surface. */
  contentClassName?: string;
  /** Hide the mobile drag handle (Dialog already has its own). */
  hideHandle?: boolean;
  /** Hide the built-in close (X) button. */
  hideCloseButton?: boolean;
}

/**
 * Responsive overlay: Vaul Drawer (gesture bottom sheet) on mobile,
 * centered Dialog on sm+ desktop. Use for action/content sheets.
 */
export function AppBottomSheet({
  open,
  onOpenChange,
  children,
  dismissible = true,
  contentClassName,
  hideHandle = false,
  hideCloseButton = false,
}: AppBottomSheetProps) {
  const isDesktop = useIsDesktopOverlay();

  // Wait for client media query so we pick Drawer vs Dialog correctly.
  if (isDesktop === null) {
    return null;
  }

  if (isDesktop) {
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!dismissible && !next) return;
          onOpenChange(next);
        }}
      >
        <DialogContent
          className={cn(
            hideHandle && '[&>div:first-child]:hidden',
            hideCloseButton && '[&>button.absolute]:hidden',
            contentClassName
          )}
          onEscapeKeyDown={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (!dismissible) {
              event.preventDefault();
              return;
            }
            const target = event.target;
            if (
              target instanceof Element &&
              (target.closest('[data-radix-popper-content-wrapper]') ||
                target.closest('[data-radix-select-viewport]') ||
                target.closest('[role="listbox"]'))
            ) {
              event.preventDefault();
            }
          }}
          onInteractOutside={(event) => {
            if (!dismissible) event.preventDefault();
          }}
        >
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (!dismissible && !next) return;
        onOpenChange(next);
      }}
      dismissible={dismissible}
      shouldScaleBackground
    >
      <DrawerContent
        hideHandle={hideHandle}
        className={cn('gap-0 overflow-y-auto', contentClassName)}
      >
        {!hideCloseButton && dismissible && (
          <DrawerClose className="absolute right-4 top-4 z-10 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DrawerClose>
        )}
        {children}
      </DrawerContent>
    </Drawer>
  );
}

export function AppBottomSheetHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const isDesktop = useIsDesktopOverlay();
  if (isDesktop) {
    return <DialogHeader className={className} {...props} />;
  }
  // Mobile (or pre-mount): Drawer header styles are safe for both.
  return <DrawerHeader className={cn('text-left', className)} {...props} />;
}

export function AppBottomSheetFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const isDesktop = useIsDesktopOverlay();
  if (isDesktop) {
    return <DialogFooter className={className} {...props} />;
  }
  return <DrawerFooter className={className} {...props} />;
}

export function AppBottomSheetTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogTitle>) {
  const isDesktop = useIsDesktopOverlay();
  if (isDesktop) {
    return <DialogTitle className={className} {...props} />;
  }
  return <DrawerTitle className={className} {...props} />;
}

export function AppBottomSheetDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogDescription>) {
  const isDesktop = useIsDesktopOverlay();
  if (isDesktop) {
    return <DialogDescription className={className} {...props} />;
  }
  return <DrawerDescription className={className} {...props} />;
}

export { DialogClose as AppBottomSheetClose, DrawerClose };
