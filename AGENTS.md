# AGENTS.md — Presusimple

SaaS de gestión de finanzas personales y presupuestos (Next.js, TypeScript, MongoDB, LemonSqueezy, Gemini AI).

## Verificación obligatoria
- **Typecheck:** `npm run type-check`
- **Lint:** `npm run lint`
- **Tests (Jest):** `npm test`
- **Build:** `npm run build`
- **Auditoría SEO blog (si se tocan artículos):** `npm run blog:seo-audit`

## Guardrails críticos
1. **MongoDB y facturación (LemonSqueezy):** no modificar esquemas de suscripción/webhooks sin pruebas unitarias o revisión explícita.
2. **Dominio oficial:** usar `presusimple.online` (no reintroducir enlaces antiguos a `presusimple.com`).
3. **Locate-Before-Read:** busca con `rg -n` antes de abrir archivos largos; no modifiques configuración de GSC/LemonSqueezy (`scripts/setup-*.sh`) salvo petición expresa.
