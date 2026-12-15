import mongoose, { Schema, Document, Types, models } from "mongoose";
import type { AiAdvisorSubject } from "@/lib/constants/ai-advisor-subjects";

export interface IBudgetAdviceReallocation {
  categoryId: string;
  newBudgeted: number;
}

export type BudgetAdviceSource = "auto" | "manual" | "on_demand";

export interface IBudgetAdvice extends Document {
  user: Types.ObjectId;
  budgetId: Types.ObjectId;
  weekKey: string;
  locale: "en" | "es";
  teaser: string;
  summary: string;
  actions: string[];
  reallocations: IBudgetAdviceReallocation[];
  snapshotHash: string;
  source: BudgetAdviceSource;
  /** Set for on-demand subject requests; null/undefined for general weekly advice. */
  subject?: AiAdvisorSubject | null;
  appliedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const BudgetAdviceSchema = new Schema<IBudgetAdvice>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    budgetId: {
      type: Schema.Types.ObjectId,
      ref: "Budget",
      required: true,
      index: true,
    },
    weekKey: { type: String, required: true, index: true },
    locale: { type: String, enum: ["en", "es"], required: true },
    teaser: { type: String, required: true },
    summary: { type: String, required: true },
    actions: [{ type: String }],
    reallocations: [
      {
        categoryId: { type: String, required: true },
        newBudgeted: { type: Number, required: true, min: 0 },
      },
    ],
    snapshotHash: { type: String, required: true },
    source: {
      type: String,
      enum: ["auto", "manual", "on_demand"],
      required: true,
    },
    subject: { type: String, default: null, index: true },
    appliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

BudgetAdviceSchema.index({ user: 1, budgetId: 1, weekKey: 1, createdAt: -1 });
BudgetAdviceSchema.index({ user: 1, source: 1, weekKey: 1 });

export default models.BudgetAdvice ||
  mongoose.model<IBudgetAdvice>("BudgetAdvice", BudgetAdviceSchema);
