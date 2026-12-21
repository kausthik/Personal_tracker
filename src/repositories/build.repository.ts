import { Types } from "mongoose";

import { Build } from "@/src/models/build.model";
import { BuildStepInput, CreateBuildInput } from "@/src/zod/build.schema";

class BuildRepository {
  async create(data: CreateBuildInput & { userId: string }) {
    return Build.create(data);
  }

  async findById(id: string) {
    return Build.findById(id).lean();
  }

  // Items with an open step, or a step finished since `since`
  async findActive(userId: string, since: Date) {
    return Build.find({
      userId: new Types.ObjectId(userId),
      $or: [{ "steps.completedAt": null }, { "steps.completedAt": { $gte: since } }],
    })
      .sort({ createdAt: 1 })
      .lean();
  }

  async setStepCompletedAt(id: string, stepId: string, completedAt: Date | null) {
    return Build.updateOne({ _id: id, "steps._id": stepId }, { $set: { "steps.$.completedAt": completedAt } });
  }

  async addStep(id: string, step: BuildStepInput) {
    return Build.updateOne({ _id: id }, { $push: { steps: step } });
  }

  async delete(id: string) {
    return Build.findByIdAndDelete(id);
  }
}

export default new BuildRepository();
