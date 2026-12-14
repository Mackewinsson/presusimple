import {
  buildAdviceSnapshot,
  hashAdviceSnapshot,
} from "@/lib/budget/advice-snapshot";
import { getIsoWeekKey } from "@/lib/budget/week-key";

describe("advice snapshot", () => {
  const budget = {
    _id: "b1",
    month: 3,
    year: 2026,
    totalBudgeted: 1500,
    totalAvailable: 500,
  };

  const categories = [
    { _id: "c1", name: "Food", budgeted: 500 },
    { _id: "c2", name: "Rent", budgeted: 1000 },
  ];

  const expenses = [
    { categoryId: "c1", amount: 120, type: "expense" as const },
    { categoryId: "c1", amount: 80, type: "expense" as const },
    { categoryId: "c2", amount: 1000, type: "expense" as const },
    { categoryId: "c1", amount: 50, type: "income" as const },
  ];

  it("computes spent from expenses and ignores income for spent", () => {
    const snapshot = buildAdviceSnapshot(budget, categories, expenses);
    expect(snapshot.envelopeTotal).toBe(2000);
    expect(snapshot.categories[0].spent).toBe(200);
    expect(snapshot.categories[1].spent).toBe(1000);
    expect(snapshot.totalSpent).toBe(1200);
  });

  it("changes hash when spent changes", () => {
    const a = hashAdviceSnapshot(
      buildAdviceSnapshot(budget, categories, expenses)
    );
    const b = hashAdviceSnapshot(
      buildAdviceSnapshot(budget, categories, [
        ...expenses,
        { categoryId: "c1", amount: 10, type: "expense" },
      ])
    );
    expect(a).not.toBe(b);
  });

  it("formats ISO week keys", () => {
    expect(getIsoWeekKey(new Date("2026-03-16T12:00:00Z"))).toMatch(
      /^2026-W\d{2}$/
    );
  });
});
