"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  DailySummaryPayload,
  EnrichedTask,
  ExpandedEventOccurrence,
} from "@/lib/planning-operations";
import type { CreateCategoryInput, UpdateCategoryInput } from "@/lib/schemas/category";
import type { CreateEventInput, UpdateEventInput } from "@/lib/schemas/event";
import type { CreateReminderInput, UpdateReminderInput } from "@/lib/schemas/reminder";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/schemas/task";
import type { CategoryRow, EventRow, ReminderRow } from "@/types/database";

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(errBody?.error ?? `Request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

export const planningKeys = {
  tasks: (params?: Record<string, string | undefined>) =>
    ["tasks", params ?? {}] as const,
  events: (rangeStart: string, rangeEnd: string, categoryId?: string) =>
    ["events", rangeStart, rangeEnd, categoryId ?? "all"] as const,
  categories: ["categories"] as const,
  summary: ["dashboard-summary"] as const,
  trash: ["trash"] as const,
  reminders: (params?: Record<string, string | undefined>) =>
    ["reminders", params ?? {}] as const,
  notifications: ["notifications"] as const,
  analytics: ["analytics"] as const,
};

export function useTasksQuery(filters?: {
  status?: string;
  urgency?: string;
  category_id?: string;
  smart_list?: string;
  search?: string;
}) {
  const sp = new URLSearchParams();
  if (filters?.status) sp.set("status", filters.status);
  if (filters?.urgency) sp.set("urgency", filters.urgency);
  if (filters?.category_id) sp.set("category_id", filters.category_id);
  if (filters?.smart_list) sp.set("smart_list", filters.smart_list);
  if (filters?.search) sp.set("search", filters.search);
  const qs = sp.toString();

  return useQuery({
    queryKey: planningKeys.tasks(filters),
    queryFn: () =>
      apiJson<{ tasks: EnrichedTask[] }>(`/api/tasks${qs ? `?${qs}` : ""}`).then(
        (d) => d.tasks
      ),
  });
}

export function useCreateTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) =>
      apiJson<{ task: EnrichedTask }>("/api/tasks", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
      void qc.invalidateQueries({ queryKey: ["reminders"] });
    },
  });
}

export function useUpdateTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskInput }) =>
      apiJson<{ task: EnrichedTask }>(`/api/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: ["tasks"] });
      const previous = qc.getQueriesData<EnrichedTask[]>({
        queryKey: ["tasks"],
      });

      qc.setQueriesData<EnrichedTask[]>({ queryKey: ["tasks"] }, (old) =>
        old
          ? old.map((t) =>
              t.id === id
                ? {
                    ...t,
                    ...data,
                    ...(data.urgency ? { effective_urgency: data.urgency } : {}),
                    completed_at:
                      data.status === "completed"
                        ? new Date().toISOString()
                        : data.status
                          ? null
                          : t.completed_at,
                  }
                : t
            )
          : old
      );

      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        for (const [key, snapshot] of ctx.previous) {
          qc.setQueryData(key, snapshot);
        }
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
      void qc.invalidateQueries({ queryKey: planningKeys.analytics });
    },
  });
}

export function useDeleteTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ task: EnrichedTask }>(`/api/tasks/${id}`, {
        method: "DELETE",
      }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["tasks"] });
      const previous = qc.getQueriesData<EnrichedTask[]>({
        queryKey: ["tasks"],
      });
      qc.setQueriesData<EnrichedTask[]>({ queryKey: ["tasks"] }, (old) =>
        old ? old.filter((t) => t.id !== id) : old
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) {
        for (const [key, snapshot] of ctx.previous) {
          qc.setQueryData(key, snapshot);
        }
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}

export function useRestoreTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ task: EnrichedTask }>(`/api/tasks/${id}/restore`, {
        method: "POST",
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}

export function useCategoriesQuery() {
  return useQuery({
    queryKey: planningKeys.categories,
    queryFn: () =>
      apiJson<{ categories: CategoryRow[] }>("/api/categories").then(
        (d) => d.categories
      ),
  });
}

export function useCreateCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) =>
      apiJson<{ category: CategoryRow }>("/api/categories", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: planningKeys.categories });
    },
  });
}

