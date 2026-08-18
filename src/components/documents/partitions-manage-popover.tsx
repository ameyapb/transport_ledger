"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocPartition } from "@/lib/actions/add-doc-partition";
import {
  DOC_MANAGE_PARTITIONS_BUTTON_LABEL,
  DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL,
  DOC_PARTITIONS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/documents";

const ADD_PARTITION_SUCCESS_MESSAGE = "Partition added";

type PartitionsManagePopoverProps = {
  editable: boolean;
  isAdmin: boolean;
  onCreated: (partitionId: string) => void;
  onManagePartitionsClick: () => void;
};

export function PartitionsManagePopover({
  editable,
  isAdmin,
  onCreated,
  onManagePartitionsClick,
}: PartitionsManagePopoverProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!editable && !isAdmin) {
    return null;
  }

  function resetForm() {
    setName("");
  }

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (!nextOpen) resetForm();
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addDocPartition({ name });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_PARTITION_SUCCESS_MESSAGE);
    router.refresh();
    onCreated(result.partitionId);
    resetForm();
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Plus className="size-3.5" />
          {DOC_PARTITIONS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        {editable && (
          <div className="flex flex-col gap-2 p-3">
            <Label htmlFor="new-doc-partition-name" className="sr-only">
              Partition name
            </Label>
            <Input
              id="new-doc-partition-name"
              aria-label="Partition name"
              placeholder={DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-8 text-[12.5px]"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" className="flex-1" onClick={handleSubmit} disabled={isSubmitting}>
                Create
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="border-t border-border p-2">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/10"
              onClick={() => {
                setIsOpen(false);
                onManagePartitionsClick();
              }}
            >
              <Settings2 className="size-3.5" />
              {DOC_MANAGE_PARTITIONS_BUTTON_LABEL}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
