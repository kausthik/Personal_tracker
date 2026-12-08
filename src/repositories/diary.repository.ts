import { Diary } from "@/src/models/diary.model";

class DiaryRepository {
  async findByDate(userId: string, date: string) {
    return Diary.findOne({ userId, date }).lean();
  }

  // Newest first, with only the start of each entry
  async findPreviews(userId: string) {
    return Diary.find({ userId }, { date: 1, content: { $substrCP: ["$content", 0, 200] } })
      .sort({ date: -1 })
      .lean();
  }

  async upsert(userId: string, date: string, content: string) {
    return Diary.updateOne({ userId, date }, { content }, { upsert: true });
  }

  async delete(userId: string, date: string) {
    return Diary.deleteOne({ userId, date });
  }
}

export default new DiaryRepository();
