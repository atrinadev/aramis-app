"use client";

import { useMutation } from "@/lib/hooks/use-mutation";
import { toast } from "@/lib/toast-store";
import { useConfirm } from "@/components/ui";

/**
 * Wires a destructive row action to the confirm dialog, the API mutation and
 * cache invalidation. Screens stay declarative: `onDelete={() => del(row.id, row.name)}`.
 */
export function useDeleteAction<TResult>({
  remove,
  invalidate,
  entityLabel,
  description,
}: {
  remove: (id: string) => Promise<TResult>;
  /** Cache key prefix invalidated after a successful delete. */
  invalidate: string;
  entityLabel: string;
  description?: (name?: string) => string;
}) {
  const confirm = useConfirm();
  const mutation = useMutation(remove, {
    invalidate,
    onSuccess: () => toast.success(`${entityLabel} حذف شد.`),
    onError: (error) => toast.error(`حذف ${entityLabel} ناموفق بود.`, error.message),
  });

  const request = async (id: string, name?: string) => {
    const ok = await confirm({
      title: `حذف ${entityLabel}`,
      description: description?.(name) ?? "این عملیات قابل بازگشت نیست. آیا مطمئن هستید؟",
      confirmLabel: "حذف",
      tone: "danger",
    });
    if (!ok) return;
    await mutation.run(id);
  };

  return { request, isPending: mutation.isPending };
}
