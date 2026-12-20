(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem("dp:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("dp:" + k, JSON.stringify(v)); } catch {} },
  };

  const CATS = window.CATEGORIAS;
  const BASE = window.FARMACOS;
  const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
  const PESO_MIN = 3, PESO_MAX = 75;

  // ───────── Formatação ─────────
  const nfCache = {};
  const nf = (casas) => nfCache[casas] || (nfCache[casas] = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: casas }));
  function fmt(n, casas) {
    if (n == null || !isFinite(n)) return "—";
    if (casas != null) return nf(casas).format(n);
    const a = Math.abs(n);
    return nf(a >= 100 ? 0 : a >= 10 ? 1 : a >= 0.1 ? 2 : 3).format(n);
  }
  const parseNum = (s) => {
    if (s == null || s === "") return NaN;
    const v = parseFloat(String(s).replace(",", ".").replace(/[^\d.]/g, ""));
    return isFinite(v) ? v : NaN;
  };
  const vIn = (x) => x == null || x === "" ? "" : String(x).replace(".", ",");
  const DIV = { 1: "por toma", 2: "12/12h", 3: "8/8h", 4: "6/6h" };
  const freqLonga = (div, freq) => div === 1 ? (freq ? freqTxtLonga(freq) : "por toma") : `de ${24 / div}/${24 / div} horas`;
  const freqTxtLonga = (f) => f === "1×/dia" ? "1 vez por dia" : f === "toma única" ? "em toma única" : f.replace(/(\d+)\/(\d+)h/, "de $1/$2 horas");
  const concTxt = (c) => c ? (c[1] === 1 ? `${fmt(c[0])} mg/mL` : `${fmt(c[0])} mg/${fmt(c[1])} mL`) : "";
  const intervalo = (a, b, u, casas) => a === b ? `${fmt(a, casas)} ${u}` : `${fmt(a, casas)} – ${fmt(b, casas)} ${u}`;

  // ───────── Estado ─────────
  const state = {
    peso: LS.get("peso", null),
    anos: LS.get("anos", null),
    meses: LS.get("meses", null),
    get idade() { return this.anos == null && this.meses == null ? null : (this.anos || 0) + (this.meses || 0) / 12; },
    cat: "todos",
    modo: "farmacos",
    q: "",
    aberto: null,   // id do fármaco aberto, "__livre" ou "__info"
    edit: null,     // parâmetros em edição
  };

  const overrides = () => LS.get("overrides", {});
  const favs = () => LS.get("favoritos", []);
  const isFav = (id) => favs().includes(id);
  function toggleFav(id) {
    const fv = favs(); const i = fv.indexOf(id);
    if (i >= 0) fv.splice(i, 1); else fv.push(id);
    LS.set("favoritos", fv);
    return i < 0;
  }
  const idadeMinTxt = (m) => m < 12 ? (m === 1.5 ? "6 semanas" : `${m} meses`) : (m / 12 === 1 ? "1 ano" : `${m / 12} anos`);
  const abaixoIdade = (f) => f.idadeMin != null && state.idade != null && state.idade * 12 < f.idadeMin;
  function farmaco(id) {
    const base = BASE.find(f => f.id === id);
    if (!base) return null;
    const ov = overrides()[id];
    return ov ? { ...base, ...ov, _custom: true } : base;
  }
  const paramsDe = (f) => ({
    dose: [...(f.dose || [null, null])], divisao: f.divisao || 1, conc: f.conc ? [...f.conc] : null,
    frasco: f.frasco ?? null, maximo: f.maximo ?? null, unidade: f.unidade || "mL", freq: f.freq,
    gotasMl: f.gotasMl, gotasMg: f.gotasMg,
  });

  // ───────── Cálculo ─────────
  function calcular(p, peso) {
    if (!peso) return null;
    if (peso < PESO_MIN || peso > PESO_MAX) return { foraPeso: true };
    const [dmin, dmax] = p.dose;
    if (!(dmin > 0)) return null;
    const dM = dmax > 0 ? dmax : dmin;
    const div = p.divisao;
    const semMin = peso * dmin / div, semMax = peso * dM / div;
    const cap = (x) => (p.maximo > 0 && x > p.maximo ? p.maximo : x);
    const r = { mgMin: cap(semMin), mgMax: cap(semMax), div };
    r.limitado = p.maximo > 0 && semMax > p.maximo;
    r.semMax = semMax;
    const temConc = p.conc && p.conc[0] > 0 && p.conc[1] > 0;
    if (p.unidade === "mL" && temConc) {
      const k = p.conc[1] / p.conc[0];
      r.volMin = +(r.mgMin * k).toFixed(1);
      r.volMax = +(r.mgMax * k).toFixed(1);
      if (p.gotasMl) { r.gotasMin = Math.round(r.mgMin * k * p.gotasMl); r.gotasMax = Math.round(r.mgMax * k * p.gotasMl); }
      if (p.frasco > 0 && r.volMin > 0) {
        r.durMax = Math.floor(p.frasco / (r.volMin * div)); // dura mais com a dose mínima
        r.durMin = Math.floor(p.frasco / (r.volMax * div));
        r.durUn = div === 1 ? "tomas" : "dias";
      }
    }
    if (p.unidade === "mg" && p.gotasMg) { r.gotasMin = Math.round(r.mgMin * p.gotasMg); r.gotasMax = Math.round(r.mgMax * p.gotasMg); }
    return r;
  }

  // Fármacos com dose por tabela (idade em anos ou peso em kg)
  const isTabela = (f) => !!(f.porIdade || f.porPeso);
  const bandas = (f) => f.porPeso ? f.peso : f.idade;
  function calcularTabela(f) {
    const x = f.porPeso ? state.peso : state.idade;
    if (x == null || isNaN(x)) return null;
    const banda = bandas(f).find(b => x >= b.de && x < b.ate);
    if (!banda) return { foraIdade: true };
    let mg = banda.mg;
    if (banda.mgKg != null && state.peso) { mg = banda.mgKg * state.peso; if (banda.max && mg > banda.max) mg = banda.max; }
    if (mg == null) return { foraIdade: true, semPeso: true };
    return { banda, mg, vol: f.conc ? mg * f.conc[1] / f.conc[0] : null };
  }
  const bandaDose = (b) => b.mgKg != null ? `${fmt(b.mgKg)} mg/kg${b.max ? ` (máx. ${fmt(b.max)} mg)` : ""}` : `${fmt(b.mg)} mg`;
  const qtdTabela = (r) => r.vol != null ? `${fmt(r.vol, r.vol < 10 ? 2 : 1)} mL` : `${fmt(r.mg)} mg`;

  // Texto principal do resultado
  function principal(r, p) {
    if (r.volMin != null) {
      if (p.gotasMl && r.gotasMin != null) return { v: intervalo(r.gotasMin, r.gotasMax, "gotas", 0), u: "gotas", n: [r.gotasMin, r.gotasMax], s: intervalo(r.volMin, r.volMax, "mL", 1) };
      return { v: intervalo(r.volMin, r.volMax, "mL", 1), u: "mL", n: [r.volMin, r.volMax], casas: 1 };
    }
    if (r.gotasMin != null) return { v: intervalo(r.gotasMin, r.gotasMax, "gotas", 0), u: "gotas", n: [r.gotasMin, r.gotasMax], s: intervalo(r.mgMin, r.mgMax, "mg") };
    return { v: intervalo(r.mgMin, r.mgMax, "mg"), u: "mg", n: [r.mgMin, r.mgMax] };
  }

  function doseResumo(f) {
    if (f.porIdade) return "Não depende do peso · dose por idade";
    if (f.porPeso) return "Dose por escalão de peso";
    const d = f.dose[0] === f.dose[1] ? fmt(f.dose[0]) : `${fmt(f.dose[0])}–${fmt(f.dose[1])}`;
    return f.divisao === 1 ? `${d} mg/kg/toma${f.freq ? " · " + f.freq : ""}` : `${d} mg/kg/dia · ${DIV[f.divisao]}`;
  }

  // ───────── Lista ─────────
  const el = {
    peso: $("#peso"), anos: $("#anos"), meses: $("#meses"), pesquisa: $("#pesquisa"), chips: $("#chips"), lista: $("#lista"),
    sheet: $("#sheet"), body: $("#sheetBody"), backdrop: $("#backdrop"), toast: $("#toast"), pesoHint: $("#pesoHint"),
  };

  function renderChips() {
    const opts = [{ id: "todos", nome: "Todos" }, ...CATS];
    el.chips.innerHTML = opts.map(c => `<button class="chip" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${c.nome}</button>`).join("");
  }

  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function resLista(f) {
    if (isTabela(f)) {
      const r = calcularTabela(f);
      if (!r) return `<div class="res vazio"><b>${f.porPeso ? "" : "indicar idade"}</b></div>`;
      if (r.foraIdade) return `<div class="res vazio"><b>—</b></div>`;
      return `<div class="res"><b>${qtdTabela(r)}</b><span>${r.vol != null ? fmt(r.mg) + " mg · " : ""}${r.banda.freq}</span></div>`;
    }
    const p = paramsDe(f);
    const r = calcular(p, state.peso);
    if (!r || r.foraPeso) return `<div class="res vazio"><b></b></div>`;
    const m = principal(r, p);
    const cap = r.limitado ? `<span class="cap-dot" title="Dose máxima atingida"></span>` : "";
    const freq = f.divisao === 1 ? (f.freq || "por toma") : DIV[f.divisao];
    const v = m.n[0] === m.n[1] ? fmt(m.n[0], m.casas ?? (m.u === "gotas" ? 0 : undefined)) : `${fmt(m.n[0], m.casas ?? (m.u === "gotas" ? 0 : undefined))}–${fmt(m.n[1], m.casas ?? (m.u === "gotas" ? 0 : undefined))}`;
    return `<div class="res"><b>${cap}${v} <small>${m.u}</small></b><span>${freq}</span></div>`;
  }

  function renderLista() {
    const q = norm(state.q.trim());
    const fs = BASE.map(b => farmaco(b.id)).filter(f =>
      (state.cat === "todos" || f.cat === state.cat) &&
      (!q || norm(f.nome + " " + (f.sub || "")).includes(q))
    );
    if (state.peso && (state.peso < PESO_MIN || state.peso > PESO_MAX)) {
      el.pesoHint.textContent = `O peso deve estar entre ${PESO_MIN} e ${PESO_MAX} kg`;
      el.pesoHint.classList.add("erro");
    } else { el.pesoHint.textContent = ""; el.pesoHint.classList.remove("erro"); }

    if (state.modo === "emergencia") return renderEmergencia(q);
    if (!fs.length) { el.lista.innerHTML = `<div class="vazio-lista">Nenhum fármaco encontrado.</div>`; return; }
    const fv = favs();
    const favList = state.cat === "todos" ? fv.map(id => fs.find(f => f.id === id)).filter(Boolean) : [];
    const grupos = [
      ...(favList.length ? [{ c: { nome: "Favoritos", cor: "#F5B301", star: true }, fs: favList }] : []),
      ...CATS.map(c => ({ c, fs: fs.filter(f => f.cat === c.id && !(favList.length && fv.includes(f.id))) })),
    ].filter(g => g.fs.length);
    el.lista.innerHTML = grupos.map(({ c, fs }) => `
      <div class="grupo-titulo">${c.star ? `<span class="star-i">★</span>` : `<i style="background:${c.cor}"></i>`}${c.nome}</div>
      <div class="grupo">
        ${fs.map(f => `<button class="item" data-id="${f.id}">
            <div class="nm"><strong>${f.nome}${f.sub ? ` <em>${f.sub}</em>` : ""}</strong><small>${doseResumo(f)}</small>${abaixoIdade(f) ? `<span class="idade-warn">${icoWarn}A partir dos ${idadeMinTxt(f.idadeMin)}</span>` : ""}</div>
            ${resLista(f)}
            <svg class="chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>`).join("")}
      </div>`).join("");
  }

  // ───────── Emergência ─────────
  const EMG = window.EMERGENCIA || [];
  const emgItem = (id) => { for (const g of EMG) for (const it of g.itens) if (it.id === id) return { it, g }; return null; };
  const unTxt = (u) => u === "mmol" ? "mmol" : u;
  const volFmt = (v) => fmt(v, v < 1 ? 2 : 1);

  function calcEmg(it) {
    const peso = state.peso;
    if (it.fixo) {
      if (state.idade == null) return { falta: "idade" };
      const b = it.fixo.find(x => state.idade < x.ate);
      return emgRes(it, b.valor, { banda: b.txt });
    }
    if (!peso) return { falta: "peso" };
    if (peso < PESO_MIN || peso > PESO_MAX) return { foraPeso: true };
    if (it.fixoPeso) {
      const b = it.fixoPeso.find(x => peso < x.ate);
      return emgRes(it, b.valor, { banda: b.txt });
    }
    let v = it.dose * peso, limitado = false, minimo = false;
    if (it.max != null && v > it.max) { v = it.max; limitado = true; }
    if (it.min != null && v < it.min) { v = it.min; minimo = true; }
    const r = emgRes(it, v, { limitado, minimo });
    if (it.dose2) { let v2 = it.dose2 * peso; if (it.max != null && v2 > it.max) v2 = it.max; r.valor2 = v2; }
    return r;
  }
  function emgRes(it, valor, extra) {
    const r = { valor, ...extra };
    if (it.conc) r.vol = valor / it.conc;
    else if (it.un === "mL") r.vol = valor;
    return r;
  }
  function emgPrincipal(it, r) {
    if (it.un === "J") return { big: `${fmt(Math.round(r.valor))}`, u: "J", sub: r.valor2 != null ? `depois ${fmt(Math.round(r.valor2))} J` : "" };
    if (it.un === "mL") return { big: fmt(Math.round(r.vol)), u: "mL", sub: "" };
    if (r.vol != null) return { big: volFmt(r.vol), u: "mL", sub: `${fmt(r.valor)} ${unTxt(it.un)}` };
    return { big: fmt(r.valor), u: unTxt(it.un), sub: "" };
  }
  function emgRegra(it) {
    if (it.fixo) return it.fixo.map(b => `${fmt(b.valor)} ${unTxt(it.un)} (${b.txt})`).join(" · ");
    if (it.fixoPeso) return it.fixoPeso.map(b => `${fmt(b.valor)} ${unTxt(it.un)} (${b.txt})`).join(" · ");
    let t = `${fmt(it.dose)} ${unTxt(it.un)}/kg`;
    if (it.dose2) t += ` → ${fmt(it.dose2)} ${unTxt(it.un)}/kg`;
    const lim = [];
    if (it.min != null) lim.push(`mín. ${fmt(it.min)}`);
    if (it.max != null) lim.push(`máx. ${fmt(it.max)} ${unTxt(it.un)}`);
    return lim.length ? `${t} (${lim.join(", ")})` : t;
  }

  function renderEmergencia(q) {
    const grupos = EMG.map(g => ({ g, itens: g.itens.filter(it => !q || norm(`${it.nome} ${it.sub || ""} ${g.grupo}`).includes(q)) })).filter(x => x.itens.length);
    if (!grupos.length) { el.lista.innerHTML = `<div class="vazio-lista">Nada encontrado.</div>`; return; }
    const aviso = !state.peso ? `<div class="emg-aviso">Indica o peso para calcular as doses.</div>` : "";
    el.lista.innerHTML = aviso + grupos.map(({ g, itens }) => `
      <div class="grupo-titulo"><i style="background:${g.cor}"></i>${g.grupo}</div>
      <div class="grupo">
        ${itens.map(it => {
          const r = calcEmg(it);
          let res;
          if (r.falta === "idade") res = `<div class="res vazio"><b>indicar idade</b></div>`;
          else if (r.falta || r.foraPeso) res = `<div class="res vazio"><b></b></div>`;
          else {
            const m = emgPrincipal(it, r);
            const cap = r.limitado ? `<span class="cap-dot" title="Dose máxima atingida"></span>` : "";
            res = `<div class="res"><b>${cap}${m.big} <small>${m.u}</small></b><span>${m.sub || "&nbsp;"}</span></div>`;
          }
          return `<button class="item" data-emg="${it.id}">
            <div class="nm"><strong>${it.nome}${it.sub ? ` <em>${it.sub}</em>` : ""}</strong><small>${it.via} · ${emgRegra(it)}</small></div>
            ${res}
            <svg class="chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>`;
        }).join("")}
      </div>`).join("") + `<p class="disclaimer">Referências: ERC 2021, APLS e RCM. Confirmar sempre com os protocolos locais.</p>`;
  }

  function abrirEmergencia(id) {
    state.aberto = "emg:" + id;
    abrirSheet(`<div id="fx"></div>`);
    renderEmgSheet();
  }
  function renderEmgSheet() {
    const { it, g } = emgItem(state.aberto.slice(4));
    const r = calcEmg(it);
    let hero;
    if (r.falta) hero = `<div class="hero vazio">Indica ${r.falta === "idade" ? "a idade" : "o peso"} para calcular a dose.</div>`;
    else if (r.foraPeso) hero = `<div class="hero vazio">O peso deve estar entre ${PESO_MIN} e ${PESO_MAX} kg.</div>`;
    else {
      const m = emgPrincipal(it, r);
      const meta = [];
      if (m.sub) meta.push(`<span><b>${m.sub}</b></span>`);
      if (it.concTxt) meta.push(`<span>${it.concTxt}</span>`);
      if (r.banda) meta.push(`<span>${r.banda}</span>`);
      hero = `<div class="hero emg-hero"><div class="lbl">${it.un === "J" ? "Energia" : "Dose"} · ${it.via}</div>
        <div class="big">${m.big}<small>${m.u}</small></div>
        <div class="meta">${meta.join("")}</div></div>`;
    }
    const alerta = r.limitado ? `<div class="alerta">${icoWarn}<span>Limitado pela dose máxima de ${fmt(it.max)} ${unTxt(it.un)}.</span></div>`
      : r.minimo ? `<div class="alerta">${icoWarn}<span>Usada a dose mínima de ${fmt(it.min)} ${unTxt(it.un)}.</span></div>` : "";
    const linhas = [`<div class="row"><span class="k">Dose</span><b class="v">${emgRegra(it)}</b></div>`,
      `<div class="row"><span class="k">Via</span><b class="v">${it.via}</b></div>`];
    if (it.concTxt) linhas.push(`<div class="row"><span class="k">Apresentação</span><b class="v">${it.concTxt}</b></div>`);
    $("#fx").innerHTML = `${cabecalho(`${it.nome}${it.sub ? ` <em>${it.sub}</em>` : ""}`, g.grupo, g.cor)}
      ${hero}${alerta}
      <div class="box">${linhas.join("")}</div>
      ${it.prep ? `<div class="box"><div class="box-h">Preparação</div><div class="nota">${it.prep}</div></div>` : ""}
      ${it.nota ? `<div class="box"><div class="box-h">Notas</div><div class="nota">${it.nota}</div></div>` : ""}`;
  }

  // ───────── Sheet ─────────
  let lastFocus = null, closeTimer = null;
  function abrirSheet(html) {
    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    el.body.innerHTML = html;
    el.sheet.hidden = false; el.backdrop.hidden = false;
    el.body.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => { el.sheet.classList.add("on"); el.backdrop.classList.add("on"); }));
    document.body.style.overflow = "hidden";
  }
  function fecharSheet() {
    el.sheet.classList.remove("on"); el.backdrop.classList.remove("on");
    document.body.style.overflow = "";
    closeTimer = setTimeout(() => { el.sheet.hidden = true; el.backdrop.hidden = true; el.body.innerHTML = ""; }, 320);
    state.aberto = null; state.edit = null;
    renderLista();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  const icoClose = `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const icoWarn = `<svg viewBox="0 0 24 24"><path d="M12 3 2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v4M12 17v.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  const icoCopy = `<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  const icoShare = `<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;

  function heroHTML(r, p) {
    if (!state.peso) return `<div class="hero vazio">Indica o peso da criança para calcular a dose.</div>`;
    if (r && r.foraPeso) return `<div class="hero vazio">O peso deve estar entre ${PESO_MIN} e ${PESO_MAX} kg.</div>`;
    if (!r) return `<div class="hero vazio">Preenche a dose (mg/kg) para calcular.</div>`;
    const m = principal(r, p);
    const casas = m.casas ?? (m.u === "gotas" ? 0 : undefined);
    const big = m.n[0] === m.n[1]
      ? `${fmt(m.n[0], casas)}<small>${m.u}</small>`
      : `${fmt(m.n[0], casas)}<span class="a">a</span>${fmt(m.n[1], casas)}<small>${m.u}</small>`;
    const meta = [];
    if (m.s) meta.push(`<span><b>${m.s}</b></span>`);
    if (m.u !== "mg") meta.push(`<span><b>${intervalo(r.mgMin, r.mgMax, "mg")}</b> por toma</span>`);
    if (p.divisao > 1) meta.push(`<span><b>${intervalo(r.mgMin * p.divisao, r.mgMax * p.divisao, "mg")}</b> por dia</span>`);
    if (r.volMin != null && p.conc) meta.push(`<span>solução a ${concTxt(p.conc)}</span>`);
    return `<div class="hero">
      <div class="lbl">Por toma</div>
      <div class="big">${big}</div>
      <div class="freq">${freqLonga(p.divisao, p.freq)}</div>
      <div class="meta">${meta.join("")}</div>
      ${r.durMin != null ? `<div class="dur">Uma embalagem de ${fmt(p.frasco)} mL dura ${r.durMin === r.durMax ? `${r.durMin} ${r.durUn}` : `entre ${r.durMin} e ${r.durMax} ${r.durUn}`}</div>` : ""}
    </div>`;
  }

  function prescricao(f, r, p) {
    if (!r || r.foraPeso) return "";
    const m = principal(r, p);
    const casas = m.casas ?? (m.u === "gotas" ? 0 : undefined);
    const q = m.n[0] === m.n[1] ? `${fmt(m.n[0], casas)} ${m.u}` : `${fmt(m.n[0], casas)} a ${fmt(m.n[1], casas)} ${m.u}`;
    const nome = f ? f.nome : "";
    const sol = r.volMin != null && p.conc ? ` ${concTxt(p.conc)}` : "";
    return `${nome}${sol}: ${q} ${freqLonga(p.divisao, p.freq)}.`.replace(/^: /, "");
  }

  function paramsHTML(p, f) {
    const sel = (v) => `aria-pressed="${p.divisao === v}"`;
    const alts = f && f.alt ? [{ conc: f.conc, frasco: f.frasco }, ...f.alt] : null;
    return `<div class="box"><div class="box-h">Parâmetros</div>
      <div class="row"><span class="k">Dose</span>
        <div class="num dose"><input data-k="dmin" inputmode="decimal" value="${vIn(p.dose[0])}" placeholder="—" aria-label="Dose mínima"><i>a</i><input data-k="dmax" inputmode="decimal" value="${vIn(p.dose[1])}" placeholder="—" aria-label="Dose máxima"><span>mg/kg</span></div></div>
      <div class="row col"><span class="k">Divida por<small class="k2">${p.divisao === 1 ? "Dose em mg/kg por toma" : "Dose em mg/kg/dia, dividida pelas tomas"}</small></span>
        <div class="seg full"><button data-div="1" ${sel(1)}>por toma</button><button data-div="2" ${sel(2)}>12h</button><button data-div="3" ${sel(3)}>8h</button><button data-div="4" ${sel(4)}>6h</button></div></div>
      ${alts ? `<div class="row col"><span class="k">Apresentação</span><div class="seg full">${alts.map((a, i) => `<button data-alt="${i}" aria-pressed="${p.conc && a.conc[0] === p.conc[0] && a.conc[1] === p.conc[1]}">${concTxt(a.conc)}</button>`).join("")}</div></div>` : ""}
      <div class="row"><span class="k">Concentração</span>
        <div class="num dose"><input data-k="cmg" inputmode="decimal" value="${vIn(p.conc && p.conc[0])}" placeholder="—" aria-label="mg"><i>mg /</i><input data-k="cml" inputmode="decimal" value="${vIn(p.conc && p.conc[1])}" placeholder="—" aria-label="mL"><span>mL</span></div></div>
      <div class="row"><span class="k">Embalagem</span><div class="num"><input data-k="frasco" inputmode="decimal" value="${vIn(p.frasco)}" placeholder="—"><span>mL</span></div></div>
      <div class="row"><span class="k">Dose máxima<small class="k2">por toma</small></span><div class="num"><input data-k="maximo" inputmode="decimal" value="${vIn(p.maximo)}" placeholder="—"><span>mg</span></div></div>
      <div class="row"><span class="k">Calcular em</span><div class="seg"><button data-un="mL" aria-pressed="${p.unidade === "mL"}">mL</button><button data-un="mg" aria-pressed="${p.unidade === "mg"}">mg</button></div></div>
      ${f ? `<div class="acts"><button class="link-btn" data-acao="guardar">Guardar como padrão</button>${f._custom ? `<button class="link-btn muted" data-acao="repor">Repor valores originais</button>` : ""}</div>` : ""}
    </div>`;
  }

  function abrirFarmaco(id) {
    const f = farmaco(id);
    state.aberto = id;
    state.edit = isTabela(f) ? {} : paramsDe(f);
    abrirSheet(`<div id="fx"></div>`);
    renderFarmaco();
  }

  function cabecalho(titulo, pill, cor, favId) {
    const fav = favId ? `<button class="close fav" data-acao="fav" aria-pressed="${isFav(favId)}" aria-label="Favorito">${isFav(favId) ? "★" : "☆"}</button>` : "";
    return `<div class="sh-head">
      <div><h2 id="sheetTitle">${titulo}</h2><span class="pill" style="background:${cor}22;color:${cor}">${pill}</span></div>
      <div class="sh-btns">${fav}<button class="close" data-acao="fechar" aria-label="Fechar">${icoClose}</button></div></div>`;
  }
  function avisoIdade(f) {
    if (f.idadeMin == null) return "";
    if (abaixoIdade(f)) return `<div class="alerta forte">${icoWarn}<span><b>Idade abaixo do recomendado.</b> ${f.idadeMinRcm === false ? "" : "Segundo o RCM, "}${f.idadeMinRcm === false ? f.nome : f.nome.toLowerCase()} usa-se a partir dos ${idadeMinTxt(f.idadeMin)}.</span></div>`;
    return "";
  }
  const notasHTML = (f) => {
    const linhas = [];
    if (f.nota) linhas.push(f.nota);
    if (f.idadeMin != null) linhas.push(`Idade mínima${f.idadeMinRcm === false ? "" : " (RCM)"}: ${idadeMinTxt(f.idadeMin)}.`);
    return linhas.length ? `<div class="box"><div class="box-h">Notas</div><div class="nota">${linhas.join("<br>")}</div></div>` : "";
  };
  const rxBox = (rx) => rx ? `<div class="box"><div class="box-h">Prescrição</div><div class="rx"><p id="rxTxt">${rx}</p></div>
      <div class="rx-actions"><button class="btn primary" data-acao="copiar">${icoCopy}Copiar</button>${navigator.share ? `<button class="btn" data-acao="partilhar">${icoShare}Partilhar</button>` : ""}</div></div>` : "";

  function renderFarmaco() {
    const f = farmaco(state.aberto);
    const cat = catById[f.cat];
    const titulo = `${f.nome}${f.sub ? ` <em>${f.sub}</em>` : ""}`;

    if (isTabela(f)) {
      const r = calcularTabela(f);
      let hero;
      if (!r) hero = `<div class="hero vazio">Indica ${f.porPeso ? "o peso" : "a idade"} para ver a dose.</div>`;
      else if (r.foraIdade) hero = `<div class="hero vazio">${r.semPeso ? "Indica o peso para calcular a dose." : `Sem dose definida para ${f.porPeso ? "este peso" : "esta idade"}.`}</div>`;
      else {
        const big = r.vol != null ? `${fmt(r.vol, r.vol < 10 ? 2 : 1)}<small>mL</small>` : `${fmt(r.mg)}<small>mg</small>`;
        const meta = [];
        if (r.vol != null) meta.push(`<span><b>${fmt(r.mg)} mg</b> por toma</span>`, `<span>solução a ${concTxt(f.conc)}</span>`);
        else if (f.forma) meta.push(`<span>${f.forma}</span>`);
        hero = `<div class="hero"><div class="lbl">Por toma · ${r.banda.rotulo}</div>
        <div class="big">${big}</div><div class="freq">${freqTxtLonga(r.banda.freq)}</div>
        <div class="meta">${meta.join("")}</div></div>`;
      }
      const rx = r && !r.foraIdade ? `${f.nome}${r.vol != null ? " " + concTxt(f.conc) : ""}: ${qtdTabela(r)} ${freqTxtLonga(r.banda.freq)}.` : "";
      const campo = f.porPeso ? "" : `<div class="row"><span class="k">Idade</span><div class="num dose"><input data-k="anos" inputmode="numeric" value="${state.anos ?? ""}" placeholder="—" aria-label="anos"><i>anos</i><input data-k="meses" inputmode="numeric" value="${state.meses ?? ""}" placeholder="—" aria-label="meses"><i>meses</i></div></div>`;
      $("#fx").innerHTML = `${cabecalho(titulo, cat.nome, cat.cor, f.id)}${avisoIdade(f)}${hero}${rxBox(rx)}
        <div class="box age-tbl"><div class="box-h">Dose por ${f.porPeso ? "peso" : "idade"}</div>
          ${bandas(f).map(b => `<div class="row ${r && r.banda === b ? "on" : ""}"><span class="k">${b.rotulo}</span><b>${bandaDose(b)} · ${b.freq}</b></div>`).join("")}
          ${campo}
        </div>
        ${notasHTML(f)}`;
      return;
    }

    const p = state.edit;
    $("#fx").innerHTML = `${cabecalho(titulo, cat.nome, cat.cor, f.id)}${avisoIdade(f)}
      <div id="out">${outHTML(f, p)}</div>
      ${paramsHTML(p, f)}
      ${notasHTML(f)}`;
  }

  function outHTML(f, p) {
    const r = calcular(p, state.peso);
    const alerta = r && r.limitado ? `<div class="alerta">${icoWarn}<span>Limitado pela dose máxima de ${fmt(p.maximo)} mg por toma (calculado: ${fmt(r.semMax)} mg).</span></div>` : "";
    return `${heroHTML(r, p)}${alerta}${rxBox(prescricao(f || { nome: "" }, r, p))}`;
  }
  function renderOut() {
    const o = $("#out", el.body); if (!o) return rerender();
    const f = state.aberto === "__livre" ? null : farmaco(state.aberto);
    o.innerHTML = outHTML(f, state.edit);
  }

  // Cálculo livre ("eu escrevo os valores")
  function abrirLivre() {
    state.aberto = "__livre";
    state.edit = LS.get("livre", null) || { dose: [null, null], divisao: 1, conc: null, frasco: null, maximo: null, unidade: "mL" };
    abrirSheet(`<div id="fx"></div>`);
    renderLivre();
  }
  function renderLivre() {
    const p = state.edit;
    $("#fx").innerHTML = `${cabecalho("Cálculo livre", "Eu escrevo os valores", "#4F6BFF")}
      <div id="out">${outHTML(null, p)}</div>
      ${paramsHTML(p, null)}
      <div class="box"><div class="nota">Exemplos: 250 mg / 5 mL · 40 mg / 1 mL · 200 mg / 5 mL</div></div>`;
  }

  function rerender() {
    if (state.aberto === "__livre") return renderLivre();
    if (state.aberto && state.aberto.startsWith("emg:")) return renderEmgSheet();
    return renderFarmaco();
  }

  function info() {
    state.aberto = "__info";
    abrirSheet(`<div class="info">${cabecalho("Sobre", "Doses Pediátricas", "#4F6BFF")}
      <div class="box"><div class="nota" style="color:var(--text)">
        <h3>Como usar</h3>
        <ul>
          <li>Indica o <b>peso</b> (${PESO_MIN}–${PESO_MAX} kg): a lista mostra logo o volume por toma de cada fármaco, entre a dose mínima e máxima.</li>
          <li>Toca num fármaco para ver o detalhe, ajustar a dose ou a apresentação e copiar a prescrição.</li>
          <li>Os ajustes podem ser <b>guardados como padrão</b> neste dispositivo.</li>
          <li>A bolinha laranja indica que a dose foi limitada pela dose máxima.</li>
          <li>Para outro fármaco, usa o <b>Cálculo livre</b>.</li>
          <li>O separador <b>Emergência</b> mostra doses de reanimação, anafilaxia, convulsões, asma e fluidos, já em mL.</li>
        </ul>
        <h3 style="margin-top:14px">Instalar no iPhone</h3>
        <p>No Safari, toca em <b>Partilhar</b> e depois em <b>Adicionar ao ecrã principal</b>. A app funciona sem internet.</p>
        <h3 style="margin-top:14px">Aviso</h3>
        <p>As doses são indicativas e não substituem o julgamento clínico. A responsabilidade da prescrição é de quem prescreve.</p>
        <p class="muted">Versão 1.0</p>
      </div></div></div>`);
  }

  function toast(msg) {
    el.toast.textContent = msg; el.toast.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(() => el.toast.classList.remove("on"), 1800);
  }

  // ───────── Eventos ─────────
  function setPeso(v, fromInput) {
    if (v != null && (isNaN(v) || v <= 0)) v = null;
    if (v != null) v = Math.min(200, Math.round(v * 10) / 10);
    state.peso = v; LS.set("peso", v);
    if (!fromInput) el.peso.value = v == null ? "" : fmt(v, 1);
    renderLista();
    if (state.aberto && state.aberto !== "__info") rerender();
  }
  el.peso.addEventListener("input", () => setPeso(parseNum(el.peso.value), true));
  el.peso.addEventListener("blur", () => { if (state.peso != null) el.peso.value = fmt(state.peso, 1); });
  el.peso.addEventListener("focus", () => el.peso.select());
  document.querySelectorAll(".step").forEach(b => {
    b.addEventListener("click", () => {
      const cur = state.peso || 0;
      const d = +b.dataset.step;
      const passo = (cur < 10 || (cur === 10 && d < 0)) ? 0.5 : 1;
      const v = Math.round((cur + d * passo) / passo) * passo;
      setPeso(v <= 0 ? null : v);
    });
  });
  function setIdade(campo, v) {
    if (isNaN(v) || v < 0) v = null;
    if (v != null) v = Math.floor(v);
    state[campo] = v; LS.set(campo, v);
    renderLista();
  }
  el.anos.addEventListener("input", () => setIdade("anos", parseNum(el.anos.value)));
  el.meses.addEventListener("input", () => setIdade("meses", parseNum(el.meses.value)));

  el.pesquisa.addEventListener("input", () => { state.q = el.pesquisa.value; renderLista(); });
  el.chips.addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    state.cat = b.dataset.cat; renderChips(); renderLista();
  });
  el.lista.addEventListener("click", (e) => {
    const b = e.target.closest(".item"); if (!b) return;
    if (b.dataset.emg) abrirEmergencia(b.dataset.emg); else abrirFarmaco(b.dataset.id);
  });
  function setModo(m) {
    state.modo = m; LS.set("modo", m);
    document.querySelectorAll("#modo button").forEach(b => b.setAttribute("aria-pressed", b.dataset.modo === m));
    document.body.classList.toggle("modo-emg", m === "emergencia");
    el.pesquisa.placeholder = m === "emergencia" ? "Procurar na emergência" : "Procurar fármaco";
    renderLista();
  }
  $("#modo").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setModo(b.dataset.modo); });
  $("#btnLivre").addEventListener("click", abrirLivre);
  $("#btnInfo").addEventListener("click", info);
  el.backdrop.addEventListener("click", fecharSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.aberto) fecharSheet(); });

  // Arrastar o sheet para baixo para fechar
  (() => {
    let y0 = null, dy = 0;
    el.sheet.addEventListener("touchstart", (e) => {
      if (el.body.scrollTop > 0 && !e.target.closest(".grabber")) return;
      if (e.target.closest("input")) return;
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    el.sheet.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy > 0) { el.sheet.style.transition = "none"; el.sheet.style.transform = `translateY(${dy}px)`; }
    }, { passive: true });
    el.sheet.addEventListener("touchend", () => {
      if (y0 == null) return;
      el.sheet.style.transition = ""; el.sheet.style.transform = "";
      if (dy > 110) fecharSheet();
      y0 = null;
    });
  })();

  const guardarLivre = () => { if (state.aberto === "__livre") LS.set("livre", state.edit); };

  el.body.addEventListener("click", async (e) => {
    const t = e.target.closest("button"); if (!t) return;
    const s = state.edit;
    const a = t.dataset.acao;
    if (a === "fechar") return fecharSheet();
    if (a === "fav") { toast(toggleFav(state.aberto) ? "Adicionado aos favoritos" : "Removido dos favoritos"); return rerender(); }
    if (a === "copiar") {
      const txt = $("#rxTxt").textContent;
      try { await navigator.clipboard.writeText(txt); toast("Prescrição copiada"); }
      catch { toast("Não foi possível copiar"); }
      return;
    }
    if (a === "partilhar") { try { await navigator.share({ text: $("#rxTxt").textContent }); } catch {} return; }
    if (a === "guardar") {
      const ov = overrides();
      ov[state.aberto] = { dose: s.dose, divisao: s.divisao, conc: s.conc, frasco: s.frasco, maximo: s.maximo, unidade: s.unidade };
      LS.set("overrides", ov);
      toast("Guardado como padrão");
      return renderFarmaco();
    }
    if (a === "repor") {
      const ov = overrides(); delete ov[state.aberto]; LS.set("overrides", ov);
      state.edit = paramsDe(farmaco(state.aberto));
      toast("Valores originais repostos");
      return renderFarmaco();
    }
    if (t.dataset.div) { s.divisao = +t.dataset.div; guardarLivre(); return rerender(); }
    if (t.dataset.un) { s.unidade = t.dataset.un; guardarLivre(); return rerender(); }
    if (t.dataset.alt != null) {
      const f = farmaco(state.aberto);
      const alts = [{ conc: f.conc, frasco: f.frasco }, ...f.alt];
      const al = alts[+t.dataset.alt];
      s.conc = [...al.conc]; s.frasco = al.frasco;
      return rerender();
    }
  });

  el.body.addEventListener("input", (e) => {
    const i = e.target; const s = state.edit; const k = i.dataset.k;
    if (!k) return;
    const v = parseNum(i.value);
    const val = isNaN(v) ? null : v;
    if (k === "anos" || k === "meses") {
      setIdade(k, v); el[k].value = i.value;
      const pos = i.selectionStart; rerender();
      const n = $(`[data-k="${k}"]`, el.body); n.value = i.value; n.focus({ preventScroll: true }); try { n.setSelectionRange(pos, pos); } catch {}
      return;
    }
    if (k === "dmin") s.dose = [val, s.dose[1]];
    else if (k === "dmax") s.dose = [s.dose[0], val];
    else if (k === "cmg") s.conc = [val, s.conc ? s.conc[1] : 1];
    else if (k === "cml") s.conc = [s.conc ? s.conc[0] : null, val];
    else s[k] = val;
    guardarLivre();
    // atualiza as apresentações alternativas sem perder o foco
    el.body.querySelectorAll("[data-alt]").forEach(b => {
      const f = farmaco(state.aberto); const alts = [{ conc: f.conc }, ...f.alt];
      const c = alts[+b.dataset.alt].conc;
      b.setAttribute("aria-pressed", !!(s.conc && c[0] === s.conc[0] && c[1] === s.conc[1]));
    });
    renderOut();
  });

  // Novo doente: limpa peso e idade (mantém favoritos e valores guardados)
  const btnReset = $("#btnReset");
  const atualizarReset = () => { btnReset.hidden = state.peso == null && state.anos == null && state.meses == null; };
  btnReset.addEventListener("click", () => {
    el.anos.value = ""; el.meses.value = "";
    state.anos = null; state.meses = null; LS.set("anos", null); LS.set("meses", null);
    setPeso(null);
    el.pesquisa.value = ""; state.q = ""; renderLista();
    toast("Valores limpos");
    el.peso.focus();
  });
  ["input", "click"].forEach(ev => document.querySelector(".weight-card").addEventListener(ev, () => setTimeout(atualizarReset, 0)));

  // ───────── Arranque ─────────
  if (state.peso != null) el.peso.value = fmt(state.peso, 1);
  if (state.anos != null) el.anos.value = state.anos;
  if (state.meses != null) el.meses.value = state.meses;
  renderChips();
  setModo(LS.get("modo", "farmacos"));
  atualizarReset();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => reg.update()).catch(() => {}));
    // quando uma nova versão fica ativa, recarrega uma vez para a mostrar
    let recarregou = false;
    const tinhaVersao = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (recarregou || !tinhaVersao) return;
      recarregou = true; location.reload();
    });
  }
})();
