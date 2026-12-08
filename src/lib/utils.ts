import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  amount: number | string,
  currency: string = 'EUR',
  locale: string = 'en-US'
): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(
  num: number | string,
  locale: string = 'en-US'
): string {
  const n = typeof num === 'string' ? parseFloat(num) : num;
  return new Intl.NumberFormat(locale).format(n);
}

export function formatDate(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  },
  locale: string = 'en-US'
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, options).format(d);
}

export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (diffDays > 0) {
    return diffDays === 1 ? 'Yesterday' : `${diffDays} days ago`;
  }
  if (diffHours > 0) {
    return `${diffHours}h ago`;
  }
  if (diffMinutes > 0) {
    return `${diffMinutes}m ago`;
  }
  return 'Just now';
}

export function getMonthName(month: number, locale: string = 'en-US'): string {
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2000, month - 1, 1));
}

export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

export function getMonthStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function getMonthEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
}

export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((value / total) * 100);
}

export function calculateSavingsRate(income: number, expenses: number): number {
  if (income === 0) return 0;
  return Math.round(((income - expenses) / income) * 100);
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function parseCSV(csvText: string): string[][] {
  const lines = csvText.trim().split('\n');
  return lines.map(line => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  });
}

export function detectCSVFormat(headers: string[]): 'standard' | 'bank1' | 'bank2' | 'unknown' {
  const lowerHeaders = headers.map(h => h.toLowerCase());
  
  // Standard format: Date, Description, Amount, Category
  if (lowerHeaders.includes('date') && lowerHeaders.includes('amount')) {
    return 'standard';
  }
  
  // Bank format 1: Transaction Date, Description, Debit, Credit
  if (lowerHeaders.includes('transaction date') && (lowerHeaders.includes('debit') || lowerHeaders.includes('credit'))) {
    return 'bank1';
  }
  
  // Bank format 2: Posting Date, Description, Amount
  if (lowerHeaders.includes('posting date') && lowerHeaders.includes('amount')) {
    return 'bank2';
  }
  
  return 'unknown';
}

export const DEFAULT_CATEGORIES = [
  // Expenses
  { name: 'Food & Dining', icon: 'utensils', color: '#EF4444', type: 'EXPENSE' as const },
  { name: 'Transport', icon: 'car', color: '#3B82F6', type: 'EXPENSE' as const },
  { name: 'Housing', icon: 'home', color: '#8B5CF6', type: 'EXPENSE' as const },
  { name: 'Bills & Utilities', icon: 'file-text', color: '#F59E0B', type: 'EXPENSE' as const },
  { name: 'Shopping', icon: 'shopping-bag', color: '#EC4899', type: 'EXPENSE' as const },
  { name: 'Entertainment', icon: 'film', color: '#06B6D4', type: 'EXPENSE' as const },
  { name: 'Healthcare', icon: 'heart-pulse', color: '#EF4444', type: 'EXPENSE' as const },
  { name: 'Education', icon: 'graduation-cap', color: '#8B5CF6', type: 'EXPENSE' as const },
  { name: 'Investments', icon: 'trending-up', color: '#10B981', type: 'EXPENSE' as const },
  { name: 'Other', icon: 'more-horizontal', color: '#6B7280', type: 'EXPENSE' as const },
  
  // Income
  { name: 'Salary', icon: 'briefcase', color: '#10B981', type: 'INCOME' as const },
  { name: 'Freelance', icon: 'laptop', color: '#06B6D4', type: 'INCOME' as const },
  { name: 'Investments', icon: 'trending-up', color: '#8B5CF6', type: 'INCOME' as const },
  { name: 'Gifts', icon: 'gift', color: '#F59E0B', type: 'INCOME' as const },
  { name: 'Other Income', icon: 'plus-circle', color: '#6B7280', type: 'INCOME' as const },
];

export const CHART_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
  '#84CC16', // lime
  '#6366F1', // indigo
];