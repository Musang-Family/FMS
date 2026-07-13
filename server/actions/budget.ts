"use server";

import prisma from "@/lib/db";
import { revalidatePath } from "next/cache";
import { ReceiptType } from "@prisma/client";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays } from "date-fns";

export async function getBudgetsForMonth(monthDate: Date) {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);

  try {
    const budgets = await prisma.budget.findMany({
      where: {
        start_date: {
          gte: start,
        },
        end_date: {
          lte: end,
        },
      },
      orderBy: {
        start_date: "asc",
      },
    });
    return { success: true, data: budgets };
  } catch (error) {
    console.error("Failed to fetch budgets:", error);
    return { error: "Gagal mengambil data budgeting" };
  }
}

export async function createBudgetHeaders(monthDate: Date) {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);

  try {
    // Check if already exists
    const existing = await prisma.budget.findFirst({
      where: {
        start_date: {
          gte: start,
        },
        end_date: {
          lte: end,
        },
      },
    });

    if (existing) {
      return { error: "Data budgeting untuk bulan ini sudah ada." };
    }

    const headers: { start: Date; end: Date }[] = [];
    let current = start;

    while (current <= end) {
      let weekEnd = endOfWeek(current, { weekStartsOn: 1 });
      if (weekEnd > end) {
        weekEnd = end;
      }
      headers.push({ start: current, end: weekEnd });
      current = addDays(weekEnd, 1);
    }

    // Create budgets in DB
    const createdBudgets = await Promise.all(
      headers.map((header) =>
        prisma.budget.create({
          data: {
            start_date: header.start,
            end_date: header.end,
            total: 0, // Default to 0
          },
        })
      )
    );

    revalidatePath("/budgeting");
    return { success: true, data: createdBudgets };
  } catch (error) {
    console.error("Failed to create budget headers:", error);
    return { error: "Gagal membuat data budgeting" };
  }
}

export async function getBudget(id: string) {
  try {
    const budget = await prisma.budget.findUnique({
      where: { id },
    });
    return { success: true, data: budget };
  } catch (error) {
    console.error("Failed to fetch budget:", error);
    return { error: "Gagal mengambil data budgeting" };
  }
}

export async function getLocations() {
  try {
    const locations = await prisma.location.findMany({
      orderBy: { name: "asc" },
    });
    return { success: true, data: locations };
  } catch (error) {
    console.error("Failed to fetch locations:", error);
    return { error: "Gagal mengambil data lokasi" };
  }
}

export async function getBudgetDetails(budgetId: string) {
  try {
    const details = await prisma.budgetDetail.findMany({
      where: { budget_id: budgetId },
      include: { expenses: true },
      orderBy: { created_at: "asc" },
    });
    return { success: true, data: details };
  } catch (error) {
    console.error("Failed to fetch budget details:", error);
    return { error: "Gagal mengambil detail budgeting" };
  }
}

// Trigger reload after prisma generate
export async function saveBudgetDetails(budgetId: string, details: any[]) {
  try {
    // Use a transaction to ensure atomicity
    return await prisma.$transaction(async (tx) => {
      // Delete existing details
      await tx.budgetDetail.deleteMany({
        where: { budget_id: budgetId },
      });

      // Create new details
      const createdDetails = await tx.budgetDetail.createMany({
        data: details.map((detail) => ({
          budget_id: budgetId,
          name: detail.name,
          detail: detail.detail,
          quantity: detail.quantity,
          per_quantity_price: detail.per_quantity_price,
          total: detail.total,
          location_id: detail.location_id || null,
          date: detail.date ? new Date(detail.date) : null,
        })),
      });

      const totalAmount = details.reduce((sum, d) => sum + (d.total || 0), 0);

      // Update budget status to DONE and set total
      await tx.budget.update({
        where: { id: budgetId },
        data: { 
          status: "DONE",
          total: totalAmount
        },
      });

      return { success: true, data: createdDetails };
    });
  } catch (error) {
    console.error("Failed to save budget details:", error);
    return { error: `Gagal menyimpan detail budgeting: ${error instanceof Error ? error.message : String(error)}` };
  }
}

export async function createExpense(data: {
  budgetDetailId: string;
  name?: string;
  quantity: number;
  perAmountPrice: number;
  total: number;
  receiptType: ReceiptType;
  receipt?: string;
  note?: string;
  isChild?: boolean;
}) {
  try {
    const expense = await prisma.expense.create({
      data: {
        budget_detail_id: data.budgetDetailId,
        name: data.name || null,
        quantity: data.quantity,
        per_amount_price: data.perAmountPrice,
        total: data.total,
        receipt_type: data.receiptType,
        receipt: data.receipt || null,
        note: data.note || null,
        is_child: data.isChild || false,
      },
    });

    revalidatePath("/budgeting");
    return { success: true, data: expense };
  } catch (error) {
    console.error("Failed to create expense:", error);
    return { error: `Gagal mencatat realisasi: ${error instanceof Error ? error.message : String(error)}` };
  }
}

export async function deleteExpense(expenseId: string) {
  try {
    await prisma.expense.delete({
      where: { id: expenseId },
    });

    revalidatePath("/budgeting");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete expense:", error);
    return { error: `Gagal menghapus realisasi: ${error instanceof Error ? error.message : String(error)}` };
  }
}
