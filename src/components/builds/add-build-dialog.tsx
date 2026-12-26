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
import { Textarea } from "@/components/ui/textarea";
import { createBuildAction } from "@/src/actions/build.action";
import { BUILD_TYPES } from "@/src/zod/build.schema";

type Step = { title: string; marks: string };
const emptyStep: Step = { title: "", marks: "" };

export default function AddBuildDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<(typeof BUILD_TYPES)[number]>("BUILD");
  const [steps, setSteps] = useState<Step[]>([emptyStep]);
  const [bulk, setBulk] = useState("");
  const [defaultMarks, setDefaultMarks] = useState("1");
  const [pasting, setPasting] = useState(false);
  const [isPending, startTransition] = useTransition();

  const setStep = (i: number, patch: Partial<Step>) =>
    setSteps((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  // One step per line: "Chapter 3 | 2" sets marks; a line without "|" takes the default marks
  // The rows follow the pasted text live, so there is no separate button to forget
  function fillSteps(text: string, fallback: string) {
    setBulk(text);
    setDefaultMarks(fallback);
    const parsed = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 30) // server allows at most 30 steps
      .map((line) => {
        const [name, marks] = line.split("|").map((p) => p.trim());
        return { title: name, marks: marks || fallback };
      });
    setSteps(parsed.length ? parsed : [emptyStep]);
  }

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
        setBulk("");
        setPasting(false);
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

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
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
              <div className="max-h-72 space-y-2 overflow-y-auto p-0.5">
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
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setSteps((all) => [...all, emptyStep])}>
                  + Add step
                </Button>
                <Button
                  type="button"
                  variant={pasting ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setPasting((p) => !p)}
                  aria-expanded={pasting}
                >
                  Paste a list
                </Button>
              </div>
              {pasting && (
                <div className="space-y-2 rounded-lg border border-dashed p-3">
                  <Textarea
                    value={bulk}
                    onChange={(e) => fillSteps(e.target.value, defaultMarks)}
                    placeholder={"One step per line, marks after |\nChapter 1 | 2\nChapter 2"}
                    aria-label="Paste steps, one per line"
                    rows={5}
                    className="max-h-48"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={defaultMarks}
                      onChange={(e) => fillSteps(bulk, e.target.value)}
                      aria-label="Default marks per pasted step"
                      className="h-8 w-20"
                    />
                    <span className="text-xs text-muted-foreground">marks for lines without &quot;| marks&quot;</span>
                  </div>
                </div>
              )}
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
