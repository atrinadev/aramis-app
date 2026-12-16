"use client";

export type ToastTone = "default" | "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: number;
  message: string;
  description?: string;
  tone: ToastTone;
  duration: number;
}

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<() => void>();

const emit = () => {
  items = [...items];
  listeners.forEach((listener) => listener());
};

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToasts(): ToastItem[] {
  return items;
}

export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

export function toast(
  message: string,
  options: { description?: string; tone?: ToastTone; duration?: number } = {},
): number {
  const id = nextId++;
  const item: ToastItem = {
    id,
    message,
    description: options.description,
    tone: options.tone ?? "default",
    duration: options.duration ?? 2800,
  };
  items = [...items.slice(-3), item];
  emit();
  if (typeof window !== "undefined" && item.duration > 0) {
    window.setTimeout(() => dismissToast(id), item.duration);
  }
  return id;
}

toast.success = (message: string, description?: string) =>
  toast(message, { tone: "success", description });
toast.error = (message: string, description?: string) =>
  toast(message, { tone: "error", description });
toast.warning = (message: string, description?: string) =>
  toast(message, { tone: "warning", description });
toast.info = (message: string, description?: string) =>
  toast(message, { tone: "info", description });
