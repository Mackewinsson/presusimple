import { PRODUCTION_APP_URL, SUPPORT_EMAIL } from "@/lib/constants/branding";

/**
 * Plain-text llms.txt for AI discoverability (served at /llms.txt).
 */
export function getLlmsTxtBody(): string {
  const base = PRODUCTION_APP_URL.replace(/\/$/, "");

  return `# Presusimple

> Presusimple is a personal finance and budgeting SaaS: zero-based monthly budgets, daily expense tracking, and category limits. English and Spanish; installable PWA at ${base}.

Presusimple helps users assign every dollar (or peso) a job, track spending in real time, and visualize budgets with charts. Free tier includes core budgeting; Pro adds advanced features after a 30-day trial.

## Key public pages

- Home (English): ${base}/
- Home (Spanish): ${base}/es
- Blog (English): ${base}/blog
- Blog (Spanish): ${base}/es/blog
- Developers / API overview: ${base}/developers
- API docs (Swagger): ${base}/api-docs
- Privacy Policy: ${base}/privacy
- Terms of Service: ${base}/terms

## Languages

- English (default)
- Spanish (\`/es\` routes and \`/es/blog\`)

## Blog articles (English)

- Getting Started with Zero-Based Budgeting: ${base}/blog/getting-started-zero-based-budgeting
- How to Make a Monthly Budget: ${base}/blog/how-to-make-a-monthly-budget
- 50/30/20 vs Zero-Based Budgeting: ${base}/blog/50-30-20-vs-zero-based-budgeting
- How to Track Expenses Daily: ${base}/blog/how-to-track-expenses-daily
- Emergency Fund — How Much to Save: ${base}/blog/emergency-fund-how-much-to-save
- How to Stop Overspending: ${base}/blog/how-to-stop-overspending

## Blog articles (Español)

- Cómo Empezar con el Presupuesto Base Cero: ${base}/es/blog/comenzar-presupuesto-base-cero
- Cómo Hacer un Presupuesto Mensual: ${base}/es/blog/como-hacer-un-presupuesto-mensual
- Regla 50/30/20 vs Presupuesto Base Cero: ${base}/es/blog/regla-50-30-20-vs-presupuesto-base-cero
- Cómo Controlar Gastos Diarios: ${base}/es/blog/como-controlar-gastos-diarios
- Fondo de Emergencia — Cuánto Ahorrar: ${base}/es/blog/fondo-de-emergencia-cuanto-ahorrar
- Cómo Dejar de Gastar de Más: ${base}/es/blog/como-dejar-de-gastar-de-mas

## Features

- Zero-based monthly budgeting
- Real-time expense tracking by category
- Spending charts and budget summaries
- Multi-currency support
- Progressive Web App (installable, offline-capable)
- English and Spanish UI
- Google OAuth and email/password authentication
- Pro subscription via Lemon Squeezy

## Tech stack

- Next.js 15 (App Router), React 18, TypeScript
- MongoDB with Mongoose
- NextAuth.js
- Hosted at ${base}

## API

REST API under \`/api/\` for budgets, expenses, categories, features, and billing webhooks. Interactive OpenAPI reference at ${base}/api-docs.

## Sitemap

${base}/sitemap.xml

## Contact

Support: ${SUPPORT_EMAIL}
`;
}