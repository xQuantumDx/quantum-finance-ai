import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { TransactionType } from '@prisma/client';
import { getMonthStart, getMonthEnd, formatCurrency } from '@/lib/utils';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const months = parseInt(searchParams.get('months') || '6');
    const startDate = searchParams.get('startDate') 
      ? new Date(searchParams.get('startDate')!) 
      : new Date(Date.now() - months * 30 * 24 * 60 * 60 * 1000);
    const endDate = searchParams.get('endDate') 
      ? new Date(searchParams.get('endDate')!) 
      : new Date();

    const userId = session.user.id;

    // Get all transactions in period
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startDate, lte: endDate },
      },
      include: { category: true },
      orderBy: { date: 'asc' },
    });

    // Current month stats
    const currentMonthStart = getMonthStart();
    const currentMonthEnd = getMonthEnd();
    
    const currentMonthTransactions = transactions.filter(t => 
      t.date >= currentMonthStart && t.date <= currentMonthEnd
    );

    const monthlyIncome = currentMonthTransactions
      .filter(t => t.type === TransactionType.INCOME)
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const monthlyExpenses = currentMonthTransactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const netSavings = monthlyIncome - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? (netSavings / monthlyIncome) * 100 : 0;
    const totalTransactions = currentMonthTransactions.length;

    // Category breakdown (expenses only)
    const expenseTransactions = transactions.filter(t => t.type === TransactionType.EXPENSE);
    const totalExpenses = expenseTransactions.reduce((sum, t) => sum + Number(t.amount), 0);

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
        color: data.color,
        icon: data.icon,
      }))
      .sort((a, b) => b.amount - a.amount);

    // Monthly trends
    const monthlyMap = new Map<string, { income: number; expenses: number }>();
    
    transactions.forEach(t => {
      const monthKey = t.date.toISOString().slice(0, 7); // YYYY-MM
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

    // Spending by category for charts
    const spendingByCategory = categoryBreakdown.map(c => ({
      name: c.category,
      value: c.amount,
      color: c.color,
    }));

    // Expenses over time (daily for current month)
    const dailyMap = new Map<string, number>();
    currentMonthTransactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .forEach(t => {
        const dayKey = t.date.toISOString().slice(0, 10); // YYYY-MM-DD
        dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + Number(t.amount));
      });

    const expensesOverTime = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({ date, value }));

    // Budget performance
    const budgets = await prisma.budget.findMany({
      where: {
        userId,
        startDate: { lte: currentMonthEnd },
        OR: [
          { endDate: null },
          { endDate: { gte: currentMonthStart } },
        ],
      },
      include: { category: true },
    });

    const budgetPerformance = await Promise.all(
      budgets.map(async (budget) => {
        const periodStart = budget.startDate;
        const periodEnd = budget.endDate || currentMonthEnd;

        const spent = await prisma.transaction.aggregate({
          where: {
            userId,
            categoryId: budget.categoryId,
            type: TransactionType.EXPENSE,
            date: { gte: periodStart, lte: periodEnd },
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
          remaining: budgeted - spentAmount,
          color: budget.category.color,
          icon: budget.category.icon,
        };
      })
    );

    // Average daily spending
    const daysInMonth = currentMonthEnd.getDate();
    const averageDailySpending = daysInMonth > 0 ? monthlyExpenses / daysInMonth : 0;

    // Largest purchases
    const largestPurchases = expenseTransactions
      .sort((a, b) => Number(b.amount) - Number(a.amount))
      .slice(0, 5)
      .map(t => ({
        id: t.id,
        merchant: t.merchant,
        amount: Number(t.amount),
        date: t.date,
        category: t.category?.name || 'Uncategorized',
      }));

    // Recurring expenses (same merchant, similar amount, multiple times)
    const merchantMap = new Map<string, Array<typeof transactions[0]>>();
    expenseTransactions.forEach(t => {
      const key = t.merchant.toLowerCase().trim();
      if (!merchantMap.has(key)) merchantMap.set(key, []);
      merchantMap.get(key)!.push(t);
    });

    const recurringExpenses = Array.from(merchantMap.entries())
      .filter(([, txs]) => txs.length >= 2)
      .map(([merchant, txs]) => {
        const total = txs.reduce((sum, t) => sum + Number(t.amount), 0);
        const avgAmount = total / txs.length;
        return {
          merchant,
          count: txs.length,
          totalAmount: total,
          averageAmount: avgAmount,
          lastDate: txs[txs.length - 1].date,
        };
      })
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, 10);

    return NextResponse.json({
      success: true,
      data: {
        stats: {
          monthlyIncome,
          monthlyExpenses,
          netSavings,
          savingsRate: Math.round(savingsRate * 10) / 10,
          totalTransactions,
          averageDailySpending: Math.round(averageDailySpending * 100) / 100,
        },
        categoryBreakdown,
        monthlyTrends,
        spendingByCategory,
        expensesOverTime,
        budgetPerformance,
        largestPurchases,
        recurringExpenses,
        period: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
        },
      },
    });
  } catch (error) {
    console.error('GET /api/analytics error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}