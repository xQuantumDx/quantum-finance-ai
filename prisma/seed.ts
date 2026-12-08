import { PrismaClient, TransactionType, BudgetPeriod } from '@prisma/client';
import { hashPassword } from '../src/lib/auth';
import { DEFAULT_CATEGORIES, formatCurrency } from '../src/lib/utils';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create demo user
  const demoEmail = 'demo@quantumfinance.ai';
  const demoPassword = await hashPassword('demo123456');

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      name: 'Demo User',
      password: demoPassword,
      currency: 'EUR',
      locale: 'en',
      theme: 'system',
    },
  });

  console.log(`✅ Created user: ${user.email}`);

  // Create default categories for user
  const categories = await Promise.all(
    DEFAULT_CATEGORIES.map(cat =>
      prisma.category.upsert({
        where: {
          name_userId: {
            name: cat.name,
            userId: user.id,
          },
        },
        update: {},
        create: {
          ...cat,
          userId: user.id,
          isDefault: true,
        },
      })
    )
  );

  console.log(`✅ Created ${categories.length} default categories`);

  // Create category map for easy lookup
  const categoryMap = new Map(categories.map(c => [c.name, c.id]));

  // Generate sample transactions for the last 3 months
  const now = new Date();
  const transactions = [];

  const sampleTransactions = [
    // Income
    { type: TransactionType.INCOME, category: 'Salary', merchant: 'TechCorp Inc.', amount: 4500, dayOffset: -5 },
    { type: TransactionType.INCOME, category: 'Freelance', merchant: 'Upwork Client', amount: 800, dayOffset: -12 },
    { type: TransactionType.INCOME, category: 'Investments', merchant: 'Dividend Payout', amount: 150, dayOffset: -20 },
    
    // Expenses - Food
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Whole Foods', amount: 127.50, dayOffset: -1 },
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Local Cafe', amount: 24.30, dayOffset: -2 },
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Restaurant', amount: 89.00, dayOffset: -5 },
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Grocery Store', amount: 67.80, dayOffset: -8 },
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Food Delivery', amount: 45.00, dayOffset: -10 },
    
    // Expenses - Transport
    { type: TransactionType.EXPENSE, category: 'Transport', merchant: 'Shell Gas Station', amount: 65.00, dayOffset: -3 },
    { type: TransactionType.EXPENSE, category: 'Transport', merchant: 'Uber', amount: 28.50, dayOffset: -7 },
    { type: TransactionType.EXPENSE, category: 'Transport', merchant: 'Metro Pass', amount: 85.00, dayOffset: -15 },
    { type: TransactionType.EXPENSE, category: 'Transport', merchant: 'Parking Garage', amount: 15.00, dayOffset: -18 },
    
    // Expenses - Housing
    { type: TransactionType.EXPENSE, category: 'Housing', merchant: 'Rent Payment', amount: 1200, dayOffset: -25 },
    
    // Expenses - Bills
    { type: TransactionType.EXPENSE, category: 'Bills & Utilities', merchant: 'Electric Company', amount: 89.50, dayOffset: -4 },
    { type: TransactionType.EXPENSE, category: 'Bills & Utilities', merchant: 'Internet Provider', amount: 59.99, dayOffset: -10 },
    { type: TransactionType.EXPENSE, category: 'Bills & Utilities', merchant: 'Phone Bill', amount: 45.00, dayOffset: -14 },
    { type: TransactionType.EXPENSE, category: 'Bills & Utilities', merchant: 'Water Utility', amount: 35.00, dayOffset: -18 },
    
    // Expenses - Shopping
    { type: TransactionType.EXPENSE, category: 'Shopping', merchant: 'Amazon', amount: 134.99, dayOffset: -6 },
    { type: TransactionType.EXPENSE, category: 'Shopping', merchant: 'Target', amount: 67.45, dayOffset: -11 },
    { type: TransactionType.EXPENSE, category: 'Shopping', merchant: 'Clothing Store', amount: 89.00, dayOffset: -19 },
    
    // Expenses - Entertainment
    { type: TransactionType.EXPENSE, category: 'Entertainment', merchant: 'Netflix', amount: 15.99, dayOffset: -2 },
    { type: TransactionType.EXPENSE, category: 'Entertainment', merchant: 'Spotify', amount: 9.99, dayOffset: -8 },
    { type: TransactionType.EXPENSE, category: 'Entertainment', merchant: 'Movie Theater', amount: 32.00, dayOffset: -13 },
    { type: TransactionType.EXPENSE, category: 'Entertainment', merchant: 'Concert Tickets', amount: 120.00, dayOffset: -22 },
    
    // Expenses - Healthcare
    { type: TransactionType.EXPENSE, category: 'Healthcare', merchant: 'Pharmacy', amount: 45.00, dayOffset: -9 },
    { type: TransactionType.EXPENSE, category: 'Healthcare', merchant: 'Dental Checkup', amount: 150.00, dayOffset: -20 },
    
    // Expenses - Education
    { type: TransactionType.EXPENSE, category: 'Education', merchant: 'Online Course', amount: 199.00, dayOffset: -16 },
    { type: TransactionType.EXPENSE, category: 'Education', merchant: 'Technical Book', amount: 49.99, dayOffset: -24 },
    
    // Expenses - Investments
    { type: TransactionType.EXPENSE, category: 'Investments', merchant: 'Vanguard ETF Purchase', amount: 500, dayOffset: -30 },
    { type: TransactionType.EXPENSE, category: 'Investments', merchant: 'Crypto Purchase', amount: 200, dayOffset: -28 },
    
    // Previous month transactions
    { type: TransactionType.INCOME, category: 'Salary', merchant: 'TechCorp Inc.', amount: 4500, dayOffset: -35 },
    { type: TransactionType.EXPENSE, category: 'Housing', merchant: 'Rent Payment', amount: 1200, dayOffset: -55 },
    { type: TransactionType.EXPENSE, category: 'Food & Dining', merchant: 'Grocery Store', amount: 450, dayOffset: -40 },
    { type: TransactionType.EXPENSE, category: 'Transport', merchant: 'Gas & Transit', amount: 200, dayOffset: -42 },
    { type: TransactionType.EXPENSE, category: 'Bills & Utilities', merchant: 'Utilities', amount: 230, dayOffset: -45 },
  ];

  for (const tx of sampleTransactions) {
    const date = new Date(now);
    date.setDate(date.getDate() + tx.dayOffset);
    date.setHours(Math.floor(Math.random() * 12) + 9, Math.floor(Math.random() * 60));

    const categoryId = categoryMap.get(tx.category);
    
    await prisma.transaction.create({
      data: {
        amount: tx.amount,
        date,
        merchant: tx.merchant,
        notes: tx.type === TransactionType.INCOME ? 'Income deposit' : undefined,
        type: tx.type,
        categoryId,
        userId: user.id,
      },
    });
  }

  console.log(`✅ Created ${sampleTransactions.length} sample transactions`);

  // Create sample budgets
  const budgets = [
    { category: 'Food & Dining', amount: 500, period: BudgetPeriod.MONTHLY },
    { category: 'Transport', amount: 150, period: BudgetPeriod.MONTHLY },
    { category: 'Entertainment', amount: 100, period: BudgetPeriod.MONTHLY },
    { category: 'Shopping', amount: 200, period: BudgetPeriod.MONTHLY },
    { category: 'Bills & Utilities', amount: 300, period: BudgetPeriod.MONTHLY },
    { category: 'Healthcare', amount: 100, period: BudgetPeriod.MONTHLY },
  ];

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  for (const budget of budgets) {
    const categoryId = categoryMap.get(budget.category);
    if (categoryId) {
      await prisma.budget.upsert({
        where: {
          userId_categoryId_period_startDate: {
            userId: user.id,
            categoryId,
            period: budget.period,
            startDate: monthStart,
          },
        },
        update: { amount: budget.amount },
        create: {
          name: `${budget.category} Budget`,
          amount: budget.amount,
          period: budget.period,
          categoryId,
          userId: user.id,
          startDate: monthStart,
          endDate: monthEnd,
        },
      });
    }
  }

  console.log(`✅ Created ${budgets.length} sample budgets`);

  // Create a sample report
  await prisma.report.create({
    data: {
      title: 'January 2024 Financial Report',
      format: 'PDF',
      status: 'COMPLETED',
      periodStart: new Date(2024, 0, 1),
      periodEnd: new Date(2024, 0, 31),
      userId: user.id,
      fileUrl: '/reports/january-2024.pdf',
      completedAt: new Date(),
    },
  });

  console.log('✅ Created sample report');

  console.log('🎉 Database seed completed successfully!');
  console.log(`
📧 Demo login: ${demoEmail}
🔑 Password: demo123456
  `);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });