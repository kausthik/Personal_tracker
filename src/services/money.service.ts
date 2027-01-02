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

  // Spending and paid plan rows take money off their account; income adds to it
  async createEntry({ accountId, ...data }: CreateMoneyEntryInput, userId: string) {
    const sign = data.kind === "SPENT" || data.kind === "PAID_OUT" ? -1 : data.kind === "INCOME" ? 1 : 0;
    const account = sign ? accountId : undefined;
    if (account) await this.addToBalance(account, userId, sign * data.amount);

    return moneyRepository.create({ ...data, accountId: account, userId });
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
      incomeId: e.incomeId?.toString(),
    }));
  }

  // A thing to buy needs paidFrom when ticked: an account pays it, "BORROWED" adds it to money I borrowed,
  // "CASH" changes no balance. Money to receive needs paidFrom too: it becomes income in that account.
  // Unticking undoes that.
  async setDone(id: string, done: boolean, userId: string, paidFrom?: string) {
    const entry = await this.get(id, userId);
    if (entry.done === done) return;

    if (entry.kind === "EXPECTED") return this.setReceived(entry, done, userId, paidFrom);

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

    if (paidFrom === "CASH") {
      await moneyRepository.setDone(id, userId, true);
    } else if (paidFrom === "BORROWED") {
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

  private async setReceived(
    entry: { _id: { toString(): string }; title: string; amount: number; incomeId?: { toString(): string } },
    done: boolean,
    userId: string,
    paidFrom?: string
  ) {
    const id = entry._id.toString();

    if (!done) {
      // The income entry may have been deleted by hand already
      const incomeId = entry.incomeId?.toString();
      if (incomeId && (await moneyRepository.findOne(incomeId, userId))) await this.deleteEntry(incomeId, userId);
      await moneyRepository.setDone(id, userId, false);
      return;
    }

    if (!paidFrom || paidFrom === "BORROWED") throw new Error("Choose where the money came in.");

    const income = await this.createEntry(
      {
        kind: "INCOME",
        title: `${entry.title} (received)`,
        amount: entry.amount,
        accountId: paidFrom === "CASH" ? undefined : paidFrom,
      },
      userId
    );
    await moneyRepository.setDone(id, userId, true, { incomeId: income._id.toString() });
  }

  async setAmount(id: string, amount: number, userId: string) {
    const { matchedCount } = await moneyRepository.setAmount(id, userId, amount);
    if (!matchedCount) throw new Error("Entry not found.");
  }

  // Deleting spending or a paid plan row puts the money back and deleting income takes it out; a bought thing keeps its payment,
  // since the purchase happened
  async deleteEntry(id: string, userId: string) {
    const entry = await this.get(id, userId);
    const sign = entry.kind === "SPENT" || entry.kind === "PAID_OUT" ? 1 : entry.kind === "INCOME" ? -1 : 0;

    if (sign && entry.accountId) {
      // The account may have been deleted since; the entry still goes
      await moneyRepository.addToBalance(entry.accountId.toString(), userId, sign * entry.amount);
    }

    await moneyRepository.delete(id, userId);
  }
}

export default new MoneyService();
