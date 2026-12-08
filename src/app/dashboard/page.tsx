'use client';

import { useQuery } from '@tanstack/react-query';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/ui/icons';
import { SpendingByCategory } from '@/components/charts/spending-by-category';
import { ExpensesOverTime } from '@/components/charts/expenses-over-time';
import { MonthlyTrends } from '@/components/charts/monthly-trends';
import { BudgetProgress } from '@/components/budgets/budget-progress';
import { BudgetPerformance, CategorySpending, MonthlyTrend, DashboardStats } from '@/types';
import Link from 'next/link';

async function fetchDashboardData() {
  const res = await fetch('/api/analytics?months=6');
  if (!res.ok) throw new Error('Failed to fetch dashboard data');
  const data = await res.json();
  return data.data;
}

export default function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboardData,
  });

  const stats = data?.stats;
  const categoryBreakdown = data?.categoryBreakdown || [];
  const expensesOverTime = data?.expensesOverTime || [];
  const monthlyTrends = data?.monthlyTrends || [];
  const budgetPerformance = data?.budgetPerformance || [];

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="h-24">
              <CardContent className="flex h-full items-center justify-center">
                <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="h-80">
              <CardContent className="flex h-full items-center justify-center">
                <div className="h-1/2 w-full bg-muted rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <Icons.alertCircle className="mx-auto h-12 w-12 text-destructive" />
        <h2 className="mt-4 text-xl font-semibold">Failed to load dashboard</h2>
        <p className="mt-2 text-muted-foreground">Please try again later.</p>
        <Button onClick={() => refetch()} className="mt-4">
          <Icons.refreshCw className="mr-2 h-4 w-4" />
          Retry
        </Button>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Monthly Income',
      value: formatCurrency(stats?.monthlyIncome || 0),
      icon: Icons.trendingUp,
      color: 'text-success',
      bgColor: 'bg-success/10',
      trend: '+12%',
      trendColor: 'text-success',
    },
    {
      title: 'Monthly Expenses',
      value: formatCurrency(stats?.monthlyExpenses || 0),
      icon: Icons.trendingDown,
      color: 'text-destructive',
      bgColor: 'bg-destructive/10',
      trend: '+8%',
      trendColor: 'text-destructive',
    },
    {
      title: 'Net Savings',
      value: formatCurrency(stats?.netSavings || 0),
      icon: Icons.dollarSign,
      color: stats && stats.netSavings >= 0 ? 'text-primary' : 'text-destructive',
      bgColor: stats && stats.netSavings >= 0 ? 'bg-primary/10' : 'bg-destructive/10',
      trend: `${stats?.savingsRate?.toFixed(1) || 0}% rate`,
      trendColor: stats && stats.savingsRate && stats.savingsRate >= 20 ? 'text-success' : 'text-warning',
    },
    {
      title: 'Total Transactions',
      value: stats?.totalTransactions?.toString() || '0',
      icon: Icons.list,
      color: 'text-muted-foreground',
      bgColor: 'bg-muted',
      trend: `${stats?.averageDailySpending?.toFixed(2) || 0}/day avg`,
      trendColor: 'text-muted-foreground',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back! Here's your financial overview.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Icons.download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button>
            <Icons.plus className="mr-2 h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card key={index} className="transition-shadow hover:shadow-md">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                  <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                  <div className="flex items-center gap-1">
                    <span className={cn('text-sm font-medium', stat.trendColor)}>{stat.trend}</span>
                    <span className="text-sm text-muted-foreground">vs last month</span>
                  </div>
                </div>
                <div className={cn('rounded-lg p-3', stat.bgColor)}>
                  <stat.icon className={cn('h-6 w-6', stat.color)} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Spending by Category</CardTitle>
            <Link href="/analytics" className="text-sm text-primary hover:underline">
              View details →
            </Link>
          </CardHeader>
          <CardContent>
            <SpendingByCategory data={categoryBreakdown as CategorySpending[]} height={350} />
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Expenses Over Time</CardTitle>
            <Link href="/analytics" className="text-sm text-primary hover:underline">
              View details →
            </Link>
          </CardHeader>
          <CardContent>
            <ExpensesOverTime data={expensesOverTime} height={300} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Budget Progress</CardTitle>
            <Link href="/budgets" className="text-sm text-primary hover:underline">
              Manage →
            </Link>
          </CardHeader>
          <CardContent>
            <BudgetProgress budgets={budgetPerformance as BudgetPerformance[]} />
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Monthly Trends</CardTitle>
            <Link href="/analytics" className="text-sm text-primary hover:underline">
              View details →
            </Link>
          </CardHeader>
          <CardContent>
            <MonthlyTrends data={monthlyTrends as MonthlyTrend[]} height={300} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link href="/transactions/new" className="flex w-full items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors">
              <div className="rounded-lg bg-primary/10 p-3">
                <Icons.plus className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-medium">Add Transaction</p>
                <p className="text-sm text-muted-foreground">Record income or expense</p>
              </div>
            </Link>
            <Link href="/budgets/new" className="flex w-full items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors">
              <div className="rounded-lg bg-success/10 p-3">
                <Icons.target className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="font-medium">Create Budget</p>
                <p className="text-sm text-muted-foreground">Set spending limits</p>
              </div>
            </Link>
            <Link href="/ai" className="flex w-full items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors">
              <div className="rounded-lg bg-purple/10 p-3">
                <Icons.brain className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="font-medium">AI Analysis</p>
                <p className="text-sm text-muted-foreground">Get financial insights</p>
              </div>
            </Link>
            <Link href="/reports/new" className="flex w-full items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors">
              <div className="rounded-lg bg-warning/10 p-3">
                <Icons.fileText className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="font-medium">Generate Report</p>
                <p className="text-sm text-muted-foreground">Monthly financial report</p>
              </div>
            </Link>
            <Link href="/transactions/import" className="flex w-full items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors">
              <div className="rounded-lg bg-muted p-3">
                <Icons.upload className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium">Import CSV</p>
                <p className="text-sm text-muted-foreground">Bulk import transactions</p>
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}