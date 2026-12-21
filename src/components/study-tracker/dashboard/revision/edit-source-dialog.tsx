"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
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
import { updateStudySourceAction } from "@/src/actions/study.action";

interface EditSourceDialogProps {
  studyId: string;
  title: string;
  name?: string;
  url?: string;
}

export default function EditSourceDialog({
  studyId,
  title,
  name,
  url,
}: EditSourceDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        await updateStudySourceAction(studyId, {
          name: data.get("sourceName") as string,
          url: (data.get("sourceUrl") as string) || undefined,
        });
        toast.success("Source updated");
        setOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to update source");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit source for ${title}`}
          className="size-7 shrink-0 text-muted-foreground"
        >
          <Pencil className="size-3.5" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit source</DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>

          <FieldGroup className="mt-6">
            <Field>
              <Label htmlFor="sourceName">Source name</Label>
              <Input
                id="sourceName"
                name="sourceName"
                defaultValue={name}
                placeholder="Abdul Bari"
                maxLength={100}
                required
              />
            </Field>

            <Field>
              <Label htmlFor="sourceUrl">URL (optional)</Label>
              <Input
                id="sourceUrl"
                name="sourceUrl"
                type="url"
                defaultValue={url}
                placeholder="https://..."
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