export function useUpdateCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCategoryInput }) =>
      apiJson<{ category: CategoryRow }>(`/api/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: planningKeys.categories });
      void qc.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useDeleteCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ deleted: boolean }>(`/api/categories/${id}`, {
        method: "DELETE",
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: planningKeys.categories });
    },
  });
}

export function useEventsQuery({
  rangeStart,
  rangeEnd,
  categoryId,
}: {
  rangeStart: string;
  rangeEnd: string;
  categoryId?: string;
}) {
  const sp = new URLSearchParams({
    range_start: rangeStart,
    range_end: rangeEnd,
  });
  if (categoryId) sp.set("category_id", categoryId);

  return useQuery({
    queryKey: planningKeys.events(rangeStart, rangeEnd, categoryId),
    queryFn: () =>
      apiJson<{ events: ExpandedEventOccurrence[] }>(
        `/api/events?${sp.toString()}`
      ).then((d) => d.events),
  });
}

export function useCreateEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      apiJson<{ event: EventRow }>("/api/events", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
    },
  });
}

export function useUpdateEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEventInput }) =>
      apiJson<{ event: EventRow }>(`/api/events/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
    },
  });
}

export function useDeleteEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      scope,
      occurrenceStartAt,
    }: {
      id: string;
      scope?: "series" | "occurrence";
      occurrenceStartAt?: string;
    }) => {
      const sp = new URLSearchParams();
      if (scope) sp.set("scope", scope);
      if (occurrenceStartAt) sp.set("occurrence_start_at", occurrenceStartAt);
      const qs = sp.toString();
      return apiJson<{ event: EventRow }>(
        `/api/events/${id}${qs ? `?${qs}` : ""}`,
        { method: "DELETE" }
      );
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: planningKeys.summary });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}

export function useRestoreEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ event: EventRow }>(`/api/events/${id}/restore`, {
        method: "POST",
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}

export function useDailySummaryQuery(initialData?: DailySummaryPayload) {
  return useQuery({
    queryKey: planningKeys.summary,
    queryFn: () =>
      apiJson<DailySummaryPayload>("/api/calendar?mode=summary"),
    initialData,
  });
}

export function useTrashQuery() {
  return useQuery({
    queryKey: planningKeys.trash,
    queryFn: () =>
      apiJson<{
        tasks: EnrichedTask[];
        events: EventRow[];
        reminders: ReminderRow[];
      }>("/api/trash"),
  });
}

export function useRemindersQuery(filters?: {
  task_id?: string;
  event_id?: string;
}) {
  const sp = new URLSearchParams();
  if (filters?.task_id) sp.set("task_id", filters.task_id);
  if (filters?.event_id) sp.set("event_id", filters.event_id);
  const qs = sp.toString();

  return useQuery({
    queryKey: planningKeys.reminders(filters),
    queryFn: () =>
      apiJson<{ reminders: ReminderRow[] }>(
        `/api/reminders${qs ? `?${qs}` : ""}`
      ).then((d) => d.reminders),
  });
}

export function useCreateReminderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateReminderInput) =>
      apiJson<{ reminder: ReminderRow }>("/api/reminders", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["reminders"] });
    },
  });
}

export function useUpdateReminderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateReminderInput }) =>
      apiJson<{ reminder: ReminderRow }>(`/api/reminders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["reminders"] });
    },
  });
}

export function useDeleteReminderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ reminder: ReminderRow }>(`/api/reminders/${id}`, {
        method: "DELETE",
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["reminders"] });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}

export function useRestoreReminderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiJson<{ reminder: ReminderRow }>(`/api/reminders/${id}/restore`, {
        method: "POST",
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["reminders"] });
      void qc.invalidateQueries({ queryKey: planningKeys.trash });
    },
  });
}
