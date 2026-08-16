"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocPartition } from "@/lib/actions/add-doc-partition";

const ADD_PARTITION_SUCCESS_MESSAGE = "Partition added";

type AddDocPartitionControlProps = {
  onCreated: (partitionId: string) => void;
};

export function AddDocPartitionControl({ onCreated }: AddDocPartitionControlProps) {
  const router = useRouter();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetForm() {
    setIsFormOpen(false);
    setName("");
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
  }

  if (!isFormOpen) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(true)}>
        + Add Partition
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="new-doc-partition-name" className="sr-only">
        Partition name
      </Label>
      <Input
        id="new-doc-partition-name"
        aria-label="Partition name"
        placeholder="Partition name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="h-8 w-52"
        autoFocus
      />
      <Button type="button" size="sm" onClick={handleSubmit} disabled={isSubmitting}>
        Create
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
        Cancel
      </Button>
    </div>
  );
}
