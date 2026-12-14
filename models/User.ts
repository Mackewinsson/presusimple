import mongoose, { Schema, Document, models } from "mongoose";

export interface IUser extends Document {
  email: string;
  password?: string; // For mobile app authentication
  passwordResetToken?: string;
  passwordResetExpiry?: Date;
  name?: string;
  lemonSqueezyCustomerId?: string;
  lemonSqueezySubscriptionId?: string;
  isPaid?: boolean;
  trialStart?: Date;
  trialEnd?: Date;
  subscriptionType?: string; // "lemon_squeezy", "manual_paid", "manual_trial", etc.
  plan?: "free" | "pro";
  currency?: string; // Currency code (e.g., "USD", "EUR")
  decimalSeparator?: "dot" | "comma"; // Number format: dot (1,234.56) or comma (1.234,56)
  /** When false, hide savings prompts/type selector and special savings UI. */
  savingsCategoryEnabled?: boolean;
  /**
   * Running total of savings set aside across closed budget cycles.
   * Accrues on reset; does not roll into the next cycle's savings category.
   */
  lifetimeSavingsTotal?: number;
  /**
   * Per-user remote feature overrides (feature key → on/off).
   * When set, skips audience rules; still requires the Feature global `enabled`.
   */
  featureOverrides?: Record<string, boolean>;
  // Notification fields
  pushSubscription?: any; // Push subscription object
  notificationEnabled?: boolean;
  lastNotificationUpdate?: Date;
  // Referral fields
  referralCode?: string;
  referredBy?: string;
  // Streak (Duolingo-style)
  streakCount?: number;
  lastActivityDate?: Date;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const UserSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true },
  password: { type: String }, // For mobile app authentication
  passwordResetToken: { type: String },
  passwordResetExpiry: { type: Date },
  name: { type: String },
  lemonSqueezyCustomerId: { type: String },
  lemonSqueezySubscriptionId: { type: String },
  isPaid: { type: Boolean, default: false },
  trialStart: { type: Date },
  trialEnd: { type: Date },
  subscriptionType: { type: String }, // Track subscription source
  plan: {
    type: String,
    enum: ["free", "pro"],
    // Never default to "pro". Signup helpers force "free"; only the
    // Lemon Squeezy webhook and admin subscription routes may escalate.
    default: "free"
  },
  currency: { type: String, default: "USD" },
  decimalSeparator: { type: String, enum: ["dot", "comma"], default: "dot" },
  savingsCategoryEnabled: { type: Boolean, default: true },
  lifetimeSavingsTotal: { type: Number, default: 0, min: 0 },
  featureOverrides: {
    type: Map,
    of: Boolean,
    default: undefined,
  },
  // Notification fields
  pushSubscription: { type: Schema.Types.Mixed }, // Push subscription object
  notificationEnabled: { type: Boolean, default: false },
  lastNotificationUpdate: { type: Date },
  // Referral fields
  referralCode: { type: String, sparse: true },
  referredBy: { type: String },
  // Streak
  streakCount: { type: Number, default: 0 },
  lastActivityDate: { type: Date },
  lastLoginAt: { type: Date },
}, {
  timestamps: true,
});

export default models.User || mongoose.model<IUser>("User", UserSchema);
