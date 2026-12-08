'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { cn } from '@/lib/utils';
import { MonthlyTrend } from '@/types';

interface MonthlyTrendsProps {
  data: MonthlyTrend[];
  height?: number;
}

export function MonthlyTrends({ data, height = 300 }: MonthlyTrendsProps) {
  if (!data.length) {
    return (
      <div className="flex h-[300px] items-center justify-center text-muted-foreground">
        No trend data available
      </div>
    );
  }

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="month"
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            tickLine={{ stroke: 'hsl(var(--border))' }}
          />
          <YAxis
            tickFormatter={(value) => new Intl.NumberFormat('en-US', { 
              style: 'currency', 
              currency: 'EUR',
              notation: 'compact',
              maximumFractionDigits: 0 
            }).format(value)}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            tickLine={{ stroke: 'hsl(var(--border))' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'hsl(var(--popover))',
              border: '1px solid hsl(var(--border))',
              borderRadius: '8px',
            }}
            formatter={(value: number, name: string) => [
              new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(value),
              name,
            ]}
            labelFormatter={(value) => {
              const [year, month] = value.split('-');
              return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', { 
                month: 'long', 
                year: 'numeric' 
              });
            }}
          />
          <Legend />
          <Bar dataKey="income" fill="#10B981" name="Income" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" fill="#EF4444" name="Expenses" radius={[4, 4, 0, 0]} />
          <Bar dataKey="savings" fill="#3B82F6" name="Savings" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}