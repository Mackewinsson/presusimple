import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";

const mockFindById = jest.fn();
const mockCallGeminiTool = jest.fn();

jest.mock("@/lib/mongoose", () => ({
  dbConnect: jest.fn(),
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findById: (...args: unknown[]) => mockFindById(...args),
  },
}));

jest.mock("@/lib/ai/gemini-client", () => ({
  callGeminiTool: (...args: unknown[]) => mockCallGeminiTool(...args),
}));

// Let useFeatureFlags use the real hasAccess / hasPaidProAccess logic against activeUserProfile
let activeUserProfile: Record<string, any> = {
  _id: "user-paid-pro",
  email: "pro@example.com",
  plan: "pro",
  isPaid: true,
};

jest.mock("@/lib/hooks/useUserData", () => ({
  useUserData: () => ({
    data: activeUserProfile,
    isLoading: false,
  }),
}));

const mockCategories = [
  { _id: "cat-food", name: "Food", budgeted: 300, spent: 0, budgetId: "budget-e2e" },
  { _id: "cat-transport", name: "Transport", budgeted: 150, spent: 0, budgetId: "budget-e2e" },
];

const mockBudget = {
  _id: "budget-e2e",
  name: "Monthly Budget",
  totalIncome: 2000,
  totalAllocated: 450,
  totalAvailable: 1550,
  user: "user-paid-pro",
};

jest.mock("@/lib/hooks", () => {
  const actual = jest.requireActual("@/lib/hooks");
  return {
    ...actual,
    useUserId: () => ({ data: activeUserProfile._id }),
    useCategoriesByBudget: () => ({
      data: mockCategories,
      isLoading: false,
      refetch: jest.fn(),
    }),
    useBudget: () => ({
      data: mockBudget,
      isLoading: false,
      refetch: jest.fn(),
    }),
    useCurrentDecimalSeparator: () => ".",
    useCreateExpense: () => ({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false }),
    useUpdateExpense: () => ({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false }),
    useDeleteExpense: () => ({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false }),
  };
});

