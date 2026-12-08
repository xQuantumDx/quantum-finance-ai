import { TransactionType, BudgetPeriod, ReportFormat, ReportStatus } from '@prisma/client';

export type { TransactionType, BudgetPeriod, ReportFormat, ReportStatus };

export interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  currency: string;
  locale: string;
  theme: 'light' | 'dark' | 'system';
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
  isDefault: boolean;
  userId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  amount: number;
  date: Date | string;
  merchant: string;
  notes: string | null;
  type: TransactionType;
  categoryId: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  category?: Category | null;
}

export interface Budget {
  id: string;
  name: string;
  amount: number;
  period: BudgetPeriod;
  categoryId: string;
  userId: string;
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  category?: Category;
  spent?: number;
  percentage?: number;
  remaining?: number;
}

export interface BudgetWithProgress extends Budget {
  spent: number;
  percentage: number;
  remaining: number;
  isOverBudget: boolean;
}

export interface Report {
  id: string;
  title: string;
  format: ReportFormat;
  status: ReportStatus;
  fileUrl: string | null;
  periodStart: Date;
  periodEnd: Date;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}

export interface AIInsight {
  id: string;
  type: 'summary' | 'habit' | 'recommendation' | 'risk' | 'projection';
  title: string;
  content: string;
  confidence: number;
  metadata: Record<string, unknown> | null;
  userId: string;
  periodStart: Date;
  periodEnd: Date;
  isRead: boolean;
  createdAt: Date;
}

export interface DashboardStats {
  monthlyIncome: number;
  monthlyExpenses: number;
  netSavings: number;
  savingsRate: number;
  totalTransactions: number;
  budgetProgress: number;
}

export interface ChartDataPoint {
  name: string;
  value: number;
  color?: string;
  [key: string]: unknown;
}

export interface TimeSeriesDataPoint {
  date: string;
  value: number;
  [key: string]: unknown;
}

export interface CategorySpending {
  category: string;
  amount: number;
  percentage: number;
  transactionCount: number;
  color: string;
  icon: string;
}

export interface MonthlyTrend {
  month: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface BudgetPerformance {
  category: string;
  budgeted: number;
  spent: number;
  percentage: number;
  remaining: number;
  color: string;
  icon: string;
}

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TransactionFilters {
  type?: TransactionType;
  categoryId?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'date' | 'amount' | 'merchant';
  sortOrder?: 'asc' | 'desc';
}

export interface BudgetFilters {
  period?: BudgetPeriod;
  categoryId?: string;
  active?: boolean;
}

export interface CSVImportResult {
  total: number;
  imported: number;
  errors: Array<{
    row: number;
    error: string;
    data: string[];
  }>;
  duplicates: number;
}

export interface AIAnalysisRequest {
  periodStart: string;
  periodEnd: string;
}

export interface AIAnalysisResponse {
  insights: AIInsight[];
  summary: string;
}

export interface ReportGenerationRequest {
  title: string;
  format: ReportFormat;
  periodStart: string;
  periodEnd: string;
}

export type Theme = 'light' | 'dark' | 'system';

export interface NavItem {
  title: string;
  href: string;
  icon: string;
  badge?: number;
  disabled?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { title: 'Dashboard', href: '/dashboard', icon: 'layout-dashboard' },
  { title: 'Transactions', href: '/transactions', icon: 'list' },
  { title: 'Budgets', href: '/budgets', icon: 'target' },
  { title: 'Analytics', href: '/analytics', icon: 'bar-chart-2' },
  { title: 'Reports', href: '/reports', icon: 'file-text' },
  { title: 'AI Insights', href: '/ai', icon: 'brain' },
  { title: 'Settings', href: '/settings', icon: 'settings' },
];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  INCOME: 'Income',
  EXPENSE: 'Expense',
};

export const TRANSACTION_TYPE_COLORS: Record<TransactionType, string> = {
  INCOME: 'text-green-600 dark:text-green-400',
  EXPENSE: 'text-red-600 dark:text-red-400',
};

export const BUDGET_PERIOD_LABELS: Record<BudgetPeriod, string> = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  YEARLY: 'Yearly',
};

export const REPORT_FORMAT_LABELS: Record<ReportFormat, string> = {
  PDF: 'PDF',
  CSV: 'CSV',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Pending',
  GENERATING: 'Generating',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};

export const AI_INSIGHT_TYPE_LABELS: Record<AIInsight['type'], string> = {
  summary: 'Summary',
  habit: 'Spending Habit',
  recommendation: 'Recommendation',
  risk: 'Risk Indicator',
  projection: 'Projection',
};

export const AI_INSIGHT_TYPE_COLORS: Record<AIInsight['type'], string> = {
  summary: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  habit: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  recommendation: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  risk: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  projection: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
};