import mongoose from "mongoose";
import { ASSIGNABLE_ROLES, INVITATION_STATUSES } from "../utils/collaboration.js";

const collaborationInvitationSchema = new mongoose.Schema(
  {
    floorPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FloorPlan",
      required: true,
      index: true,
    },
    inviter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    invitee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    role: {
      type: String,
      required: true,
      enum: ASSIGNABLE_ROLES,
    },
    status: {
      type: String,
      required: true,
      enum: INVITATION_STATUSES,
      default: "pending",
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    acceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

// At most one live pending invitation per plan + email. Handled invitations
// remain as an audit trail and never block a later invite.
collaborationInvitationSchema.index(
  { floorPlan: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
    name: "one_pending_invitation_per_plan_email",
  },
);
collaborationInvitationSchema.index({ email: 1, status: 1, expiresAt: 1 });
collaborationInvitationSchema.index({ floorPlan: 1, createdAt: -1 });

export const CollaborationInvitation = mongoose.model(
  "CollaborationInvitation",
  collaborationInvitationSchema,
);
