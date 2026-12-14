import {
  createCategorySchema,
  updateCategorySchema,
} from "@/lib/schemas/category";
import {
  type ActorContext,
  type PlanningDb,
  recordAuditLog,
} from "@/lib/operations/audit";
import type { CategoryRow } from "@/types/database";

export async function getCategories(
  db: PlanningDb,
  ctx: ActorContext
): Promise<CategoryRow[]> {
  const { data, error } = await db
    .from("categories")
    .select("*")
    .eq("user_id", ctx.userId)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch categories: ${error.message}`);
  }
  return data ?? [];
}

export async function createCategory(
  db: PlanningDb,
  ctx: ActorContext,
  rawInput: unknown
): Promise<CategoryRow> {
  const input = createCategorySchema.parse(rawInput);

  const { data, error } = await db
    .from("categories")
    .insert({
      user_id: ctx.userId,
      name: input.name,
      color: input.color,
      icon: input.icon ?? null,
      visible: input.visible,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create category: ${error?.message ?? ""}`);
  }

  await recordAuditLog(ctx, {
    entityType: "category",
    entityId: data.id,
    action: "create",
    before: null,
    after: data as unknown as Record<string, unknown>,
  });

  return data;
}

export async function updateCategory(
  db: PlanningDb,
  ctx: ActorContext,
  categoryId: string,
  rawInput: unknown
): Promise<CategoryRow> {
  const input = updateCategorySchema.parse(rawInput);

  const { data: before } = await db
    .from("categories")
    .select("*")
    .eq("id", categoryId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!before) throw new Error("Category not found");

  const { data: updated, error } = await db
    .from("categories")
    .update({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.visible !== undefined ? { visible: input.visible } : {}),
    })
    .eq("id", categoryId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update category: ${error?.message ?? ""}`);
  }

  await recordAuditLog(ctx, {
    entityType: "category",
    entityId: updated.id,
    action: "update",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return updated;
}

export async function deleteCategory(
  db: PlanningDb,
  ctx: ActorContext,
  categoryId: string
): Promise<void> {
  const { data: before } = await db
    .from("categories")
    .select("*")
    .eq("id", categoryId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!before) throw new Error("Category not found");

  const { error } = await db
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", ctx.userId);

  if (error) {
    throw new Error(`Failed to delete category: ${error.message}`);
  }

  await recordAuditLog(ctx, {
    entityType: "category",
    entityId: categoryId,
    action: "delete",
    before: before as unknown as Record<string, unknown>,
    after: null,
  });
}
