'use client';

import { Progress } from '@/components/ui/progress';
import { cn, formatCurrency } from '@/lib/utils';
import { BudgetPerformance } from '@/types';
import { AlertCircle, CheckCircle } from 'lucide-react';

interface BudgetProgressProps {
  budgets: BudgetPerformance[];
  compact?: boolean;
}

export function BudgetProgress({ budgets, compact = false }: BudgetProgressProps) {
  if (!budgets.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="font-medium">No budgets set</p>
        <p className="text-sm mt-1">Create a budget to track your spending</p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', compact && 'space-y-3')}>
      {budgets.map((budget) => {
        const isOver = budget.percentage > 100;
        const isWarning = budget.percentage > 80 && budget.percentage <= 100;
        const progressColor = isOver ? 'bg-destructive' : isWarning ? 'bg-warning' : 'bg-primary';

        return (
          <div key={budget.category} className={cn('space-y-2', compact && 'space-y-1')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={cn('rounded-full p-1.5 text-xs', budget.color.replace('#', 'bg-[').replace(']', ']/20 text-['))}>
                  {budget.icon}
                </span>
                <span className="font-medium text-sm">{budget.category}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className={cn('font-medium', isOver ? 'text-destructive' : isWarning ? 'text-warning' : 'text-foreground')}>
                  {formatCurrency(budget.spent)}
                </span>
                <span className="text-muted-foreground">/</span>
                <span className="font-medium text-foreground">{formatCurrency(budget.budgeted)}</span>
                {isOver && <AlertCircle className="h-4 w-4 text-destructive" />}
                {!isOver && budget.percentage >= 100 && <CheckCircle className="h-4 w-4 text-success" />}
              </div>
            </div>
            <Progress value={Math.min(budget.percentage, 100)} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{budget.percentage}% used</span>
              <span className={cn('font-medium', budget.remaining < 0 ? 'text-destructive' : 'text-success')}>
                {budget.remaining >= 0 ? formatCurrency(budget.remaining) : `Over by ${formatCurrency(Math.abs(budget.remaining))}`}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}