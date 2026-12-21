import buildRepository from "@/src/repositories/build.repository";
import { isOpen } from "@/src/services/score.service";
import { istDateKey, shiftDateKey } from "@/src/lib/weekly-rate";
import { BuildStepInput, CreateBuildInput } from "@/src/zod/build.schema";

interface StepDoc {
  _id: { toString(): string };
  title: string;
  marks: number;
  completedAt: Date | null;
}

interface BuildDoc {
  _id: { toString(): string };
  userId: { toString(): string };
  title: string;
  type: "BUILD" | "READ";
  steps: StepDoc[];
}

// A ticked step can change only while its day's score is still open (today or yesterday)
const isLocked = (step: StepDoc) => !!step.completedAt && !isOpen(istDateKey(step.completedAt));

class BuildService {
  createBuild(data: CreateBuildInput, userId: string) {
    return buildRepository.create({ ...data, userId });
  }

  async getBuilds(userId: string) {
    // Finished items stay on the list while their last day is still open
    const since = new Date(`${shiftDateKey(istDateKey(), -1)}T00:00:00+05:30`);
    const builds = (await buildRepository.findActive(userId, since)) as unknown as BuildDoc[];

    return builds.map((build) => ({
      id: build._id.toString(),
      title: build.title,
      type: build.type,
      steps: build.steps.map((step) => ({
        id: step._id.toString(),
        title: step.title,
        marks: step.marks,
        done: !!step.completedAt,
        locked: isLocked(step),
      })),
    }));
  }

  private async getOwnedBuild(id: string, userId: string) {
    const build = (await buildRepository.findById(id)) as unknown as BuildDoc | null;
    if (build?.userId.toString() !== userId) {
      throw new Error("Item not found.");
    }
    return build;
  }

  async setStepDone(id: string, stepId: string, done: boolean, userId: string) {
    const build = await this.getOwnedBuild(id, userId);
    const step = build.steps.find((s) => s._id.toString() === stepId);
    if (!step) throw new Error("Step not found.");
    if (!!step.completedAt === done) return;
    if (isLocked(step)) throw new Error("That day is closed, so this step can't be unticked.");

    await buildRepository.setStepCompletedAt(id, stepId, done ? new Date() : null);
  }

  async addStep(id: string, step: BuildStepInput, userId: string) {
    await this.getOwnedBuild(id, userId);
    await buildRepository.addStep(id, step);
  }

  async deleteBuild(id: string, userId: string) {
    const build = await this.getOwnedBuild(id, userId);
    if (build.steps.some(isLocked)) {
      throw new Error("This item has marks on a closed day, so it can't be deleted.");
    }
    await buildRepository.delete(id);
  }
}

export default new BuildService();
