import { Types } from "mongoose";

import { MoneyEntry } from "@/src/models/money.model";
import { MoneyKind } from "@/src/lib/money";

type Row = {
  _id: Types.ObjectId;
  kind: MoneyKind;
  title: string;
  amount: number;
  done: boolean;
  accountId?: Types.ObjectId;
  borrowId?: Types.ObjectId;
  incomeId?: Types.ObjectId;
  createdAt: Date;
};

const mine = (id: string, userId: string) => ({ _id: id, userId: new Types.ObjectId(userId) });

// Every query filters by userId, so one user can never touch another's entries
class MoneyRepository {
  create(data: { userId: string; kind: MoneyKind; title: string; amount: number; accountId?: string }) {
    return MoneyEntry.create(data);
  }

  findOne(id: string, userId: string) {
    return MoneyEntry.findOne(mine(id, userId)).lean<Row>();
  }

  // shortcut: loads every entry, fine for one person's log; filter by date if it grows to thousands
  findByUser(userId: string) {
    return MoneyEntry.find({ userId: new Types.ObjectId(userId) }).sort({ createdAt: -1 }).lean<Row[]>();
  }

  // Only account entries have a balance to change
  addToBalance(accountId: string, userId: string, amount: number) {
    return MoneyEntry.updateOne({ ...mine(accountId, userId), kind: "BALANCE" }, { $inc: { amount } });
  }

  setDone(id: string, userId: string, done: boolean, links: { accountId?: string; borrowId?: string; incomeId?: string } = {}) {
    return MoneyEntry.updateOne(
      mine(id, userId),
      done ? { $set: { done, ...links } } : { $set: { done }, $unset: { accountId: 1, borrowId: 1, incomeId: 1 } }
    );
  }

  setAmount(id: string, userId: string, amount: number) {
    return MoneyEntry.updateOne(mine(id, userId), { amount });
  }

  delete(id: string, userId: string) {
    return MoneyEntry.deleteOne(mine(id, userId));
  }
}

export default new MoneyRepository();
