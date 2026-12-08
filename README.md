# Quantum Finance AI

A modern, AI-powered personal finance dashboard built with Next.js 15, TypeScript, PostgreSQL, and Prisma. Features intelligent financial insights, budget tracking, transaction management, and beautiful data visualizations.

![Quantum Finance AI Dashboard](https://capsule-render.vercel.app/api?type=waving&height=300&color=gradient&customColorList=12,20,24,30&text=Quantum%20Finance%20AI&fontSize=50&fontColor=ffffff&animation=fadeIn&fontAlignY=40&desc=AI-Powered%20Personal%20Finance%20Platform&descAlignY=60)

## ✨ Features

### 🔐 Authentication
- **Email/Password** registration and login
- **Google OAuth** integration
- **Magic link** email authentication
- Secure session management with NextAuth.js
- Protected routes and API endpoints

### 💰 Transaction Management
- Add, edit, delete transactions
- Income & expense tracking
- Merchant, category, date, notes
- **CSV Import** with auto-category detection
- Support for common bank CSV formats
- Duplicate detection

### 📊 Budget Tracking
- Monthly/weekly/yearly budgets per category
- Real-time progress bars
- Overspending alerts
- Visual budget vs actual comparison
- Remaining budget calculations

### 📈 Analytics Dashboard
- **Monthly Income/Expenses/Savings** KPIs
- **Spending by Category** (Pie chart)
- **Expenses Over Time** (Line chart)
- **Monthly Trends** (Bar chart - Income/Expenses/Savings)
- Category breakdown with percentages
- Largest purchases tracking
- Recurring expense detection
- Average daily spending

### 🤖 AI Financial Insights
Powered by **Claude 3.5 Sonnet** via OpenRouter:
- **Financial Summary** - Executive overview
- **Spending Habits** - Pattern recognition
- **Recommendations** - Actionable savings advice
- **Risk Indicators** - Overspending, low savings, budget exceedance
- **Future Projections** - Trend-based forecasting
- Confidence scoring for each insight

### 📄 Report Generation
- **Monthly Financial Reports**
- PDF and CSV export
- AI-generated executive summary
- Category breakdown
- Budget performance
- Monthly trends

### 🎨 Design & UX
- **Dark/Light/System** theme support
- **Responsive** - Mobile-first design
- **Framer Motion** animations
- **shadcn/ui** component library
- **Lucide** icons
- Clean fintech aesthetic (Stripe/Vercel/Linear inspired)

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript 5 |
| **Styling** | Tailwind CSS |
| **UI Components** | shadcn/ui + Radix UI |
| **Database** | PostgreSQL |
| **ORM** | Prisma |
| **Auth** | NextAuth.js v4 |
| **Charts** | Recharts |
| **AI** | OpenRouter (Claude 3.5 Sonnet) |
| **State** | TanStack Query + Zustand |
| **Forms** | React Hook Form + Zod |
| **Deployment** | Vercel |

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm/yarn/pnpm

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/quantum-finance-ai.git
cd quantum-finance-ai
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
```
Edit `.env` with your configuration:
```env
DATABASE_URL="postgresql://user:pass@localhost:5432/quantum_finance"
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
OPENROUTER_API_KEY="your-openrouter-api-key"
```

4. **Set up the database**
```bash
npm run db:generate
npm run db:push
npm run db:seed
```

5. **Start development server**
```bash
npm run dev
```

Visit `http://localhost:3000`

## 📁 Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── api/               # API Routes
│   │   ├── auth/          # NextAuth endpoints
│   │   ├── transactions/  # Transaction CRUD
│   │   ├── budgets/       # Budget CRUD
│   │   ├── analytics/     # Dashboard analytics
│   │   ├── ai/            # AI analysis endpoints
│   │   ├── reports/       # Report generation
│   │   └── import/        # CSV import
│   ├── auth/              # Auth pages (login, signup)
│   ├── dashboard/         # Main dashboard
│   ├── transactions/      # Transaction pages
│   ├── budgets/           # Budget pages
│   ├── analytics/         # Analytics pages
│   ├── reports/           # Report pages
│   ├── ai/                # AI insights page
│   └── settings/          # User settings
├── components/
│   ├── ui/                # shadcn/ui components
│   ├── charts/            # Chart components
│   ├── layouts/           # Layout components
│   ├── forms/             # Form components
│   ├── transactions/      # Transaction components
│   ├── budgets/           # Budget components
│   ├── analytics/         # Analytics components
│   └── ai/                # AI components
├── features/              # Feature-based modules
├── lib/                   # Utilities & configurations
│   ├── prisma.ts          # Prisma client
│   ├── auth.ts            # NextAuth config
│   ├── ai.ts              # AI service
│   └── utils.ts           # Helper functions
├── hooks/                 # Custom React hooks
├── types/                 # TypeScript types
├── services/              # Business logic services
└── prisma/                # Prisma schema & seed
```

## 🔧 Available Scripts

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run db:generate  # Generate Prisma client
npm run db:push      # Push schema to database
npm run db:migrate   # Run migrations
npm run db:studio    # Open Prisma Studio
npm run db:seed      # Seed database with sample data
```

## 🗄 Database Schema

### Core Models
- **User** - Authentication & preferences
- **Transaction** - Income/expense records
- **Category** - Spending categories (customizable)
- **Budget** - Budget limits per category/period
- **Report** - Generated financial reports
- **AIInsight** - AI-generated insights

### Key Relationships
```
User 1──∞ Transaction
User 1──∞ Budget
User 1──∞ Category (custom)
User 1──∞ Report
User 1──∞ AIInsight
Category 1──∞ Transaction
Category 1──∞ Budget
```

## 🤖 AI Integration

The AI analysis uses **OpenRouter** with **Claude 3.5 Sonnet** to generate personalized financial insights:

```typescript
// Example insight types
type InsightType = 
  | 'summary'        // Financial overview
  | 'habit'          // Spending patterns
  | 'recommendation' // Actionable advice
  | 'risk'           // Warnings
  | 'projection';    // Future forecasts
```

### Sample AI Output
```json
{
  "insights": [
    {
      "type": "recommendation",
      "title": "Reduce Dining Expenses",
      "content": "You spent 22% more on dining this month. Reducing by 25% could save €120/month.",
      "confidence": 0.87,
      "metadata": { "category": "Food & Dining", "potentialSavings": 120 }
    }
  ],
  "summary": "Your savings rate of 18% is below the recommended 20%..."
}
```

## 📊 CSV Import

Supports multiple bank formats:
- **Standard**: Date, Description, Amount, Category
- **Bank Format 1**: Transaction Date, Description, Debit, Credit
- **Bank Format 2**: Posting Date, Description, Amount

Auto-detects categories based on merchant names.

## 🚢 Deployment

### Vercel (Recommended)
1. Push to GitHub
2. Import in Vercel
3. Add environment variables
4. Deploy

### Docker
```dockerfile
# Dockerfile included
docker build -t quantum-finance .
docker run -p 3000:3000 quantum-finance
```

### Environment Variables for Production
```env
DATABASE_URL="postgresql://..."
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="production-secret"
# ... other vars
```

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Type checking
npm run type-check
```

## 📝 License

MIT License - see [LICENSE](LICENSE) for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 🙏 Acknowledgments

- [Next.js](https://nextjs.org/)
- [Prisma](https://prisma.io/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Recharts](https://recharts.org/)
- [OpenRouter](https://openrouter.ai/)
- [Tailwind CSS](https://tailwindcss.com/)

---

Built with ❤️ for the financial freedom community.
