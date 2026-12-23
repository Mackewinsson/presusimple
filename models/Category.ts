import mongoose, { Schema, Document, Types } from "mongoose";

export interface ICategoryCollaborator {
  user?: Types.ObjectId;
  email: string;
  role: "editor" | "viewer";
  status: "pending" | "accepted";
}

export type CategoryType = "standard" | "savings" | "debt" | "receivable";

export interface ICategory extends Document {
  name: string;
  budgeted: number;
  /**
   * Amount restored on budget reset. Period-only overspend fixes change
   * `budgeted` for the current cycle and leave this planned amount unchanged.
   */
  plannedBudgeted?: number | null;
  spent: number;
  budgetId: string;
  order: number;
  type: CategoryType;
  /** Chosen % of total budget envelope; used to recalculate when envelope changes. */
  savingsPercent?: number | null;
  /** Linked Debt document when type is "debt" or "receivable". */
  debtId?: string | null;
  /** True after debt cycle spent was migrated off lifetime payoff amounts. */
  cycleSpentTracked?: boolean;
  collaborators?: ICategoryCollaborator[];
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    budgeted: {
      type: Number,
      required: true,
      min: 0,
    },
    plannedBudgeted: {
      type: Number,
      min: 0,
      default: null,
    },
    spent: {
      type: Number,
      default: 0,
      min: 0,
    },
    budgetId: {
      type: String,
      required: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    type: {
      type: String,
      enum: ["standard", "savings", "debt", "receivable"],
      default: "standard",
    },
    savingsPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    debtId: {
      type: String,
      default: null,
    },
    cycleSpentTracked: {
      type: Boolean,
      default: false,
    },
    collaborators: [
      {
        user: { type: Schema.Types.ObjectId, ref: "User" },
        email: { type: String, required: true },
        role: { type: String, enum: ["editor", "viewer"], default: "editor" },
        status: { type: String, enum: ["pending", "accepted"], default: "pending" },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Category ||
  mongoose.model<ICategory>("Category", CategorySchema);
