import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, within, act } from "@testing-library/react";

const mockStartRecording = jest.fn();
const mockStopRecording = jest.fn();
const mockCancelRecording = jest.fn();
const mockClearAudio = jest.fn();

const mockVoiceState = {
  isSupported: true,
  isRecording: false,
  recordingDuration: 0,
  audioBase64: null as string | null,
  audioUrl: null as string | null,
  audioDuration: 0,
  errorCode: null as string | null,
  startRecording: mockStartRecording,
  stopRecording: mockStopRecording,
  cancelRecording: mockCancelRecording,
  clearAudio: mockClearAudio,
};

jest.mock("@/hooks/useVoiceRecorder", () => {
  const actual = jest.requireActual("@/hooks/useVoiceRecorder");
  return {
    ...actual,
    useVoiceRecorder: () => mockVoiceState,
  };
});

let mockCanUseVoice = true;
jest.mock("@/lib/hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    hasFeatureAccess: (key: string) =>
      key === "transactionVoiceInput" ? mockCanUseVoice : true,
    getCurrentPlan: () => (mockCanUseVoice ? "pro" : "free"),
    isLoading: false,
  }),
}));

jest.mock("@/hooks/useCheckout", () => ({
  useCheckout: () => ({
    checkout: jest.fn(),
    loading: false,
    canCheckout: true,
  }),
}));

jest.mock("@/lib/hooks", () => ({
  useUserId: () => ({ data: "user123" }),
  useCategoriesByBudget: () => ({
    data: [
      { _id: "cat1", name: "Food" },
      { _id: "cat2", name: "Transport" },
    ],
    isLoading: false,
    refetch: jest.fn(),
  }),
  useBudget: () => ({
    data: { _id: "budget123", totalAvailable: 500 },
    isLoading: false,
    refetch: jest.fn(),
  }),
}));

jest.mock("@/lib/hooks/useFormatMoney", () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${amount.toFixed(2)}`,
    isPrivateMode: false,
  }),
}));

const mockToastError = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastMessage = jest.fn();
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), {
    error: (...args: unknown[]) => mockToastError(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
    message: (...args: unknown[]) => mockToastMessage(...args),
  }),
}));

import { AITransactionInput } from "./AITransactionInput";

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("AITransactionInput voice support", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanUseVoice = true;
    mockVoiceState.isRecording = false;
    mockVoiceState.recordingDuration = 0;
    mockVoiceState.audioBase64 = null;
    mockVoiceState.audioUrl = null;
    mockVoiceState.audioDuration = 0;
    mockVoiceState.errorCode = null;
  });

  it("renders the microphone button for paid Pro users and starts recording on 1 tap", () => {
    renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

    const micButton = screen.getByRole("button", { name: /Record expenses by voice/i });
    expect(micButton).toBeInTheDocument();

    fireEvent.click(micButton);
    expect(mockStartRecording).toHaveBeenCalledTimes(1);
  });

  it("blocks voice recording for unpaid/trial users and opens Pro upgrade dialog", async () => {
    mockCanUseVoice = false;

    renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

    const lockedButton = screen.getByRole("button", {
      name: /Voice expense entry is exclusive to paid Pro subscribers/i,
    });
    fireEvent.click(lockedButton);

    expect(mockStartRecording).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Voice-to-Transaction Input/i)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Upgrade to Pro/i })).toBeInTheDocument();
  });

  it("shows live recording indicator and supports 1-tap Done & Extract", async () => {
    mockVoiceState.isRecording = true;
    mockVoiceState.recordingDuration = 12;
    mockStopRecording.mockResolvedValue({
      base64: "data:audio/webm;base64,ZmFrZWF1ZGlv",
      duration: 12,
      url: "blob:http://localhost/audio",
    });

    const originalFetch = global.fetch;
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        transcript: "Uber 18",
        transactions: [
          { description: "Uber", amount: 18, type: "expense", category: "Transport" },
        ],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    try {
      renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

      expect(screen.getByText("Listening...")).toBeInTheDocument();
      expect(screen.getByText(/0:12 \/ 1:30/)).toBeInTheDocument();

      const doneButton = screen.getByRole("button", { name: /Done · Extract/i });
      await act(async () => {
        fireEvent.click(doneButton);
      });

      expect(mockStopRecording).toHaveBeenCalledTimes(1);
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(/Uber 18/)).toBeInTheDocument();
      expect(within(dialog).getByText("Uber")).toBeInTheDocument();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("submits attached voice audio and displays transcript with parsed transactions", async () => {
    mockVoiceState.audioBase64 = "data:audio/webm;base64,ZmFrZWF1ZGlv";
    mockVoiceState.audioUrl = "blob:http://localhost/fake-audio";
    mockVoiceState.audioDuration = 6;

    const originalFetch = global.fetch;
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        transcript: "Lunch 15 and coffee 4",
        transactions: [
          { description: "Lunch", amount: 15, type: "expense", category: "Food" },
          { description: "Coffee", amount: 4, type: "expense", category: "Food" },
        ],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    try {
      renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

      expect(screen.getByText(/Voice recording \(0:06\)/i)).toBeInTheDocument();

      const submitButton = screen.getByRole("button", { name: /Transform with AI/i });
      expect(submitButton).toBeEnabled();

      await act(async () => {
        fireEvent.click(submitButton);
      });

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(/What you said/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/Lunch 15 and coffee 4/)).toBeInTheDocument();
      expect(within(dialog).getByText("Lunch")).toBeInTheDocument();
      expect(within(dialog).getByText("Coffee")).toBeInTheDocument();

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/transactions/ai-parse",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"audioBase64":"data:audio/webm;base64,ZmFrZWF1ZGlv"'),
        })
      );
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("shows an error sheet when text is missing an amount", async () => {
    renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

    const textarea = screen.getByPlaceholderText(/Example: coffee 5/i);
    fireEvent.change(textarea, { target: { value: "coffee without amount" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Transform with AI/i }));
    });

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Missing amount/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/include a number for the amount/i)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Missing amount/i);
    expect(mockToastError).toHaveBeenCalledWith(
      "Missing amount",
      expect.objectContaining({
        description: expect.stringMatching(/include a number for the amount/i),
      })
    );
  });

  it("shows an error sheet when AI returns no transactions", async () => {
    const originalFetch = global.fetch;
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ transactions: [] }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    try {
      renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

      const textarea = screen.getByPlaceholderText(/Example: coffee 5/i);
      fireEvent.change(textarea, { target: { value: "coffee 5" } });

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Transform with AI/i }));
      });

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(/No transactions found/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/Try describing your transactions more clearly/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/separate multiple items with commas/i)).toBeInTheDocument();
      expect(mockToastError).toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("shows an error sheet when the AI parse API fails", async () => {
    const originalFetch = global.fetch;
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "AI service is busy. Please try again." }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    try {
      renderWithQueryClient(<AITransactionInput budgetId="budget123" />);

      const textarea = screen.getByPlaceholderText(/Example: coffee 5/i);
      fireEvent.change(textarea, { target: { value: "coffee 5" } });

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Transform with AI/i }));
      });

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(/^Error$/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/Server error/i)).toBeInTheDocument();
      expect(mockToastError).toHaveBeenCalledWith(
        "Error",
        expect.objectContaining({
          description: expect.stringMatching(/Server error/i),
        })
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
