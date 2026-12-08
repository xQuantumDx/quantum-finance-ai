import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { analyzeFinances, generateMonthlyReportPrompt, FinancialData } from '@/lib/ai';
import { TransactionType } from '@prisma/client';
import { getMonthStart, getMonthEnd } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { periodStart, periodEnd } = body;

    const start = periodStart ? new Date(periodStart) : getMonthStart(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
    const end = periodEnd ? new Date(periodEnd) : getMonthEnd();

    const userId = session.user.id;

    // Fetch all required data
    const [transactions, budgets, categories] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: start, lte: end },
        },
        include: { category: true },
        orderBy: { date: 'desc' },
      }),
      prisma.budget.findMany({
        where: {
          userId,
          startDate: { lte: end },
          OR: [{ endDate: null }, { endDate: { gte: start } }],
        },
        include: { category: true },
      }),
      prisma.category.findMany({
        where: { userId },
      }),
    ]);

    // Calculate totals
    const totalIncome = transactions
      .filter(t => t.type === TransactionType.INCOME)
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const totalExpenses = transactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const netSavings = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

    // Category breakdown
    const expenseTransactions = transactions.filter(t => t.type === TransactionType.EXPENSE);
    const categoryMap = new Map<string, { amount: number; count: number; color: string; icon: string }>();
    
    expenseTransactions.forEach(t => {
      const catName = t.category?.name || 'Uncategorized';
      const existing = categoryMap.get(catName) || { amount: 0, count: 0, color: t.category?.color || '#6B7280', icon: t.category?.icon || 'more-horizontal' };
      existing.amount += Number(t.amount);
      existing.count += 1;
      categoryMap.set(catName, existing);
    });

    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([category, data]) => ({
        category,
        amount: data.amount,
        percentage: totalExpenses > 0 ? Math.round((data.amount / totalExpenses) * 100) : 0,
        transactionCount: data.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    // Budget performance
    const budgetPerformance = await Promise.all(
      budgets.map(async (budget) => {
        const spent = await prisma.transaction.aggregate({
          where: {
            userId,
            categoryId: budget.categoryId,
            type: TransactionType.EXPENSE,
            date: { gte: budget.startDate, lte: budget.endDate || end },
          },
          _sum: { amount: true },
        });

        const spentAmount = Number(spent._sum.amount || 0);
        const budgeted = Number(budget.amount);
        const percentage = budgeted > 0 ? Math.round((spentAmount / budgeted) * 100) : 0;

        return {
          category: budget.category.name,
          budgeted,
          spent: spentAmount,
          percentage,
        };
      })
    );

    // Monthly trends (last 6 months)
    const sixMonthsAgo = new Date(start);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);

    const allTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: sixMonthsAgo, lte: end },
      },
      orderBy: { date: 'asc' },
    });

    const monthlyMap = new Map<string, { income: number; expenses: number }>();
    allTransactions.forEach(t => {
      const monthKey = t.date.toISOString().slice(0, 7);
      const existing = monthlyMap.get(monthKey) || { income: 0, expenses: 0 };
      if (t.type === TransactionType.INCOME) {
        existing.income += Number(t.amount);
      } else {
        existing.expenses += Number(t.amount);
      }
      monthlyMap.set(monthKey, existing);
    });

    const monthlyTrends = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        income: data.income,
        expenses: data.expenses,
        savings: data.income - data.expenses,
      }));

    // Prepare data for AI
    const financialData: FinancialData = {
      totalIncome,
      totalExpenses,
      netSavings,
      savingsRate,
      transactions: transactions.map(t => ({
        amount: Number(t.amount),
        date: t.date.toISOString(),
        merchant: t.merchant,
        category: t.category?.name || 'Uncategorized',
        type: t.type,
      })),
      budgets: budgetPerformance,
      categoryBreakdown,
      monthlyTrends,
      periodStart: start.toISOString().split('T')[0],
      periodEnd: end.toISOString().split('T')[0],
    };

    // Get AI analysis
    const analysis = await analyzeFinances(financialData);

    // Save insights to database
    const savedInsights = await Promise.all(
      analysis.insights.map(insight =>
        prisma.aIInsight.create({
          data: {
            type: insight.type,
            title: insight.title,
            content: insight.content,
            confidence: insight.confidence,
            metadata: insight.metadata || {},
            userId,
            periodStart: start,
            periodEnd: end,
          },
        })
      )
    );

    return NextResponse.json({
      success: true,
      data: {
        insights: savedInsights,
        summary: analysis.summary,
      },
    });
  } catch (error) {
    console.error('POST /api/ai/analyze error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unread') === 'true';
    const limit = parseInt(searchParams.get('limit') || '10');

    const insights = await prisma.aIInsight.findMany({
      where: {
        userId: session.user.id,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({ success: true, data: insights });
  } catch (error) {
    console.error('GET /api/ai/analyze error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { insightId, isRead } = body;

    if (!insightId) {
      return NextResponse.json({ success: false, error: 'Insight ID required' }, { status: 400 });
    }

    const insight = await prisma.aIInsight.findFirst({
      where: { id: insightId, userId: session.user.id },
    });

    if (!insight) {
      return NextResponse.json({ success: false, error: 'Insight not found' }, { status: 404 });
    }

    const updated = await prisma.aIInsight.update({
      where: { id: insightId },
      data: { isRead: isRead ?? true },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('PUT /api/ai/analyze error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}