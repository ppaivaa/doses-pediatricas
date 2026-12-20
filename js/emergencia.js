/*
 * Doses de emergência (calculadas pelo peso).
 *
 * Referências: ERC 2021 (Suporte Avançado de Vida Pediátrico), APLS e RCM.
 * Valores indicativos: confirmar sempre com os protocolos locais.
 *
 * Campos:
 *  dose: dose por kg, na unidade "un" (mg, J, mL, mmol)
 *  min / max: limites da dose (na mesma unidade)
 *  conc: concentração em mg/mL (ou mmol/mL) para calcular o volume a administrar
 *  concTxt: apresentação (texto)
 *  volKg: para soluções doseadas diretamente em mL/kg
 *  prep: preparação; nota: observações
 */
window.EMERGENCIA = [
  {
    grupo: "Paragem e arritmias", cor: "#DC2626",
    itens: [
      { id: "adrenalina_pcr", nome: "Adrenalina", sub: "PCR", via: "IV/IO",
        dose: 0.01, un: "mg", max: 1, conc: 0.1, concTxt: "diluída a 0,1 mg/mL",
        prep: "Diluir 1 mL de adrenalina 1 mg/mL em 9 mL de SF (10 mL a 0,1 mg/mL).",
        nota: "Repetir a cada 3–5 minutos." },
      { id: "amiodarona", nome: "Amiodarona", via: "IV/IO",
        dose: 5, un: "mg", max: 300, conc: 50, concTxt: "150 mg/3 mL",
        nota: "Ritmo desfibrilhável: após o 3.º e o 5.º choque." },
      { id: "desfibrilhacao", nome: "Desfibrilhação", via: "choque",
        dose: 4, un: "J", max: 200,
        nota: "4 J/kg. Não exceder a dose de adulto." },
      { id: "cardioversao", nome: "Cardioversão sincronizada", via: "choque",
        dose: 1, un: "J", max: 120, dose2: 2,
        nota: "1.º choque 1 J/kg; seguintes 2 J/kg." },
      { id: "adenosina", nome: "Adenosina", sub: "1.ª dose", via: "IV",
        dose: 0.1, un: "mg", max: 6, conc: 3, concTxt: "6 mg/2 mL",
        nota: "Bólus rápido seguido de flush de SF." },
      { id: "adenosina2", nome: "Adenosina", sub: "2.ª dose", via: "IV",
        dose: 0.2, un: "mg", max: 12, conc: 3, concTxt: "6 mg/2 mL",
        nota: "Bólus rápido seguido de flush de SF." },
      { id: "atropina", nome: "Atropina", via: "IV/IO",
        dose: 0.02, un: "mg", max: 0.5, conc: 0.5, concTxt: "0,5 mg/mL",
        nota: "Bradicardia por estimulação vagal." },
      { id: "bicarbonato", nome: "Bicarbonato de sódio 8,4%", via: "IV/IO",
        dose: 1, un: "mmol", max: 50, conc: 1, concTxt: "1 mmol/mL",
        nota: "Recém-nascidos: diluir para 4,2%." },
    ],
  },
  {
    grupo: "Anafilaxia", cor: "#F97316",
    itens: [
      { id: "adrenalina_im", nome: "Adrenalina", sub: "IM", via: "IM",
        dose: 0.01, un: "mg", max: 0.5, conc: 1, concTxt: "1 mg/mL (sem diluir)",
        nota: "Face anterolateral da coxa. Repetir após 5 minutos se necessário." },
      { id: "clemastina", nome: "Clemastina", via: "IV/IM",
        dose: 0.025, un: "mg", max: 2, conc: 1, concTxt: "2 mg/2 mL" },
      { id: "hidrocortisona_anaf", nome: "Hidrocortisona", via: "IV/IM",
        dose: 4, un: "mg", max: 200, conc: 50, concTxt: "100 mg/2 mL (reconstituída)" },
    ],
  },
  {
    grupo: "Convulsões", cor: "#8B5CF6",
    itens: [
      { id: "midazolam_bucal", nome: "Midazolam", sub: "bucal", via: "bucal",
        dose: 0.3, un: "mg", max: 10, conc: 5, concTxt: "5 mg/mL",
        nota: "Seringas pré-cheias: 2,5 mg (3–12 meses), 5 mg (1–4 anos), 7,5 mg (5–9 anos), 10 mg (≥ 10 anos)." },
      { id: "midazolam_im", nome: "Midazolam", sub: "IM", via: "IM",
        dose: 0.2, un: "mg", max: 10, conc: 5, concTxt: "5 mg/mL" },
      { id: "midazolam_iv", nome: "Midazolam", sub: "IV", via: "IV/IO",
        dose: 0.15, un: "mg", max: 10, conc: 5, concTxt: "5 mg/mL" },
      { id: "diazepam_retal", nome: "Diazepam", sub: "retal", via: "retal",
        dose: 0.5, un: "mg", max: 10,
        nota: "Microclisteres de 5 mg e 10 mg." },
      { id: "diazepam_iv", nome: "Diazepam", sub: "IV", via: "IV/IO",
        dose: 0.3, un: "mg", max: 10, conc: 5, concTxt: "10 mg/2 mL" },
      { id: "levetiracetam", nome: "Levetiracetam", via: "IV/IO",
        dose: 40, un: "mg", max: 3000, conc: 100, concTxt: "500 mg/5 mL",
        nota: "Perfundir em 5 minutos." },
      { id: "fenitoina", nome: "Fenitoína", via: "IV/IO",
        dose: 20, un: "mg", max: 2000, conc: 50, concTxt: "250 mg/5 mL",
        nota: "Perfundir em 20 minutos, com monitorização cardíaca." },
    ],
  },
  {
    grupo: "Asma e via aérea", cor: "#0EA5E9",
    itens: [
      { id: "salbutamol_neb", nome: "Salbutamol", sub: "nebulização", via: "inalatória",
        dose: 0.15, un: "mg", min: 2.5, max: 5, conc: 5, concTxt: "5 mg/mL",
        nota: "Completar com SF até 3–4 mL. Pode repetir-se a cada 20 minutos na 1.ª hora." },
      { id: "ipratropio", nome: "Brometo de ipratrópio", sub: "nebulização", via: "inalatória",
        fixo: [{ ate: 12, valor: 0.25, txt: "< 12 anos" }, { ate: 99, valor: 0.5, txt: "≥ 12 anos" }], un: "mg",
        concTxt: "unidoses de 250 µg/2 mL e 500 µg/2 mL",
        nota: "250 µg (< 12 anos) ou 500 µg (≥ 12 anos), com o salbutamol." },
      { id: "magnesio", nome: "Sulfato de magnésio", via: "IV",
        dose: 40, un: "mg", max: 2000, conc: 200, concTxt: "20% (2 g/10 mL)",
        nota: "Perfundir em 20 minutos." },
      { id: "hidrocortisona_asma", nome: "Hidrocortisona", sub: "asma", via: "IV",
        dose: 4, un: "mg", max: 100, conc: 50, concTxt: "100 mg/2 mL (reconstituída)" },
      { id: "metilpred", nome: "Metilprednisolona", via: "IV",
        dose: 1, un: "mg", max: 60, conc: 40, concTxt: "40 mg/mL (reconstituída)",
        nota: "1–2 mg/kg." },
    ],
  },
  {
    grupo: "Fluidos e metabólico", cor: "#10B981",
    itens: [
      { id: "bolus", nome: "Bólus de cristaloide", via: "IV/IO",
        dose: 10, un: "mL", max: 500,
        nota: "SF ou lactato de Ringer. Reavaliar após cada bólus." },
      { id: "bolus20", nome: "Bólus de cristaloide", sub: "20 mL/kg", via: "IV/IO",
        dose: 20, un: "mL", max: 1000,
        nota: "Choque hipovolémico / desidratação grave." },
      { id: "glicose10", nome: "Glicose 10%", sub: "hipoglicemia", via: "IV/IO",
        dose: 2, un: "mL", max: 250,
        nota: "2 mL/kg = 0,2 g/kg." },
      { id: "glucagon", nome: "Glucagon", via: "IM/SC",
        fixoPeso: [{ ate: 25, valor: 0.5, txt: "< 25 kg" }, { ate: 999, valor: 1, txt: "≥ 25 kg" }], un: "mg",
        conc: 1, concTxt: "1 mg/mL" },
    ],
  },
  {
    grupo: "Outros", cor: "#64748B",
    itens: [
      { id: "naloxona", nome: "Naloxona", via: "IV/IM/IO",
        dose: 0.1, un: "mg", max: 2, conc: 0.4, concTxt: "0,4 mg/mL",
        nota: "Intoxicação por opioides." },
      { id: "cetamina", nome: "Cetamina", sub: "sedação", via: "IV",
        dose: 1, un: "mg", max: 100, conc: 50, concTxt: "50 mg/mL",
        nota: "1–2 mg/kg IV." },
    ],
  },
];
