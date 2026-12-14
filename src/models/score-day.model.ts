import { model, models, Schema } from "mongoose";

import { EXCUSES } from "@/src/config/score-data";

// What was done on one day. The score is worked out from config/score-data, never stored.
const scoreDaySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // IST calendar day as "YYYY-MM-DD"
    date: {
      type: String,
      required: true,
    },

    // Action id -> count, checked by saveScoreSchema
    counts: {
      type: Schema.Types.Mixed,
      default: {},
    },

    excuse: {
      type: String,
      enum: Object.keys(EXCUSES),
      default: "none",
    },
  },
  {
    timestamps: true,
  }
);

scoreDaySchema.index({ userId: 1, date: -1 }, { unique: true });

export const ScoreDay = models.ScoreDay || model("ScoreDay", scoreDaySchema);
