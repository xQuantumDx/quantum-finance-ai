import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { ReportFormat, ReportStatus } from '@prisma/client';
import { generateMonthlyReportPrompt, FinancialData } from '@/lib/ai';
import { TransactionType } from '@prisma/client';
import { getMonthStart, getMonthEnd, formatCurrency } from '@/lib/utils';
import { z } from 'zod';

const createReportSchema = z.object({
  title: z.string().min(1).max(200),
  format: z.nativeEnum(ReportFormat),
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '10');

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.report.count({ where: { userId: session.user.id } }),
    ]);

    return NextResponse.json({
      success: true,
      data: reports,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error('GET /api/reports error:', error);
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
    const data = createReportSchema.parse(body);

    const periodStart = new Date(data.periodStart);
    const periodEnd = new Date(data.periodEnd);
    const userId = session.user.id;

    // Create report record
    const report = await prisma.report.create({
      data: {
        title: data.title,
        format: data.format,
        status: ReportStatus.GENERATING,
        periodStart,
        periodEnd,
        userId,
      },
    });

    // Generate report asynchronously
    generateReport(report.id, userId, periodStart, periodEnd, data.format, data.title).catch(err => {
      console.error('Report generation failed:', err);
    });

    return NextResponse.json({ success: true, data: report }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error('POST /api/reports error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

async function generateReport(
  reportId: string,
  userId: string,
  periodStart: Date,
  periodEnd: Date,
  format: ReportFormat,
  title: string
) {
  try {
    // Fetch all data
    const [transactions, budgets, user] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: periodStart, lte: periodEnd },
        },
        include: { category: true },
        orderBy: { date: 'desc' },
      }),
      prisma.budget.findMany({
        where: {
          userId,
          startDate: { lte: periodEnd },
          OR: [{ endDate: null }, { endDate: { gte: periodStart } }],
        },
        include: { category: true },
      }),
      prisma.user.findUnique({ where: { id: userId } }),
    ]);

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
    const categoryMap = new Map<string, { amount: number; count: number }>();
    
    expenseTransactions.forEach(t => {
      const catName = t.category?.name || 'Uncategorized';
      const existing = categoryMap.get(catName) || { amount: 0, count: 0 };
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
            date: { gte: budget.startDate, lte: budget.endDate || periodEnd },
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
        };
      })
    );

    // Monthly trends
    const sixMonthsAgo = new Date(periodStart);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);

    const allTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: sixMonthsAgo, lte: periodEnd },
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
      periodStart: periodStart.toISOString().split('T')[0],
      periodEnd: periodEnd.toISOString().split('T')[0],
    };

    // Generate AI summary
    const aiSummary = await generateMonthlyReportPrompt(financialData);

    let fileUrl: string | null = null;
    let content: string;

    if (format === ReportFormat.CSV) {
      content = generateCSVReport(financialData, aiSummary, user?.currency || 'EUR');
      fileUrl = `data:text/csv;charset=utf-8,${encodeURIComponent(content)}`;
    } else {
      content = generatePDFReport(financialData, aiSummary, user?.currency || 'EUR', title);
      fileUrl = `data:application/pdf;base64,${Buffer.from(content).toString('base64')}`;
    }

    await prisma.report.update({
      where: { id: reportId },
      data: {
        status: ReportStatus.COMPLETED,
        fileUrl,
        completedAt: new Date(),
      },
    });
  } catch (error) {
    console.error('Report generation error:', error);
    await prisma.report.update({
      where: { id: reportId },
      data: { status: ReportStatus.FAILED },
    });
  }
}

function generateCSVReport(data: FinancialData, aiSummary: string, currency: string): string {
  const lines = [
    'Quantum Finance AI - Monthly Report',
    `Period: ${data.periodStart} to ${data.periodEnd}`,
    `Generated: ${new Date().toISOString()}`,
    '',
    'FINANCIAL SUMMARY',
    `Total Income,${formatCurrency(data.totalIncome, currency)}`,
    `Total Expenses,${formatCurrency(data.totalExpenses, currency)}`,
    `Net Savings,${formatCurrency(data.netSavings, currency)}`,
    `Savings Rate,${data.savingsRate.toFixed(1)}%`,
    '',
    'CATEGORY BREAKDOWN',
    'Category,Amount,Percentage,Transactions',
    ...data.categoryBreakdown.map(c => 
      `${c.category},${formatCurrency(c.amount, currency)},${c.percentage}%,${c.transactionCount}`
    ),
    '',
    'BUDGET PERFORMANCE',
    'Category,Budgeted,Spent,Percentage,Remaining',
    ...data.budgets.map(b => 
      `${b.category},${formatCurrency(b.budgeted, currency)},${formatCurrency(b.spent, currency)},${b.percentage}%,${formatCurrency(b.budgeted - b.spent, currency)}`
    ),
    '',
    'MONTHLY TRENDS',
    'Month,Income,Expenses,Savings',
    ...data.monthlyTrends.map(m => 
      `${m.month},${formatCurrency(m.income, currency)},${formatCurrency(m.expenses, currency)},${formatCurrency(m.savings, currency)}`
    ),
    '',
    'AI SUMMARY',
    aiSummary.replace(/\n/g, ' '),
  ];

  return lines.join('\n');
}

function generatePDFReport(data: FinancialData, aiSummary: string, currency: string, title: string): string {
  // Simple text-based PDF content (in production, use pdfmake or similar)
  const lines = [
    'QUANTUM FINANCE AI - MONTHLY FINANCIAL REPORT',
    '=============================================',
    '',
    `Report: ${title}`,
    `Period: ${data.periodStart} to ${data.periodEnd}`,
    `Generated: ${new Date().toLocaleDateString()}`,
    '',
    'FINANCIAL SUMMARY',
    '-----------------',
    `Total Income:      ${formatCurrency(data.totalIncome, currency)}`,
    `Total Expenses:    ${formatCurrency(data.totalExpenses, currency)}`,
    `Net Savings:       ${formatCurrency(data.netSavings, currency)}`,
    `Savings Rate:      ${data.savingsRate.toFixed(1)}%`,
    '',
    'CATEGORY BREAKDOWN',
    '------------------',
    ...data.categoryBreakdown.map(c => 
      `${c.category.padEnd(25)} ${formatCurrency(c.amount, currency).padStart(12)}  ${c.percentage}%  (${c.transactionCount} txns)`
    ),
    '',
    'BUDGET PERFORMANCE',
    '------------------',
    ...data.budgets.map(b => {
      const status = b.percentage > 100 ? ' ⚠ OVER' : b.percentage > 80 ? ' ⚡' : '';
      return `${b.category.padEnd(25)} Budget: ${formatCurrency(b.budgeted, currency).padStart(10)}  Spent: ${formatCurrency(b.spent, currency).padStart(10)}  ${b.percentage}%${status}`;
    }),
    '',
    'MONTHLY TRENDS',
    '--------------',
    ...data.monthlyTrends.map(m => 
      `${m.month}  Income: ${formatCurrency(m.income, currency).padStart(10)}  Expenses: ${formatCurrency(m.expenses, currency).padStart(10)}  Savings: ${formatCurrency(m.savings, currency).padStart(10)}`
    ),
    '',
    'AI GENERATED INSIGHTS',
    '---------------------',
    aiSummary,
    '',
    '---',
    'Generated by Quantum Finance AI',
    'https://quantumfinance.ai',
  ];

  return lines.join('\n');
}