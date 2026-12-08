import diaryRepository from "@/src/repositories/diary.repository";

import { SaveDiaryInput } from "@/src/zod/diary.schema";

class DiaryService {
  async getDiary(userId: string, date: string) {
    const [entry, previews] = await Promise.all([
      diaryRepository.findByDate(userId, date),
      diaryRepository.findPreviews(userId),
    ]);

    return {
      content: (entry?.content ?? "") as string,
      entries: previews.map((e) => ({
        date: e.date as string,
        preview: e.content as string,
      })),
    };
  }

  saveEntry({ date, content }: SaveDiaryInput, userId: string) {
    return content
      ? diaryRepository.upsert(userId, date, content)
      : diaryRepository.delete(userId, date);
  }
}

export default new DiaryService();
