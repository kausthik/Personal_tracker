import moneyRepository from "@/src/repositories/money.repository";
import { MoneyEntry } from "@/src/lib/money";
import { istDateKey } from "@/src/lib/weekly-rate";
import { CreateMoneyEntryInput } from "@/src/zod/money.schema";

// shortcut: balance changes and entry writes are separate updates, not one transaction;
// fine for one person clicking, use a Mongo transaction if several devices write at once
class MoneyService {
  private async addToBalance(accountId: string, userId: string, amount: number) {
    const { matchedCount } = await moneyRepository.addToBalance(accountId, userId, amount);
    if (!matchedCount) throw new Error("Account not found.");
  }

  private async get(id: string, userId: string) {
    const entry = await moneyRepository.findOne(id, userId);
    if (!entry) throw new Error("Entry not found.");
    return entry;
  }

  // Spending from an account takes it off that account's balance
  async createEntry({ accountId, ...data }: CreateMoneyEntryInput, userId: string) {
    const fromAccount = data.kind === "SPENT" ? accountId : undefined;
    if (fromAccount) await this.addToBalance(fromAccount, userId, -data.amount);

    return moneyRepository.create({ ...data, accountId: fromAccount, userId });
  }

  async getEntries(userId: string): Promise<MoneyEntry[]> {
    const entries = await moneyRepository.findByUser(userId);

    return entries.map((e) => ({
      id: e._id.toString(),
      kind: e.kind,
      title: e.title,
      amount: e.amount,
      done: e.done,
      day: istDateKey(e.createdAt),
      accountId: e.accountId?.toString(),
      borrowId: e.borrowId?.toString(),
    }));
  }

  // A thing to buy needs paidFrom when ticked: an account pays it, or "BORROWED" adds it to money I borrowed.
  // Unticking undoes that.
  async setDone(id: string, done: boolean, userId: string, paidFrom?: string) {
    const entry = await this.get(id, userId);
    if (entry.done === done) return;

    if (entry.kind !== "TO_BUY") {
      await moneyRepository.setDone(id, userId, done);
      return;
    }

    if (!done) {
      if (entry.accountId) await this.addToBalance(entry.accountId.toString(), userId, entry.amount);
      if (entry.borrowId) await moneyRepository.delete(entry.borrowId.toString(), userId);
      await moneyRepository.setDone(id, userId, false);
      return;
    }

    if (!paidFrom) throw new Error("Choose how you paid.");

    if (paidFrom === "BORROWED") {
      const borrowed = await moneyRepository.create({
        userId,
        kind: "BORROWED",
        title: `${entry.title} (bought on credit)`,
        amount: entry.amount,
      });
      await moneyRepository.setDone(id, userId, true, { borrowId: borrowed._id.toString() });
    } else {
      await this.addToBalance(paidFrom, userId, -entry.amount);
      await moneyRepository.setDone(id, userId, true, { accountId: paidFrom });
    }
  }

  async setAmount(id: string, amount: number, userId: string) {
    const { matchedCount } = await moneyRepository.setAmount(id, userId, amount);
    if (!matchedCount) throw new Error("Entry not found.");
  }

  // Deleting a spending entry puts the money back; a bought thing keeps its payment, since the purchase happened
  async deleteEntry(id: string, userId: string) {
    const entry = await this.get(id, userId);

    if (entry.kind === "SPENT" && entry.accountId) {
      // The account may have been deleted since; the spending entry still goes
      await moneyRepository.addToBalance(entry.accountId.toString(), userId, entry.amount);
    }

    await moneyRepository.delete(id, userId);
  }
}

export default new MoneyService();
