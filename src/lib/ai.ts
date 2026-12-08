import OpenAI from 'openai';

const openrouter = new OpenAI({
  baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
  defaultHeaders: {
    'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    'X-Title': 'Quantum Finance AI',
  },
});

export interface FinancialData {
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  transactions: Array<{
    amount: number;
    date: string;
    merchant: string;
    category: string;
    type: 'INCOME' | 'EXPENSE';
  }>;
  budgets: Array<{
    category: string;
    budgeted: number;
    spent: number;
    percentage: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    amount: number;
    percentage: number;
    transactionCount: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  periodStart: string;
  periodEnd: string;
}

export interface AIInsight {
  type: 'summary' | 'habit' | 'recommendation' | 'risk' | 'projection';
  title: string;
  content: string;
  confidence: number;
  metadata?: Record<string, unknown>;
}

export interface AIAnalysisResponse {
  insights: AIInsight[];
  summary: string;
}

const SYSTEM_PROMPT = `You are a professional financial advisor AI for "Quantum Finance AI", a personal finance application. 
Analyze the user's financial data and provide actionable, personalized insights.

Your response MUST be a valid JSON object with this exact structure:
{
  "insights": [
    {
      "type": "summary|habit|recommendation|risk|projection",
      "title": "Short descriptive title",
      "content": "Detailed insight content with specific numbers and actionable advice",
      "confidence": 0.0-1.0,
      "metadata": {}
    }
  ],
  "summary": "One paragraph executive summary of the user's financial health"
}

Guidelines:
- Be specific with numbers and percentages from the data
- Provide actionable recommendations
- Identify risks clearly
- Use a professional, encouraging tone
- Focus on the most impactful insights (max 5-7 insights)
- Confidence should reflect data quality and certainty`;

const USER_PROMPT_TEMPLATE = `Analyze the following financial data for the period {periodStart} to {periodEnd}:

FINANCIAL OVERVIEW:
- Total Income: {totalIncome}
- Total Expenses: {totalExpenses}
- Net Savings: {netSavings}
- Savings Rate: {savingsRate}%

CATEGORY BREAKDOWN:
{categoryBreakdown}

BUDGET PERFORMANCE:
{budgets}

MONTHLY TRENDS:
{monthlyTrends}

RECENT TRANSACTIONS (last 20):
{transactions}

Please provide:
1. Financial Summary - Overall assessment
2. Spending Habits - Key patterns noticed
3. Recommendations - Specific actionable advice to save money
4. Risk Indicators - Overspending, budget exceedance, insufficient savings, high recurring costs
5. Future Projections - Based on current patterns`;

function formatCategoryBreakdown(data: FinancialData['categoryBreakdown']): string {
  return data
    .map(c => `- ${c.category}: ${c.amount.toFixed(2)} (${c.percentage}%, ${c.transactionCount} transactions)`)
    .join('\n');
}

function formatBudgets(data: FinancialData['budgets']): string {
  return data
    .map(b => `- ${b.category}: Budgeted ${b.budgeted.toFixed(2)}, Spent ${b.spent.toFixed(2)} (${b.percentage}%)`)
    .join('\n');
}

function formatMonthlyTrends(data: FinancialData['monthlyTrends']): string {
  return data
    .map(m => `- ${m.month}: Income ${m.income.toFixed(2)}, Expenses ${m.expenses.toFixed(2)}, Savings ${m.savings.toFixed(2)}`)
    .join('\n');
}

function formatTransactions(data: FinancialData['transactions']): string {
  return data
    .slice(0, 20)
    .map(t => `- ${t.date}: ${t.merchant} (${t.category}) - ${t.type === 'EXPENSE' ? '-' : '+'}${t.amount.toFixed(2)}`)
    .join('\n');
}

export async function analyzeFinances(data: FinancialData): Promise<AIAnalysisResponse> {
  const userPrompt = USER_PROMPT_TEMPLATE
    .replace('{periodStart}', data.periodStart)
    .replace('{periodEnd}', data.periodEnd)
    .replace('{totalIncome}', data.totalIncome.toFixed(2))
    .replace('{totalExpenses}', data.totalExpenses.toFixed(2))
    .replace('{netSavings}', data.netSavings.toFixed(2))
    .replace('{savingsRate}', data.savingsRate.toFixed(1))
    .replace('{categoryBreakdown}', formatCategoryBreakdown(data.categoryBreakdown))
    .replace('{budgets}', formatBudgets(data.budgets))
    .replace('{monthlyTrends}', formatMonthlyTrends(data.monthlyTrends))
    .replace('{transactions}', formatTransactions(data.transactions));

  try {
    const completion = await openrouter.chat.completions.create({
      model: 'anthropic/claude-3.5-sonnet',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 2000,
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);
    
    // Validate response structure
    if (!parsed.insights || !Array.isArray(parsed.insights)) {
      throw new Error('Invalid AI response structure');
    }

    return parsed as AIAnalysisResponse;
  } catch (error) {
    console.error('AI Analysis Error:', error);
    
    // Fallback response
    return generateFallbackInsights(data);
  }
}

function generateFallbackInsights(data: FinancialData): AIAnalysisResponse {
  const insights: AIInsight[] = [];
  
  // Summary
  insights.push({
    type: 'summary',
    title: 'Financial Overview',
    content: `This period you earned ${data.totalIncome.toFixed(2)} and spent ${data.totalExpenses.toFixed(2)}, resulting in net savings of ${data.netSavings.toFixed(2)} (${data.savingsRate}% savings rate).`,
    confidence: 0.9,
  });

  // Top spending category
  if (data.categoryBreakdown.length > 0) {
    const topCategory = data.categoryBreakdown[0];
    insights.push({
      type: 'habit',
      title: 'Top Spending Category',
      content: `${topCategory.category} represents ${topCategory.percentage}% of your total spending (${topCategory.amount.toFixed(2)} across ${topCategory.transactionCount} transactions).`,
      confidence: 0.95,
    });
  }

  // Budget exceedance
  const overBudget = data.budgets.filter(b => b.percentage > 100);
  if (overBudget.length > 0) {
    insights.push({
      type: 'risk',
      title: 'Budget Exceeded',
      content: `You exceeded budget in ${overBudget.length} categor${overBudget.length > 1 ? 'ies' : 'y'}: ${overBudget.map(b => b.category).join(', ')}. Consider adjusting spending or increasing budgets.`,
      confidence: 0.9,
    });
  }

  // Savings rate check
  if (data.savingsRate < 10) {
    insights.push({
      type: 'risk',
      title: 'Low Savings Rate',
      content: `Your savings rate of ${data.savingsRate}% is below the recommended 20%. Focus on reducing expenses or increasing income to build financial security.`,
      confidence: 0.85,
    });
  } else if (data.savingsRate >= 20) {
    insights.push({
      type: 'summary',
      title: 'Healthy Savings Rate',
      content: `Great job! Your ${data.savingsRate}% savings rate exceeds the recommended 20%. You're building strong financial foundations.`,
      confidence: 0.9,
    });
  }

  // Monthly trend
  if (data.monthlyTrends.length >= 2) {
    const current = data.monthlyTrends[data.monthlyTrends.length - 1];
    const previous = data.monthlyTrends[data.monthlyTrends.length - 2];
    const expenseChange = ((current.expenses - previous.expenses) / previous.expenses) * 100;
    
    if (Math.abs(expenseChange) > 10) {
      insights.push({
        type: 'habit',
        title: expenseChange > 0 ? 'Expenses Increased' : 'Expenses Decreased',
        content: `Your expenses ${expenseChange > 0 ? 'increased' : 'decreased'} by ${Math.abs(expenseChange).toFixed(1)}% compared to last month (${previous.expenses.toFixed(2)} → ${current.expenses.toFixed(2)}).`,
        confidence: 0.85,
      });
    }
  }

  // Recommendation
  if (data.categoryBreakdown.length > 0) {
    const topExpense = data.categoryBreakdown[0];
    const potentialSavings = topExpense.amount * 0.25;
    insights.push({
      type: 'recommendation',
      title: 'Reduce Top Expense Category',
      content: `Reducing ${topExpense.category} spending by 25% could save approximately ${potentialSavings.toFixed(2)} per month.`,
      confidence: 0.75,
      metadata: { category: topExpense.category, potentialSavings },
    });
  }

  return {
    insights,
    summary: `Your financial health shows a ${data.savingsRate}% savings rate with ${data.totalIncome.toFixed(2)} income vs ${data.totalExpenses.toFixed(2)} expenses. ${data.savingsRate >= 20 ? 'You are on track with healthy savings habits.' : 'Consider increasing your savings rate for better financial security.'}`,
  };
}

export async function generateMonthlyReportPrompt(data: FinancialData): Promise<string> {
  const prompt = `Generate a professional monthly financial report summary based on this data:

Period: ${data.periodStart} to ${data.periodEnd}

OVERVIEW:
- Total Income: ${data.totalIncome.toFixed(2)}
- Total Expenses: ${data.totalExpenses.toFixed(2)}
- Net Savings: ${data.netSavings.toFixed(2)}
- Savings Rate: ${data.savingsRate}%

CATEGORY BREAKDOWN:
${formatCategoryBreakdown(data.categoryBreakdown)}

BUDGET PERFORMANCE:
${formatBudgets(data.budgets)}

MONTHLY TRENDS:
${formatMonthlyTrends(data.monthlyTrends)}

Write a concise, professional financial report summary (2-3 paragraphs) suitable for a PDF report.`;

  try {
    const completion = await openrouter.chat.completions.create({
      model: 'anthropic/claude-3.5-sonnet',
      messages: [
        { role: 'system', content: 'You are a professional financial report writer. Generate concise, well-structured report summaries.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 500,
    });

    return completion.choices[0]?.message?.content || 'Report summary unavailable.';
  } catch (error) {
    console.error('Report Generation Error:', error);
    return `Financial Report for ${data.periodStart} to ${data.periodEnd}\n\nTotal Income: ${data.totalIncome.toFixed(2)}\nTotal Expenses: ${data.totalExpenses.toFixed(2)}\nNet Savings: ${data.netSavings.toFixed(2)}\nSavings Rate: ${data.savingsRate}%`;
  }
}