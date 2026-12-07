export interface FaqItem {
  question: string;
  answer: string;
}

export const LANDING_FAQS: Record<"en" | "es", FaqItem[]> = {
  en: [
    {
      question: "How does SinFuga stop money leaks?",
      answer:
        "SinFuga uses zero-based monthly budgeting: you assign every dollar of income to a category before you spend it and log daily expenses against those limits. Small impulse buys and forgotten costs become visible immediately.",
    },
    {
      question: "Is SinFuga free?",
      answer:
        "You get a 30-day free trial with full Pro features—no credit card required. Afterward, you can upgrade to Pro or continue with the free tier for core budgeting and expense tracking.",
    },
    {
      question: "Can I use SinFuga in Spanish and English?",
      answer:
        "Yes. SinFuga is fully available in English and Spanish, including the app interface, blog guides, and support for multiple currencies.",
    },
    {
      question: "Can I install SinFuga on my phone?",
      answer:
        "Yes. SinFuga is a fast Progressive Web App (PWA) you can install on iOS, Android, or desktop to log expenses in seconds, even offline.",
    },
  ],
  es: [
    {
      question: "¿Cómo evita SinFuga que se me escape el dinero?",
      answer:
        "SinFuga aplica el presupuesto base cero: al empezar el mes asignas cada euro o dólar de tus ingresos a una categoría con límite claro y registras tus gastos diarios al instante. Así detectas gastos hormiga y fugas antes de que arruinen tu mes.",
    },
    {
      question: "¿SinFuga es gratis?",
      answer:
        "Tienes 30 días de prueba gratis con todas las funciones Pro, sin tarjeta. Después puedes pasarte a Pro o seguir usando el plan gratuito para tu presupuesto mensual y control de gastos.",
    },
    {
      question: "¿Funciona en español y con distintas monedas?",
      answer:
        "Sí. SinFuga está disponible en español e inglés, incluida la interfaz, las guías del blog y soporte para múltiples monedas.",
    },
    {
      question: "¿Puedo usar SinFuga en el móvil?",
      answer:
        "Sí. SinFuga es una PWA rápida que puedes instalar en iOS, Android o escritorio para anotar cualquier gasto en segundos, incluso sin conexión.",
    },
  ],
};

export function buildFaqPageJsonLd(faqs: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}