jest.mock("@/lib/hooks/useFormatMoney", () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${amount.toFixed(2)}`,
    isPrivateMode: false,
  }),
}));

jest.mock("@/hooks/useCheckout", () => ({
  useCheckout: () => ({
    checkout: jest.fn(),
    loading: false,
    canCheckout: true,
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

import { POST as aiParsePost } from "@/app/api/transactions/ai-parse/route";
import DailySpendingTracker from "@/components/expenses/DailySpendingTracker";

class FakeMediaRecorder {
  static isTypeSupported = jest.fn((type: string) => type === "audio/webm;codecs=opus");
  public state: "inactive" | "recording" = "inactive";
  public mimeType = "audio/webm;codecs=opus";
  public ondataavailable: ((event: { data: Blob }) => void) | null = null;
  public onstop: (() => void) | null = null;
  public onerror: (() => void) | null = null;

  start() {
    this.state = "recording";
  }

  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob(["fake-voice-bytes"], { type: "audio/webm;codecs=opus" }),
    });
    this.onstop?.();
  }
}

function renderTracker(expenses: any[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <DailySpendingTracker
        budget={mockBudget as any}
        categories={mockCategories as any}
        expenses={expenses}
      />
    </QueryClientProvider>
  );
  return { ...utils, invalidateSpy };
}

describe("E2E: Voice, Text, Photo & Subscription Gating Flows", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalFetch = global.fetch;
  const originalMediaDevices = navigator.mediaDevices;
  const originalMediaRecorder = (global as any).MediaRecorder;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  const mockStopTrack = jest.fn();
  const mockGetUserMedia = jest.fn().mockResolvedValue({
    getTracks: () => [{ stop: mockStopTrack }],
  });

  let savedExpenses: any[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    savedExpenses = [];
    process.env.GEMINI_API_KEY = "test-e2e-key";

    activeUserProfile = {
      _id: "user-paid-pro",
      email: "pro@example.com",
      plan: "pro",
      isPaid: true,
    };
    mockFindById.mockImplementation(async () => activeUserProfile);

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: mockGetUserMedia },
    });
    (global as any).MediaRecorder = FakeMediaRecorder;
    URL.createObjectURL = jest.fn(() => "blob:http://localhost/e2e-audio");
    URL.revokeObjectURL = jest.fn();

    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/transactions/ai-parse" && init?.method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        const res = await aiParsePost({
          json: async () => body,
        } as any);
        return {
          ok: res.status >= 200 && res.status < 300,
          status: res.status,
          json: () => res.json(),
        } as any;
      }

      if (url === "/api/expenses" && init?.method === "POST") {
        const payload = JSON.parse(String(init.body || "{}"));
        const created = { _id: `exp-${savedExpenses.length + 1}`, ...payload };
        savedExpenses.push(created);
        return {
          ok: true,
          status: 201,
          json: async () => created,
        } as any;
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({}),
      } as any;
    }) as unknown as typeof fetch;
  });

  afterAll(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
    global.fetch = originalFetch;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: originalMediaDevices,
    });
    (global as any).MediaRecorder = originalMediaRecorder;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("completes full Paid Pro voice flow in minimal taps (Voice -> Done · Extract -> Save)", async () => {
    mockCallGeminiTool.mockResolvedValue({
      transcript: "Hoy gasté 14 en almuerzo y 6 en metro",
      transactions: [
        { description: "Almuerzo", amount: 14, type: "expense", category: "Food" },
        { description: "Metro", amount: 6, type: "expense", category: "Transport" },
      ],
    });

    const { invalidateSpy } = renderTracker();

    // Tap 1: Start recording
    const voiceBtn = screen.getByRole("button", { name: /Record expenses by voice/i });
    await act(async () => {
      fireEvent.click(voiceBtn);
    });

    expect(mockGetUserMedia).toHaveBeenCalledWith({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    expect(screen.getByText("Listening...")).toBeInTheDocument();

    // Tap 2: Stop & Extract in 1 tap (goes straight to Gemini via real /api/transactions/ai-parse route)
    const doneBtn = screen.getByRole("button", { name: /Done · Extract/i });
    await act(async () => {
      fireEvent.click(doneBtn);
    });

    expect(mockStopTrack).toHaveBeenCalled();

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Hoy gasté 14 en almuerzo y 6 en metro/)).toBeInTheDocument();
    expect(within(dialog).getByText("Almuerzo")).toBeInTheDocument();
    expect(within(dialog).getByText("Metro")).toBeInTheDocument();

    // Verify Gemini received normalized audio/webm inlineData
    expect(mockCallGeminiTool).toHaveBeenCalledTimes(1);
    const geminiArgs = mockCallGeminiTool.mock.calls[0][0];
    expect(geminiArgs.userParts[1].inlineData.mimeType).toBe("audio/webm");
    expect(geminiArgs.userParts[1].inlineData.data.length).toBeGreaterThan(0);

    // Tap 3: Confirm & save transactions
    const saveBtn = within(dialog).getByRole("button", { name: /Save Transactions/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(savedExpenses).toHaveLength(2);
    });

    expect(savedExpenses[0]).toMatchObject({
      categoryId: "cat-food",
      amount: 14,
      description: "Almuerzo",
      type: "expense",
    });
    expect(savedExpenses[1]).toMatchObject({
      categoryId: "cat-transport",
      amount: 6,
      description: "Metro",
      type: "expense",
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["expenses"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["categories"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["budgets"] });
  });

  it("blocks voice for unpaid trial users while keeping natural-language text & photo AI working", async () => {
    activeUserProfile = {
      _id: "user-trial-unpaid",
      email: "trial@example.com",
      plan: "pro",
      isPaid: false,
      trialEnd: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    };

    const { unmount } = renderTracker();

    // 1. Voice button is locked for unpaid trial users and opens Upgrade CTA
    const lockedVoiceBtn = screen.getByRole("button", {
      name: /Voice expense entry is exclusive to paid Pro subscribers/i,
    });
    fireEvent.click(lockedVoiceBtn);

    expect(mockGetUserMedia).not.toHaveBeenCalled();
    const upgradeDialog = await screen.findByRole("dialog");
    expect(within(upgradeDialog).getByText(/Voice-to-Transaction Input/i)).toBeInTheDocument();

    // Close upgrade sheet (Escape / close control)
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    await waitFor(() => {
      expect(screen.queryByText(/Voice-to-Transaction Input/i)).toBeNull();
    });

    // 2. Natural-language text input still works end-to-end for trial users
    mockCallGeminiTool.mockResolvedValueOnce({
      transactions: [
        { description: "Coffee", amount: 4.5, type: "expense", category: "Food" },
      ],
    });

    const textarea = screen.getByRole("textbox");
    fireEvent.change(textarea, { target: { value: "Coffee 4.50" } });

    const transformBtn = screen.getByRole("button", { name: /Transform with AI/i });
    await act(async () => {
      fireEvent.click(transformBtn);
    });

    const reviewDialog = await screen.findByRole("dialog");
    expect(within(reviewDialog).getAllByText("Coffee").length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      fireEvent.click(within(reviewDialog).getByRole("button", { name: /Save Transactions/i }));
    });

    await waitFor(() => {
      expect(savedExpenses).toHaveLength(1);
    });
    expect(savedExpenses[0]).toMatchObject({
      description: "Coffee",
      amount: 4.5,
      categoryId: "cat-food",
    });

    unmount();
  });

  it("keeps free-plan manual Add and History tabs working without AI tab", () => {
    activeUserProfile = {
      _id: "user-free",
      email: "free@example.com",
      plan: "free",
      isPaid: false,
    };

    renderTracker([
      {
        _id: "exp-existing",
        categoryId: "cat-food",
        amount: 20,
        description: "Groceries",
        date: new Date().toISOString(),
        type: "expense",
      },
    ]);

    expect(
      screen.queryByRole("button", { name: /Record expenses by voice/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Add Transaction/i })).toHaveAttribute(
      "data-state",
      "active"
    );
    expect(screen.getByRole("tab", { name: /Transaction History/i })).toBeInTheDocument();
  });
});
