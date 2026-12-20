/*
 * Base de dados de fármacos.
 *
 * Modelo de cálculo:
 *
 *  dose: [mín, máx] em mg/kg
 *  divisao: 1 = dose por toma (ou dose diária em toma única)
 *           2, 3, 4 = dose diária dividida em 2 (12/12h), 3 (8/8h) ou 4 (6/6h) tomas
 *  conc: [mg, mL] da solução (ex.: [250, 5] = 250 mg/5 mL)
 *  frasco: volume da embalagem (mL)
 *  maximo: dose máxima (mg), aplicada a cada toma
 *  unidade: "mL" ou "mg" (resultado apresentado)
 *  freq: texto de frequência para doses "por toma" (apenas informativo)
 *  gotasMl: gotas por mL (para mostrar também em gotas)
 *  alt: apresentações alternativas (opcional)
 *  idadeMin: idade mínima em meses (segundo o RCM) para mostrar um aviso
 *
 * Fármacos que não dependem do peso (cetirizina, desloratadina) usam uma tabela
 * por idade, com base no RCM.
 *
 * As doses são indicativas e não substituem o julgamento clínico.
 */
window.CATEGORIAS = [
  { id: "antipireticos", nome: "Antipiréticos", cor: "#F59E0B" },
  { id: "antibioticos", nome: "Antibióticos", cor: "#3B82F6" },
  { id: "corticoides", nome: "Corticoides", cor: "#8B5CF6" },
  { id: "antihistaminicos", nome: "Anti-histamínicos", cor: "#10B981" },
  { id: "outros", nome: "Outros", cor: "#EC4899" },
];

