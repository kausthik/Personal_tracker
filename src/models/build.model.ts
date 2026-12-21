import { model, models, Schema } from "mongoose";

import { BUILD_TYPES } from "@/src/zod/build.schema";

// Something to build or read. Each ticked step adds its marks to that day's score.
// A small item is just one step.
const buildSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: BUILD_TYPES,
      required: true,
    },

    steps: [
      {
        title: { type: String, required: true, trim: true },
        marks: { type: Number, required: true, min: 1, max: 20 },
        completedAt: { type: Date, default: null },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Build = models.Build || model("Build", buildSchema);
