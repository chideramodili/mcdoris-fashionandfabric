import { Schema, model, models, type Model, type Types } from "mongoose";

export const CAMPAIGN_STATUSES = ["draft", "sending", "sent", "cancelled"] as const;
type Loc = { en?: string; es?: string };

/** One newsletter email written by staff. Sent in small batches by the newsletter job, each subscriber in their own language. */
export interface ICampaign {
  _id: Types.ObjectId;
  subject: Loc;
  body: Loc; // Markdown, no raw HTML
  status: (typeof CAMPAIGN_STATUSES)[number];
  cursor?: Types.ObjectId; // last subscriber handled
  lockUntil?: Date; // a batch is running until this time
  sent: number;
  failed: number;
  skipped: number;
  startedAt?: Date;
  finishedAt?: Date;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const loc = { en: { type: String, maxlength: 60000 }, es: { type: String, maxlength: 60000 } };
const schema = new Schema<ICampaign>(
  {
    subject: { en: { type: String, maxlength: 200 }, es: { type: String, maxlength: 200 } },
    body: loc,
    status: { type: String, enum: CAMPAIGN_STATUSES, default: "draft", index: true },
    cursor: Schema.Types.ObjectId,
    lockUntil: Date,
    sent: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    startedAt: Date,
    finishedAt: Date,
    createdBy: String,
  },
  { timestamps: true },
);

export const Campaign: Model<ICampaign> = (models.Campaign as Model<ICampaign>) || model<ICampaign>("Campaign", schema);
