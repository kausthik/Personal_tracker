"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createBuildAction } from "@/src/actions/build.action";
import { BUILD_TYPES } from "@/src/zod/build.schema";

type Step = { title: string; marks: string };
const emptyStep: Step = { title: "", marks: "" };

export default function AddBuildDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<(typeof BUILD_TYPES)[number]>("BUILD");
  const [steps, setSteps] = useState<Step[]>([emptyStep]);
  const [isPending, startTransition] = useTransition();

  const setStep = (i: number, patch: Partial<Step>) =>
    setSteps((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const total = steps.reduce((sum, s) => sum + (Number(s.marks) || 0), 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await createBuildAction({
          title,
          type,
          // A small item is one step named after the item
          steps: steps.map((s) => ({ title: s.title.trim() || title, marks: Number(s.marks) })),
        });
        toast.success(`Added "${title}"`);
        setTitle("");
        setSteps([emptyStep]);
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to add item");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" />
          Add
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add something to build or read</DialogTitle>
            <DialogDescription>
              Split a big one into steps. Each step you tick adds its marks to that day&apos;s score.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="mt-6">
            <Field>
              <Label htmlFor="build-title">Title</Label>
              <Input
                id="build-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Build an expense tracker"
                maxLength={150}
                required
              />
            </Field>

            <Field>
              <Label id="build-type-label">Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                <SelectTrigger aria-labelledby="build-type-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BUILD">Build</SelectItem>
                  <SelectItem value="READ">Read</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <div className="flex items-center justify-between">
                <Label>Steps and marks</Label>
                <span className="text-xs tabular-nums text-muted-foreground">{total} marks in all</span>
              </div>
              <div className="space-y-2">
                {steps.map((step, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={step.title}
                      onChange={(e) => setStep(i, { title: e.target.value })}
                      placeholder={steps.length === 1 ? "Step (optional for a small item)" : `Step ${i + 1}`}
                      aria-label={`Step ${i + 1} title`}
                      maxLength={150}
                      required={steps.length > 1}
                    />
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={step.marks}
                      onChange={(e) => setStep(i, { marks: e.target.value })}
                      placeholder="Marks"
                      aria-label={`Step ${i + 1} marks`}
                      className="w-24 shrink-0"
                      required
                    />
                    {steps.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setSteps((all) => all.filter((_, j) => j !== i))}
                        aria-label={`Remove step ${i + 1}`}
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() => setSteps((all) => [...all, emptyStep])}
              >
                + Add step
              </Button>
              <p className="text-xs text-muted-foreground">1 to 20 marks a step. Marks can&apos;t change once ticked.</p>
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
