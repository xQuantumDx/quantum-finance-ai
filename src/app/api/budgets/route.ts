import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { BudgetPeriod } from '@prisma/client';
import { z } from 'zod';
import { getMonthStart, getMonthEnd } from '@/lib/utils';

const createBudgetSchema = z.object({
  name: z.string().min(1).max(100),
  amount: z.number().positive(),
  period: z.nativeEnum(BudgetPeriod).default(BudgetPeriod.MONTHLY),
  categoryId: z.string(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional().nullable(),
});

const querySchema = z.object({
  period: z.nativeEnum(BudgetPeriod).optional(),
  categoryId: z.string().optional(),
  active: z.coerce.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const params = querySchema.parse(Object.fromEntries(searchParams));

    const now = new Date();
    const where: Record<string, unknown> = {
      userId: session.user.id,
    };

    if (params.period) where.period = params.period;
    if (params.categoryId) where.categoryId = params.categoryId;
    if (params.active) {
      where.startDate = { lte: now };
      where.OR = [
        { endDate: null },
        { endDate: { gte: now } },
      ];
    }

    const budgets = await prisma.budget.findMany({
      where,
      include: { category: true },
      orderBy: { startDate: 'desc' },
    });

    // Calculate spent amounts for each budget
    const budgetsWithProgress = await Promise.all(
      budgets.map(async (budget) => {
        const periodStart = budget.startDate;
        const periodEnd = budget.endDate || (budget.period === BudgetPeriod.MONTHLY 
          ? getMonthEnd(budget.startDate) 
          : budget.period === BudgetPeriod.WEEKLY
            ? new Date(budget.startDate.getTime() + 7 * 24 * 60 * 60 * 1000)
            : new Date(budget.startDate.getTime() + 365 * 24 * 60 * 60 * 1000));

        const transactions = await prisma.transaction.aggregate({
          where: {
            userId: session.user.id,
            categoryId: budget.categoryId,
            type: 'EXPENSE',
            date: { gte: periodStart, lte: periodEnd },
          },
          _sum: { amount: true },
        });

        const spent = Number(transactions._sum.amount || 0);
        const budgeted = Number(budget.amount);
        const percentage = budgeted > 0 ? Math.round((spent / budgeted) * 100) : 0;

        return {
          ...budget,
          amount: budgeted,
          spent,
          percentage,
          remaining: budgeted - spent,
          isOverBudget: spent > budgeted,
        };
      })
    );

    return NextResponse.json({ success: true, data: budgetsWithProgress });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error('GET /api/budgets error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const data = createBudgetSchema.parse(body);

    const startDate = data.startDate ? new Date(data.startDate) : getMonthStart();
    const endDate = data.endDate ? new Date(data.endDate) : null;

    // Check for existing budget for same category/period
    const existing = await prisma.budget.findFirst({
      where: {
        userId: session.user.id,
        categoryId: data.categoryId,
        period: data.period,
        startDate: startDate,
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Budget already exists for this category and period' },
        { status: 400 }
      );
    }

    const budget = await prisma.budget.create({
      data: {
        ...data,
        startDate,
        endDate,
        userId: session.user.id,
      },
      include: { category: true },
    });

    return NextResponse.json({ success: true, data: budget }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error('POST /api/budgets error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}