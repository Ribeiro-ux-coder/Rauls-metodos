export const DEMO_SETTINGS = {
  brand_name: "RAULS MÉTODOS",
  tagline: "Conhecimento. Estratégia. Resultado.",
  hero_title: "CONHECIMENTO É PODER.",
  hero_highlight: "ESTRATÉGIA É DIFERENCIAL.",
  hero_description: "Acesse conteúdos digitais organizados para ampliar sua visão sobre segurança financeira, prevenção a fraudes e negócios digitais.",
  hero_button: "EXPLORAR CONTEÚDOS",
  whatsapp: "5522974005878",
  support_text: "Atendimento pelo WhatsApp",
  announcement: "CONTEÚDO DIGITAL • ACESSO MEDIANTE CONFIRMAÇÃO DO PEDIDO",
  footer_description: "Conteúdo, estratégia e informação para decisões mais conscientes no ambiente digital.",
  hero_image: "/images/hero.jpg",
  logo_image: "/images/logo-rauls.jpg",
  instagram_url: "",
  pix_note: "O pagamento é combinado pelo WhatsApp. O pedido é liberado após conferência manual do Pix.",
};

export const DEMO_PRODUCTS = [
  {
    id: "demo-1", slug: "guia-seguranca-financeira", name: "Guia de Segurança Financeira", kind: "method",
    short_description: "Reconheça sinais de risco e proteja suas informações em operações digitais.",
    description: "Um material introdutório para entender práticas de segurança financeira, sinais de fraude e cuidados antes de realizar operações digitais.",
    price: 35, stock: null, support_days: 7, active: true, featured: true,
    image_url: "/images/strategy.jpg", contents: ["Guia digital organizado por tópicos", "Checklist de segurança", "Boas práticas para proteger dados", "Suporte inicial por 7 dias"],
  },
  {
    id: "demo-2", slug: "cartoes-e-identificacao-de-fraudes", name: "Cartões e Identificação de Fraudes", kind: "method",
    short_description: "Entenda sinais de comprometimento e medidas de proteção para cartões.",
    description: "Conteúdo educativo sobre riscos envolvendo cartões, sinais de atividade suspeita, cuidados com dados e procedimentos de resposta.",
    price: 35, stock: 12, support_days: 7, active: true, featured: true,
    image_url: "/images/trust.jpg", contents: ["Sinais de atividade suspeita", "Cuidados com dados e dispositivos", "Boas práticas de prevenção", "Suporte inicial por 7 dias"],
  },
  {
    id: "demo-3", slug: "negocios-digitais-na-pratica", name: "Negócios Digitais na Prática", kind: "method",
    short_description: "Fundamentos para estruturar uma presença digital e organizar uma oferta.",
    description: "Material educativo sobre proposta de valor, organização de produtos digitais, atendimento, processos e experiência do cliente.",
    price: 35, stock: null, support_days: 5, active: true, featured: true,
    image_url: "/images/growth.jpg", contents: ["Estrutura de uma oferta digital", "Organização de catálogo", "Atendimento e pós-venda", "Suporte inicial por 5 dias"],
  },
  {
    id: "demo-4", slug: "suporte-diario", name: "Suporte adicional — 1 dia", kind: "support",
    short_description: "Atendimento adicional para dúvidas sobre conteúdos adquiridos.",
    description: "Extensão de atendimento para clientes que já adquiriram um conteúdo. A ativação é realizada após confirmação do pedido.",
    price: 10, stock: null, support_days: 1, active: true, featured: false,
    image_url: "/images/hero.jpg", contents: ["1 dia de atendimento adicional", "Atendimento em horário combinado"],
  },
  {
    id: "demo-5", slug: "suporte-semanal", name: "Suporte adicional — 7 dias", kind: "support",
    short_description: "Uma semana adicional de atendimento sobre o material adquirido.",
    description: "Extensão de atendimento para clientes que já adquiriram um conteúdo. A ativação é realizada após confirmação do pedido.",
    price: 35, stock: null, support_days: 7, active: true, featured: false,
    image_url: "/images/strategy.jpg", contents: ["7 dias de atendimento adicional", "Atendimento em horário combinado"],
  },
];

const KEY = "rauls-metodos-demo-v1";
export function readDemo() {
  if (typeof window === "undefined") return { settings: DEMO_SETTINGS, products: DEMO_PRODUCTS, orders: [] };
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "null");
    if (value) return value;
  } catch {}
  const initial = { settings: DEMO_SETTINGS, products: DEMO_PRODUCTS, orders: [] };
  localStorage.setItem(KEY, JSON.stringify(initial));
  return initial;
}
export function writeDemo(value) {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(value));
}
export const formatMoney = (value) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value || 0));
