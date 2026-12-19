import mongoose, { Schema, Document, Types, models } from "mongoose";
import {
  DEBT_COLLAB_ACCEPTED,
  DEBT_COLLAB_EXPIRED,
  DEBT_COLLAB_PENDING,
  DEBT_COLLAB_REVOKED,
  DEBT_DIRECTION_I_OWE,
  DEBT_DIRECTIONS,
  DEBT_KIND_PERSONAL,
  DEBT_KINDS,
  DEBT_TYPE_OTHER,
  DEBT_TYPES,
  type DebtDirection,
  type DebtKind,
  type DebtType,
} from "@/lib/constants/debt";

export interface IDebtCollaborator {
  user?: Types.ObjectId;
  email: string;
  status:
    | typeof DEBT_COLLAB_PENDING
    | typeof DEBT_COLLAB_ACCEPTED
    | typeof DEBT_COLLAB_REVOKED
    | typeof DEBT_COLLAB_EXPIRED;
  invitedAt?: Date;
  expiresAt?: Date;
}

export interface IDebt extends Document {
  ownerId: Types.ObjectId;
  name: string;
  kind: DebtKind;
  debtType: DebtType;
  direction: DebtDirection;
  originalAmount: number;
  remainingAmount: number;
  cyclePayment: number;
  linkedCategoryId?: string | null;
  creditorLinkedCategoryId?: string | null;
  collaborator?: IDebtCollaborator | null;
  createdAt: Date;
  updatedAt: Date;
}

const DebtSchema = new Schema<IDebt>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: DEBT_KINDS, default: DEBT_KIND_PERSONAL },
    debtType: { type: String, enum: DEBT_TYPES, default: DEBT_TYPE_OTHER },
    direction: {
      type: String,
      enum: DEBT_DIRECTIONS,
      default: DEBT_DIRECTION_I_OWE,
    },
    originalAmount: { type: Number, required: true, min: 0 },
    remainingAmount: { type: Number, required: true, min: 0 },
    cyclePayment: { type: Number, default: 0, min: 0 },
    linkedCategoryId: { type: String, default: null },
    creditorLinkedCategoryId: { type: String, default: null },
    collaborator: {
      user: { type: Schema.Types.ObjectId, ref: "User" },
      email: { type: String },
      status: {
        type: String,
        enum: [
          DEBT_COLLAB_PENDING,
          DEBT_COLLAB_ACCEPTED,
          DEBT_COLLAB_REVOKED,
          DEBT_COLLAB_EXPIRED,
        ],
      },
      invitedAt: { type: Date },
      expiresAt: { type: Date },
    },
  },
  { timestamps: true }
);

DebtSchema.index({ ownerId: 1, name: 1 });
DebtSchema.index({ "collaborator.email": 1 });
DebtSchema.index({ "collaborator.user": 1 });

export default models.Debt || mongoose.model<IDebt>("Debt", DebtSchema);
