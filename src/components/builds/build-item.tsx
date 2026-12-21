"use client";

import { useState, useTransition } from "react";
import { BookOpen, Hammer, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { addBuildStepAction, deleteBuildAction, setBuildStepDoneAction } from "@/src/actions/build.action";

type Step = { id: string; title: string; marks: number; done: boolean; locked: boolean };

type Props = {
  id: string;
  title: string;
  type: "BUILD" | "READ";
  steps: Step[];
};

export default function BuildItem({ id, title, type, steps }: Props) {
  const [isPending, startTransition] = useTransition();
  const [stepTitle, setStepTitle] = useState("");
  const [stepMarks, setStepMarks] = useState("");
  const [adding, setAdding] = useState(false);

  const doneSteps = steps.filter((s) => s.done);
  const total = steps.reduce((sum, s) => sum + s.marks, 0);
  const earned = doneSteps.reduce((sum, s) => sum + s.marks, 0);
  const finished = doneSteps.length === steps.length;
  const single = steps.length === 1;
  const Icon = type === "BUILD" ? Hammer : BookOpen;

  function run(action: () => Promise<void>, after?: () => void) {
    startTransition(async () => {
      try {
        await action();
        after?.();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Something went wrong");
      }
    });
  }

  function addStep(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => addBuildStepAction(id, { title: stepTitle, marks: Number(stepMarks) }),
      () => {
        setStepTitle("");
        setStepMarks("");
        setAdding(false);
      }
    );
  }

  const stepBox = (step: Step, label: string) => (
    <Checkbox
      checked={step.done}
      disabled={isPending || step.locked}
      onCheckedChange={(checked) => run(() => setBuildStepDoneAction(id, step.id, checked === true))}
      aria-label={`Mark ${label} as ${step.done ? "not done" : "done"}`}
    />
  );

  return (
    <div className="group rounded-xl px-3 py-2 transition-colors hover:bg-muted/50">
      <div className="flex items-center gap-3">
        {single ? stepBox(steps[0], title) : <Icon className="size-4 shrink-0 text-muted-foreground" />}

        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-sm font-medium", finished && "text-muted-foreground line-through")}>
            {title}
          </p>
          <p className="text-xs tabular-nums text-muted-foreground">
            {single
              ? `${type === "BUILD" ? "Build" : "Read"} · ${total} marks`
              : `${doneSteps.length}/${steps.length} steps · ${earned}/${total} marks`}
          </p>
        </div>

        <div className="flex shrink-0 items-center">
          {single && steps[0].locked && <Lock className="mr-1 size-3.5 text-muted-foreground" aria-label="Locked" />}
          <Button
            variant="ghost"
            size="icon"
            disabled={isPending}
            onClick={() => setAdding((a) => !a)}
            className="size-8 text-muted-foreground opacity-60 group-hover:opacity-100"
            title="Add a step"
            aria-label={`Add a step to ${title}`}
            aria-expanded={adding}
          >
            <Plus className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={isPending}
            onClick={() => run(() => deleteBuildAction(id))}
            className="size-8 text-muted-foreground opacity-60 transition-colors group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
            title="Delete"
            aria-label={`Delete ${title}`}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {!single && (
        <ul className="mt-1.5 ml-1.5 space-y-1 border-l border-border/70 pl-4">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-3 py-0.5 text-sm">
              {stepBox(step, step.title)}
              <span className={cn("min-w-0 flex-1 truncate", step.done && "text-muted-foreground line-through")}>
                {step.title}
              </span>
              {step.locked && <Lock className="size-3 text-muted-foreground" aria-label="Locked" />}
              <span className="text-xs tabular-nums text-muted-foreground">+{step.marks}</span>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <form onSubmit={addStep} className="mt-2 flex gap-2">
          <Input
            value={stepTitle}
            onChange={(e) => setStepTitle(e.target.value)}
            placeholder="New step"
            aria-label="New step title"
            maxLength={150}
            required
          />
          <Input
            type="number"
            min={1}
            max={20}
            value={stepMarks}
            onChange={(e) => setStepMarks(e.target.value)}
            placeholder="Marks"
            aria-label="New step marks"
            className="w-24 shrink-0"
            required
          />
          <Button type="submit" size="sm" disabled={isPending}>
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