window.FARMACOS = [
  // ───────── Antipiréticos ─────────
  { id: "paracetamol", nome: "Paracetamol", cat: "antipireticos",
    dose: [10, 15], divisao: 1, conc: [40, 1], frasco: 85, maximo: 1000, unidade: "mL", freq: "até 6/6h" },
  { id: "ibuprofeno", idadeMin: 3,  nome: "Ibuprofeno", cat: "antipireticos",
    dose: [5, 10], divisao: 1, conc: [20, 1], frasco: 200, maximo: 600, unidade: "mL", freq: "8/8h",
    alt: [{ conc: [40, 1], frasco: 150 }] },

  // ───────── Antibióticos ─────────
  { id: "amoxi", nome: "Amoxicilina", cat: "antibioticos",
    dose: [25, 45], divisao: 2, conc: [250, 5], frasco: 100, maximo: 875, unidade: "mL",
    alt: [{ conc: [500, 5], frasco: 100 }] },
  { id: "amoxi_otite", nome: "Amoxicilina", sub: "otite", cat: "antibioticos",
    dose: [80, 90], divisao: 2, conc: [500, 5], frasco: 100, maximo: 875, unidade: "mL",
    alt: [{ conc: [250, 5], frasco: 100 }] },
  { id: "azitromicina", idadeMin: 6,  nome: "Azitromicina", cat: "antibioticos",
    dose: [5, 10], divisao: 1, conc: [40, 1], frasco: 30, maximo: 500, unidade: "mL", freq: "1×/dia" },
  { id: "cefatrizina", nome: "Cefatrizina", sub: "1.ª G", cat: "antibioticos",
    dose: [20, 40], divisao: 3, conc: [50, 1], frasco: 100, maximo: 1500, unidade: "mL" },
  { id: "cefixima", idadeMin: 6,  nome: "Cefixima", sub: "3.ª G", cat: "antibioticos",
    dose: [8, 8], divisao: 1, conc: [20, 1], frasco: 60, maximo: 400, unidade: "mL", freq: "1×/dia" },
  { id: "cefradina", nome: "Cefradina", sub: "1.ª G", cat: "antibioticos",
    dose: [25, 50], divisao: 3, conc: [250, 5], frasco: 120, maximo: 4000, unidade: "mL" },
  { id: "cefuroxima", idadeMin: 3,  nome: "Cefuroxima", sub: "3.ª G", cat: "antibioticos",
    dose: [20, 40], divisao: 2, conc: [250, 5], frasco: 100, maximo: 500, unidade: "mL" },
  { id: "claritromicina", idadeMin: 6,  nome: "Claritromicina", cat: "antibioticos",
    dose: [15, 15], divisao: 2, conc: [50, 1], frasco: 100, maximo: 1000, unidade: "mL" },
  { id: "eritromicina", nome: "Eritromicina", cat: "antibioticos",
    dose: [30, 50], divisao: 3, conc: [500, 5], frasco: 100, maximo: 2000, unidade: "mL" },
  { id: "flucloxacilina", nome: "Flucloxacilina", cat: "antibioticos",
    dose: [50, 200], divisao: 4, conc: [250, 5], frasco: 100, maximo: 1500, unidade: "mL" },
  { id: "cotrimoxazol", idadeMin: 1.5,  nome: "Trimetoprim + sulfametoxazol", cat: "antibioticos",
    dose: [8, 20], divisao: 2, conc: [40, 5], frasco: 100, maximo: 160, unidade: "mL",
    nota: "Dose calculada em trimetoprim (40 mg TMP / 5 mL)." },

  // ───────── Corticoides ─────────
  { id: "betametasona", nome: "Betametasona", cat: "corticoides",
    dose: [0.1, 0.25], divisao: 3, conc: [0.5, 1], frasco: 30, maximo: 5, unidade: "mL", gotasMl: 30,
    nota: "1 mL = 30 gotas." },
  { id: "deflazacorte", nome: "Deflazacorte", cat: "corticoides",
    dose: [0.25, 1.5], divisao: 1, conc: [22.75, 1], frasco: 13, maximo: 90, unidade: "mg", freq: "1×/dia",
    gotasMg: 1, nota: "1 mg = 1 gota." },
  { id: "prednisolona", nome: "Prednisolona", cat: "corticoides",
    dose: [0.1, 3], divisao: 1, conc: null, frasco: null, maximo: 60, unidade: "mg", freq: "1×/dia" },

  // ───────── Anti-histamínicos ─────────
  { id: "cetirizina", idadeMin: 24,  nome: "Cetirizina", cat: "antihistaminicos", porIdade: true,
    conc: [1, 1], unidade: "mL",
    idade: [
      { de: 2, ate: 6, rotulo: "2–5 anos", mg: 2.5, freq: "12/12h" },
      { de: 6, ate: 12, rotulo: "6–11 anos", mg: 5, freq: "12/12h" },
      { de: 12, ate: 99, rotulo: "≥ 12 anos", mg: 10, freq: "1×/dia" },
    ],
    nota: "Não depende do peso. Doses por idade segundo o RCM (solução oral 1 mg/mL)." },
  { id: "desloratadina", idadeMin: 12,  nome: "Desloratadina", cat: "antihistaminicos", porIdade: true,
    conc: [0.5, 1], unidade: "mL",
    idade: [
      { de: 1, ate: 6, rotulo: "1–5 anos", mg: 1.25, freq: "1×/dia" },
      { de: 6, ate: 12, rotulo: "6–11 anos", mg: 2.5, freq: "1×/dia" },
      { de: 12, ate: 99, rotulo: "≥ 12 anos", mg: 5, freq: "1×/dia" },
    ],
    nota: "Não depende do peso. Doses por idade segundo o RCM (solução oral 0,5 mg/mL)." },
  { id: "hidroxizina", idadeMin: 12,  nome: "Hidroxizina", cat: "antihistaminicos",
    dose: [2, 2], divisao: 3, conc: [2, 1], frasco: 200, maximo: 100, unidade: "mL" },

  // ───────── Outros ─────────
  { id: "aciclovir", nome: "Aciclovir", cat: "outros",
    dose: [30, 80], divisao: 4, conc: [80, 1], frasco: 100, maximo: 3200, unidade: "mL" },
  { id: "fluconazol", nome: "Fluconazol", cat: "outros",
    dose: [3, 12], divisao: 1, conc: [40, 1], frasco: 35, maximo: 400, unidade: "mL", freq: "1×/dia" },
];
