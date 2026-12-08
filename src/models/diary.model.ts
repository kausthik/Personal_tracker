import { InferSchemaType, model, models, Schema } from "mongoose";

const diarySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Calendar day as "YYYY-MM-DD", so it never shifts with the timezone
    date: {
      type: String,
      required: true,
    },

    content: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

diarySchema.index({ userId: 1, date: -1 }, { unique: true });

export type DiaryDocument = InferSchemaType<typeof diarySchema>;

export const Diary = models.Diary || model("Diary", diarySchema);
