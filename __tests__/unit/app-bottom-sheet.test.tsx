/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, act } from "@testing-library/react";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";

describe("AppBottomSheet", () => {
  beforeEach(() => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  });

  it("renders sheet content when open on mobile", async () => {
    render(
      <AppBottomSheet open onOpenChange={() => {}}>
        <AppBottomSheetHeader>
          <AppBottomSheetTitle>Sheet title</AppBottomSheetTitle>
          <AppBottomSheetDescription>Sheet body</AppBottomSheetDescription>
        </AppBottomSheetHeader>
      </AppBottomSheet>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("Sheet title")).toBeTruthy();
    expect(screen.getByText("Sheet body")).toBeTruthy();
  });

  it("does not render content when closed", async () => {
    render(
      <AppBottomSheet open={false} onOpenChange={() => {}}>
        <AppBottomSheetTitle>Hidden title</AppBottomSheetTitle>
      </AppBottomSheet>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByText("Hidden title")).toBeNull();
  });
});
