import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { TransactionType } from '@prisma/client';
import { parseCSV, detectCSVFormat, DEFAULT_CATEGORIES } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
    }

    if (!file.name.endsWith('.csv')) {
      return NextResponse.json({ success: false, error: 'File must be a CSV' }, { status: 400 });
    }

    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length < 2) {
      return NextResponse.json({ success: false, error: 'CSV must have at least a header and one data row' }, { status: 400 });
    }

    const headers = rows[0];
    const format = detectCSVFormat(headers);
    
    // Get user's categories for mapping
    const userCategories = await prisma.category.findMany({
      where: { userId: session.user.id },
    });

    const categoryMap = new Map(
      userCategories.map(c => [c.name.toLowerCase(), c.id])
    );

    // Add default categories to map
    DEFAULT_CATEGORIES.forEach(cat => {
      categoryMap.set(cat.name.toLowerCase(), cat.name);
    });

    const results = {
      total: 0,
      imported: 0,
      errors: [] as Array<{ row: number; error: string; data: string[] }>,
      duplicates: 0,
    };

    const dataRows = rows.slice(1);
    results.total = dataRows.length;

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i];
      const rowNum = i + 2; // 1-indexed + header

      try {
        let date: Date;
        let merchant: string;
        let amount: number;
        let type: TransactionType;
        let categoryId: string | null = null;
        let notes: string | null = null;

        if (format === 'standard') {
          // Date, Description, Amount, Category
          const dateIdx = headers.findIndex(h => h.toLowerCase() === 'date');
          const descIdx = headers.findIndex(h => h.toLowerCase() === 'description');
          const amountIdx = headers.findIndex(h => h.toLowerCase() === 'amount');
          const catIdx = headers.findIndex(h => h.toLowerCase() === 'category');

          date = new Date(row[dateIdx]);
          merchant = row[descIdx] || 'Unknown';
          amount = Math.abs(parseFloat(row[amountIdx]) || 0);
          type = parseFloat(row[amountIdx]) >= 0 ? TransactionType.INCOME : TransactionType.EXPENSE;
          
          if (catIdx >= 0 && row[catIdx]) {
            const catName = row[catIdx].toLowerCase();
            categoryId = categoryMap.get(catName) || null;
          }
        } else if (format === 'bank1') {
          // Transaction Date, Description, Debit, Credit
          const dateIdx = headers.findIndex(h => h.toLowerCase() === 'transaction date');
          const descIdx = headers.findIndex(h => h.toLowerCase() === 'description');
          const debitIdx = headers.findIndex(h => h.toLowerCase() === 'debit');
          const creditIdx = headers.findIndex(h => h.toLowerCase() === 'credit');

          date = new Date(row[dateIdx]);
          merchant = row[descIdx] || 'Unknown';
          const debit = parseFloat(row[debitIdx]) || 0;
          const credit = parseFloat(row[creditIdx]) || 0;
          
          if (debit > 0) {
            amount = debit;
            type = TransactionType.EXPENSE;
          } else {
            amount = credit;
            type = TransactionType.INCOME;
          }
        } else if (format === 'bank2') {
          // Posting Date, Description, Amount
          const dateIdx = headers.findIndex(h => h.toLowerCase() === 'posting date');
          const descIdx = headers.findIndex(h => h.toLowerCase() === 'description');
          const amountIdx = headers.findIndex(h => h.toLowerCase() === 'amount');

          date = new Date(row[dateIdx]);
          merchant = row[descIdx] || 'Unknown';
          amount = Math.abs(parseFloat(row[amountIdx]) || 0);
          type = parseFloat(row[amountIdx]) >= 0 ? TransactionType.INCOME : TransactionType.EXPENSE;
        } else {
          // Try to auto-detect
          const dateIdx = headers.findIndex(h => h.toLowerCase().includes('date'));
          const descIdx = headers.findIndex(h => 
            h.toLowerCase().includes('desc') || h.toLowerCase().includes('merchant')
          );
          const amountIdx = headers.findIndex(h => h.toLowerCase().includes('amount'));

          if (dateIdx === -1 || amountIdx === -1) {
            throw new Error('Could not detect required columns (date, amount)');
          }

          date = new Date(row[dateIdx]);
          merchant = descIdx >= 0 ? (row[descIdx] || 'Unknown') : 'Unknown';
          amount = Math.abs(parseFloat(row[amountIdx]) || 0);
          
          // Try to determine type from other columns
          const debitIdx = headers.findIndex(h => h.toLowerCase() === 'debit');
          const creditIdx = headers.findIndex(h => h.toLowerCase() === 'credit');
          const typeIdx = headers.findIndex(h => h.toLowerCase() === 'type');

          if (debitIdx >= 0 && parseFloat(row[debitIdx]) > 0) {
            type = TransactionType.EXPENSE;
          } else if (creditIdx >= 0 && parseFloat(row[creditIdx]) > 0) {
            type = TransactionType.INCOME;
          } else if (typeIdx >= 0) {
            type = row[typeIdx].toLowerCase() === 'income' ? TransactionType.INCOME : TransactionType.EXPENSE;
          } else {
            type = TransactionType.EXPENSE; // Default
          }
        }

        if (isNaN(date.getTime())) {
          throw new Error('Invalid date format');
        }

        if (isNaN(amount) || amount <= 0) {
          throw new Error('Invalid amount');
        }

        // Auto-categorize based on merchant name
        if (!categoryId) {
          categoryId = await categorizeTransaction(merchant, type, categoryMap);
        }

        // Check for duplicate
        const existing = await prisma.transaction.findFirst({
          where: {
            userId: session.user.id,
            date: date,
            merchant: merchant,
            amount: amount,
            type: type,
          },
        });

        if (existing) {
          results.duplicates++;
          continue;
        }

        await prisma.transaction.create({
          data: {
            amount,
            date,
            merchant,
            notes,
            type,
            categoryId,
            userId: session.user.id,
          },
        });

        results.imported++;
      } catch (error) {
        results.errors.push({
          row: rowNum,
          error: error instanceof Error ? error.message : 'Unknown error',
          data: row,
        });
      }
    }

    return NextResponse.json({ success: true, data: results });
  } catch (error) {
    console.error('POST /api/import error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

async function categorizeTransaction(
  merchant: string,
  type: TransactionType,
  categoryMap: Map<string, string>
): Promise<string | null> {
  const merchantLower = merchant.toLowerCase();
  
  const keywordMap: Record<string, string[]> = {
    'Food & Dining': ['restaurant', 'cafe', 'coffee', 'food', 'dining', 'pizza', 'burger', 'mcdonald', 'starbucks', 'subway', 'kfc', 'domino'],
    'Transport': ['uber', 'lyft', 'taxi', 'bus', 'train', 'metro', 'fuel', 'gas', 'shell', 'bp', 'exxon', 'parking', 'toll'],
    'Housing': ['rent', 'mortgage', 'property', 'hoa', 'landlord'],
    'Bills & Utilities': ['electric', 'water', 'gas bill', 'internet', 'phone', 'mobile', 'verizon', 'at&t', 't-mobile', 'comcast', 'utility'],
    'Shopping': ['amazon', 'walmart', 'target', 'costco', 'ebay', 'shop', 'store', 'mall'],
    'Entertainment': ['netflix', 'spotify', 'disney', 'hulu', 'movie', 'theater', 'concert', 'game', 'steam', 'playstation', 'xbox'],
    'Healthcare': ['pharmacy', 'doctor', 'hospital', 'clinic', 'dental', 'vision', 'cvs', 'walgreens', 'medical'],
    'Education': ['university', 'college', 'school', 'course', 'udemy', 'coursera', 'book', 'tuition'],
    'Investments': ['vanguard', 'fidelity', 'schwab', 'robinhood', 'coinbase', 'binance', 'invest', 'etf', 'stock'],
    'Salary': ['salary', 'payroll', 'wage', 'income', 'paycheck', 'direct deposit'],
    'Freelance': ['upwork', 'fiverr', 'freelance', 'contract', 'invoice'],
    'Gifts': ['gift', 'birthday', 'christmas', 'present'],
  };

  for (const [category, keywords] of Object.entries(keywordMap)) {
    if (keywords.some(k => merchantLower.includes(k))) {
      const catId = categoryMap.get(category.toLowerCase());
      if (catId) return catId;
    }
  }

  // Default category based on type
  const defaultCat = type === TransactionType.INCOME ? 'Other Income' : 'Other';
  return categoryMap.get(defaultCat.toLowerCase()) || null;
}