"use strict";

const EH_LOCALHOST =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const API_URL = EH_LOCALHOST ? "http://localhost:3000" : "/api";
const CHAVE_USUARIO_STORAGE = "aqualab_usuario_logado";

const estado = {
  pontos: [],
  analises: [],
  analiseEditandoId: null,
  relatorioAnaliseId: null,
  eventoInstalacao: null,
  abrirNovoLocalAoNavegar: false,
  usuarioAtual: null
};

const PARAMETROS_META = [
  { chave: "ph", nome: "pH", unidadePadrao: "adimensional" },
  { chave: "turbidez", nome: "Turbidez", unidadePadrao: "uT" },
  { chave: "cloro_residual", nome: "Cloro Residual Livre", unidadePadrao: "mg/L" },
  { chave: "coliformes_totais", nome: "Coliformes Totais", unidadePadrao: "NMP/100 mL" },
  { chave: "coliformes_termotolerantes", nome: "Coliformes Termotolerantes (E. coli)", unidadePadrao: "NMP/100 mL" }
];

const NORMAS = {
  tratada: {
    rotulo: "Água Tratada",
    badgeClasse: "tag-agua tag-tratada",
    legislacao: "Portaria GM/MS nº 888/2021",
    regras: {
      ph: { obrigatorio: true, unidade: "adimensional", textoLimite: "6,0 a 9,5", validar: v => v >= 6.0 && v <= 9.5 },
      turbidez: { obrigatorio: true, unidade: "uT", textoLimite: "≤ 5,0 uT", validar: v => v <= 5.0 },
      cloro_residual: { obrigatorio: true, unidade: "mg/L", textoLimite: "0,2 a 2,0 mg/L", validar: v => v >= 0.2 && v <= 2.0 },
      coliformes_totais: { obrigatorio: true, unidade: "NMP/100 mL", textoLimite: "Ausência (0)", validar: v => v === 0 },
      coliformes_termotolerantes: { obrigatorio: true, unidade: "NMP/100 mL", textoLimite: "Ausência (0)", validar: v => v === 0 }
    }
  },
  bruta: {
    rotulo: "Água Bruta",
    badgeClasse: "tag-agua tag-bruta",
    legislacao: "Resolução CONAMA nº 357/2005 (Água Doce - Classe 2)",
    regras: {
      ph: { obrigatorio: true, unidade: "adimensional", textoLimite: "6,0 a 9,0", validar: v => v >= 6.0 && v <= 9.0 },
      turbidez: { obrigatorio: true, unidade: "NTU", textoLimite: "≤ 100 NTU", validar: v => v <= 100 },
      cloro_residual: { obrigatorio: false, unidade: "mg/L", textoLimite: "N/A (sem limite)", validar: null },
      coliformes_totais: { obrigatorio: false, unidade: "NMP/100 mL", textoLimite: "N/A (sem limite)", validar: null },
      coliformes_termotolerantes: { obrigatorio: true, unidade: "NMP/100 mL", textoLimite: "≤ 1.000 NMP/100 mL", validar: v => v <= 1000 }
    }
  },
  residuaria: {
    rotulo: "Água Residuária",
    badgeClasse: "tag-agua tag-residuaria",
    legislacao: "Resolução CONAMA nº 430/2011",
    regras: {
      ph: { obrigatorio: true, unidade: "adimensional", textoLimite: "5,0 a 9,0", validar: v => v >= 5.0 && v <= 9.0 },
      turbidez: { obrigatorio: false, unidade: "NTU", textoLimite: "N/A (informativo)", validar: null },
      cloro_residual: { obrigatorio: false, unidade: "mg/L", textoLimite: "N/A (sem limite)", validar: null },
      coliformes_totais: { obrigatorio: false, unidade: "NMP/100 mL", textoLimite: "N/A (sem limite)", validar: null },
      coliformes_termotolerantes: { obrigatorio: false, unidade: "NMP/100 mL", textoLimite: "N/A (informativo)", validar: null }
    }
  }
};

function escaparHTML(texto) {
  if (texto === null || texto === undefined) return "";
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatarNumero(valor, casas = 2) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "-";
  const num = Number(valor);
  return Number.isInteger(num)
    ? num.toLocaleString("pt-BR")
    : num.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: casas });
}

function formatarDataBR(iso) {
  if (!iso) return "-";
  const partes = String(iso).split("-");
  if (partes.length !== 3) return escaparHTML(iso);
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function dataHojeISO() {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatarDataCompletaExtenso(data = new Date()) {
  const dataExtenso = data.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
  const hora = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  });
  return `${dataExtenso} às ${hora}`;
}

function buscarPontoPorId(pontoId) {
  return estado.pontos.find(p => String(p.id) === String(pontoId)) || null;
}

function buscarAnalisePorId(analiseId) {
  return estado.analises.find(a => String(a.id) === String(analiseId)) || null;
}

function mostrarAlerta(mensagem, tipo = "success") {
  const container = document.getElementById("feedback-global");
  container.innerHTML = `
    <div class="alert alert-${tipo} alert-dismissible fade show shadow-sm" role="alert">
      ${escaparHTML(mensagem)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    </div>
  `;
}

function avaliarAnalise(analise, ponto) {
  const tipo = ponto?.tipo && NORMAS[ponto.tipo] ? ponto.tipo : "tratada";
  const norma = NORMAS[tipo];
  const detalhes = [];
  const inconformidades = [];

  for (const meta of PARAMETROS_META) {
    const regra = norma.regras[meta.chave];
    const valorBruto = analise[meta.chave];
    const preenchido = valorBruto !== null && valorBruto !== undefined && valorBruto !== "" && !Number.isNaN(Number(valorBruto));
    const valorNumerico = preenchido ? Number(valorBruto) : null;

    let status = "na";
    if (regra.validar) {
      if (preenchido) {
        status = regra.validar(valorNumerico) ? "conforme" : "inconforme";
      } else {
        status = "inconforme";
      }
    }

    const item = {
      chave: meta.chave,
      nome: meta.nome,
      unidade: regra.unidade,
      valor: valorNumerico,
      textoLimite: regra.textoLimite,
      status
    };
    detalhes.push(item);

    if (status === "inconforme") {
      inconformidades.push(item);
    }
  }

  return {
    conforme: inconformidades.length === 0,
    norma,
    detalhes,
    inconformidades
  };
}

async function carregarDados() {
  try {
    const [respPontos, respAnalises] = await Promise.all([
      axios.get(`${API_URL}/pontos_coleta`),
      axios.get(`${API_URL}/analises`)
    ]);

    estado.pontos = Array.isArray(respPontos.data) ? respPontos.data : [];
    estado.analises = Array.isArray(respAnalises.data) ? respAnalises.data : [];

    estado.analises.sort((a, b) => String(b.data).localeCompare(String(a.data)));

    preencherSelectsPontos();
    renderizarPontos();
    renderizarKPIs();
    renderizarAnalises();
    preencherSeletorRelatorio();

    if (estado.relatorioAnaliseId) {
      renderizarRelatorio(estado.relatorioAnaliseId);
    }
  } catch (erro) {
    console.error("Erro ao carregar dados via Axios:", erro);
    document.getElementById("lista-analises").innerHTML = `
      <div class="alert alert-danger mb-0">
        <i class="bi bi-exclamation-triangle me-1"></i>
        Não foi possível conectar à API em <code>${API_URL}</code>.
        Verifique se o <code>json-server</code> está rodando na porta 3000 (ou se há cache offline disponível).
      </div>
    `;
  }
}

async function buscarUsuarios() {
  const resposta = await axios.get(`${API_URL}/usuarios`);
  return Array.isArray(resposta.data) ? resposta.data : [];
}

async function criarUsuario(dados) {
  const resposta = await fetch(`${API_URL}/usuarios`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados)
  });

  if (!resposta.ok) {
    throw new Error(`Erro HTTP ${resposta.status} ao criar conta.`);
  }

  return resposta.json();
}

async function criarPontoColeta(dados) {
  const resposta = await fetch(`${API_URL}/pontos_coleta`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados)
  });

  if (!resposta.ok) {
    throw new Error(`Erro HTTP ${resposta.status} ao cadastrar local de coleta.`);
  }

  return resposta.json();
}

async function criarAnalise(dados) {
  const resposta = await fetch(`${API_URL}/analises`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados)
  });

  if (!resposta.ok) {
    throw new Error(`Erro HTTP ${resposta.status} ao cadastrar análise.`);
  }

  return resposta.json();
}

async function atualizarAnalise(id, dados) {
  const resposta = await axios.put(`${API_URL}/analises/${id}`, dados);
  return resposta.data;
}

async function excluirAnalise(id) {
  const resposta = await fetch(`${API_URL}/analises/${id}`, {
    method: "DELETE"
  });

  if (!resposta.ok) {
    throw new Error(`Erro HTTP ${resposta.status} ao excluir análise.`);
  }
}

function preencherSelectsPontos() {
  const selectFiltro = document.getElementById("filtro-ponto");
  const selectForm = document.getElementById("campo-ponto");
  const filtroAtual = selectFiltro.value;
  const formAtual = selectForm.value;

  const opcoes = estado.pontos
    .map(p => {
      const norma = NORMAS[p.tipo]?.rotulo || p.tipo;
      return `<option value="${escaparHTML(p.id)}">${escaparHTML(p.nome)} (${escaparHTML(norma)})</option>`;
    })
    .join("");

  selectFiltro.innerHTML = `<option value="">Todos os pontos</option>${opcoes}`;
  selectForm.innerHTML = `<option value="">Selecione um ponto...</option>${opcoes}<option value="__novo__">+ Cadastrar novo local...</option>`;

  selectFiltro.value = filtroAtual;
  selectForm.value = formAtual;
}

function renderizarPontos() {
  const container = document.getElementById("lista-pontos");
  if (!estado.pontos.length) {
    container.innerHTML = `<div class="p-3 small text-secondary">Nenhum ponto de coleta cadastrado.</div>`;
    return;
  }

  container.innerHTML = estado.pontos.map(ponto => {
    const norma = NORMAS[ponto.tipo] || NORMAS.tratada;
    return `
      <div class="ponto-linha">
        <div class="ponto-numero">P${escaparHTML(String(ponto.id).padStart(2, "0"))}</div>
        <div>
          <div class="ponto-nome">${escaparHTML(ponto.nome)}</div>
          <div class="ponto-local">${escaparHTML(ponto.local)}</div>
          <div class="ponto-norma">${escaparHTML(norma.legislacao)}</div>
        </div>
        <span class="${norma.badgeClasse}">${escaparHTML(norma.rotulo.replace("Água ", ""))}</span>
      </div>
    `;
  }).join("");
}

function renderizarKPIs() {
  let conformes = 0;
  let inconformes = 0;

  for (const analise of estado.analises) {
    const ponto = buscarPontoPorId(analise.pontoId);
    const resultado = avaliarAnalise(analise, ponto);
    if (resultado.conforme) conformes++;
    else inconformes++;
  }

  document.getElementById("kpi-total").textContent = estado.analises.length;
  document.getElementById("kpi-conformes").textContent = conformes;
  document.getElementById("kpi-inconformes").textContent = inconformes;
}

function renderizarAnalises() {
  const container = document.getElementById("lista-analises");
  const pontoFiltro = document.getElementById("filtro-ponto").value;
  const statusFiltro = document.getElementById("filtro-status").value;

  const filtradas = estado.analises.filter(analise => {
    if (pontoFiltro && String(analise.pontoId) !== String(pontoFiltro)) return false;

    const ponto = buscarPontoPorId(analise.pontoId);
    const avaliacao = avaliarAnalise(analise, ponto);
    if (statusFiltro === "conforme" && !avaliacao.conforme) return false;
    if (statusFiltro === "inconforme" && avaliacao.conforme) return false;
    return true;
  });

  if (!filtradas.length) {
    container.innerHTML = `<div class="vazio">Nenhuma análise encontrada para os filtros selecionados.</div>`;
    return;
  }

  container.innerHTML = filtradas.map(analise => {
    const ponto = buscarPontoPorId(analise.pontoId);
    const avaliacao = avaliarAnalise(analise, ponto);
    const classeStatus = avaliacao.conforme ? "status-conforme" : "status-inconforme";
    const carimbo = avaliacao.conforme
      ? `<span class="carimbo carimbo-ok">Conforme</span>`
      : `<span class="carimbo carimbo-nok">Fora do padrão</span>`;

    const parametros = avaliacao.detalhes.map(d => {
      const nomeCurto = escaparHTML(d.nome.split(" (")[0]);
      if (d.valor === null) {
        const texto = d.status === "inconforme" ? "não informado" : "n/a";
        return `<div class="parametro ${d.status === "inconforme" ? "fora" : "na"}"><div class="parametro-nome">${nomeCurto}</div><div class="parametro-valor">${texto}</div></div>`;
      }
      const unidade = d.unidade === "adimensional" ? "" : ` <small>${escaparHTML(d.unidade)}</small>`;
      const limite = d.status === "inconforme" ? `<div class="parametro-limite">limite ${escaparHTML(d.textoLimite)}</div>` : "";
      return `<div class="parametro ${d.status === "inconforme" ? "fora" : ""}"><div class="parametro-nome">${nomeCurto}</div><div class="parametro-valor">${formatarNumero(d.valor)}${unidade}</div>${limite}</div>`;
    }).join("");

    const observacaoHTML = analise.observacao ? `<p>${escaparHTML(analise.observacao)}</p>` : "";
    const responsavelHTML = analise.responsavel
      ? `<p class="small">Resp. técnico: ${escaparHTML(analise.responsavel.nome)}, ${escaparHTML(analise.responsavel.atuacao)} (${escaparHTML(analise.responsavel.orgao)})</p>`
      : "";
    const notasHTML = observacaoHTML || responsavelHTML ? `<div class="registro-notas">${observacaoHTML}${responsavelHTML}</div>` : "";

    return `
      <article class="registro ${classeStatus}">
        <div class="registro-topo">
          <div>
            <div class="registro-meta">
              <span>${formatarDataBR(analise.data)}</span>
              <span>Nº ${escaparHTML(analise.id)}</span>
              <span class="${avaliacao.norma.badgeClasse}">${escaparHTML(avaliacao.norma.rotulo.replace("Água ", ""))}</span>
            </div>
            <h3 class="registro-ponto">${escaparHTML(ponto ? ponto.nome : `Ponto #${analise.pontoId}`)}</h3>
          </div>
          ${carimbo}
        </div>
        <div class="parametros">${parametros}</div>
        ${notasHTML}
        <div class="registro-acoes">
          <button type="button" class="btn-texto" data-acao="editar" data-id="${escaparHTML(analise.id)}">Editar</button>
          <button type="button" class="btn-texto" data-acao="relatorio" data-id="${escaparHTML(analise.id)}">Gerar relatório</button>
          <button type="button" class="btn-texto perigo" data-acao="excluir" data-id="${escaparHTML(analise.id)}">Excluir</button>
        </div>
      </article>
    `;
  }).join("");
}

function atualizarPainelLimitesEFormulario() {
  const pontoId = document.getElementById("campo-ponto").value;
  const ponto = buscarPontoPorId(pontoId);
  const painel = document.getElementById("painel-limites");

  const mapaCampos = {
    turbidez: { input: "campo-turbidez", obr: "obr-turbidez", dica: "dica-turbidez" },
    cloro_residual: { input: "campo-cloro", obr: "obr-cloro", dica: "dica-cloro" },
    coliformes_totais: { input: "campo-coliformes-totais", obr: "obr-coliformes-totais", dica: "dica-coliformes-totais" },
    coliformes_termotolerantes: { input: "campo-coliformes-termo", obr: "obr-coliformes-termo", dica: "dica-coliformes-termo" }
  };

  if (!ponto) {
    painel.innerHTML = `<p class="p-3 small text-secondary mb-0">Selecione um ponto de coleta para ver a norma e os limites aplicáveis.</p>`;
    document.getElementById("previa-validacao").innerHTML = "";
    return;
  }

  const norma = NORMAS[ponto.tipo] || NORMAS.tratada;
  document.getElementById("unidade-turbidez").textContent = `(${norma.regras.turbidez.unidade})`;

  for (const [chave, ids] of Object.entries(mapaCampos)) {
    const regra = norma.regras[chave];
    const inputEl = document.getElementById(ids.input);
    const obrEl = document.getElementById(ids.obr);
    const dicaEl = document.getElementById(ids.dica);

    inputEl.required = regra.obrigatorio;
    obrEl.textContent = regra.obrigatorio ? "*" : "";
    dicaEl.textContent = regra.obrigatorio ? `Limite: ${regra.textoLimite}` : "Opcional (N/A para este tipo)";
  }

  const itensHTML = PARAMETROS_META.map(meta => {
    const regra = norma.regras[meta.chave];
    return `<tr class="${regra.validar ? "" : "na"}"><td>${escaparHTML(meta.nome)}</td><td>${escaparHTML(regra.textoLimite)}</td></tr>`;
  }).join("");

  painel.innerHTML = `
    <div class="p-3 pb-2 small">
      <span class="${norma.badgeClasse}">${escaparHTML(norma.rotulo)}</span>
      <div class="fw-semibold mt-2">${escaparHTML(norma.legislacao)}</div>
      <div class="text-secondary">${escaparHTML(ponto.local)}</div>
    </div>
    <table class="tabela-limites"><tbody>${itensHTML}</tbody></table>
  `;

  atualizarPreviaValidacao();
}

function lerValoresFormulario() {
  const lerNumeroOuNull = id => {
    const val = document.getElementById(id).value.trim();
    return val === "" ? null : Number(val);
  };

  return {
    pontoId: document.getElementById("campo-ponto").value,
    data: document.getElementById("campo-data").value,
    ph: lerNumeroOuNull("campo-ph"),
    turbidez: lerNumeroOuNull("campo-turbidez"),
    cloro_residual: lerNumeroOuNull("campo-cloro"),
    coliformes_totais: lerNumeroOuNull("campo-coliformes-totais"),
    coliformes_termotolerantes: lerNumeroOuNull("campo-coliformes-termo"),
    observacao: document.getElementById("campo-observacao").value.trim()
  };
}

function atualizarPreviaValidacao() {
  const container = document.getElementById("previa-validacao");
  const dados = lerValoresFormulario();
  const ponto = buscarPontoPorId(dados.pontoId);

  if (!ponto || dados.ph === null) {
    container.innerHTML = "";
    return;
  }

  const avaliacao = avaliarAnalise(dados, ponto);
  if (avaliacao.conforme) {
    container.innerHTML = `
      <div class="previa ok">
        <strong>Dentro do padrão.</strong> Os parâmetros avaliados atendem à ${escaparHTML(avaliacao.norma.legislacao)}.
      </div>
    `;
  } else {
    const listaFora = avaliacao.inconformidades
      .map(i => `<li>${escaparHTML(i.nome)}: ${i.valor === null ? "não preenchido" : formatarNumero(i.valor)} (limite ${escaparHTML(i.textoLimite)})</li>`)
      .join("");
    container.innerHTML = `
      <div class="previa nok">
        <strong>Fora do padrão</strong> em ${avaliacao.inconformidades.length} parâmetro(s):
        <ul>${listaFora}</ul>
      </div>
    `;
  }
}

function abrirBoxNovoLocal() {
  const box = document.getElementById("box-novo-local");
  box.classList.remove("d-none");
  document.getElementById("novo-ponto-nome").focus();
}

function fecharBoxNovoLocal(limpar = true) {
  const box = document.getElementById("box-novo-local");
  box.classList.add("d-none");
  if (limpar) {
    document.getElementById("novo-ponto-nome").value = "";
    document.getElementById("novo-ponto-tipo").value = "bruta";
    document.getElementById("novo-ponto-local").value = "";
  }
}

async function lidarCadastroNovoLocal() {
  const nome = document.getElementById("novo-ponto-nome").value.trim();
  const tipo = document.getElementById("novo-ponto-tipo").value;
  const local = document.getElementById("novo-ponto-local").value.trim();

  if (!nome || !local) {
    mostrarAlerta("Informe o nome e a localização do novo ponto de coleta.", "warning");
    if (!nome) document.getElementById("novo-ponto-nome").focus();
    else document.getElementById("novo-ponto-local").focus();
    return;
  }

  if (!navigator.onLine) {
    mostrarAlerta("Você está offline. O cadastro de novos locais exige conexão com a API (json-server).", "warning");
    return;
  }

  const btn = document.getElementById("btn-salvar-novo-local");
  btn.disabled = true;

  try {
    const novoPonto = await criarPontoColeta({ nome, tipo, local });
    await carregarDados();
    document.getElementById("campo-ponto").value = String(novoPonto.id);
    atualizarPainelLimitesEFormulario();
    fecharBoxNovoLocal(true);
    mostrarAlerta(`Local "${novoPonto.nome}" cadastrado com sucesso via Fetch API (POST) e selecionado para análise!`, "success");
  } catch (erro) {
    console.error("Erro ao cadastrar novo local:", erro);
    mostrarAlerta("Não foi possível cadastrar o novo local. Verifique se o json-server está rodando na porta 3000.", "danger");
  } finally {
    btn.disabled = false;
  }
}

function prepararNovoFormulario() {
  estado.analiseEditandoId = null;
  document.getElementById("form-analise").reset();
  document.getElementById("analise-id").value = "";
  document.getElementById("campo-data").value = dataHojeISO();
  document.getElementById("titulo-formulario").textContent = "Nova Análise de Água";
  document.getElementById("btn-salvar-analise").textContent = "Salvar análise";
  document.getElementById("badge-modo-http").className = "tag-http";
  document.getElementById("badge-modo-http").textContent = "POST · Fetch API";
  fecharBoxNovoLocal(true);
  atualizarPainelLimitesEFormulario();
}

function iniciarEdicao(analiseId) {
  const analise = buscarAnalisePorId(analiseId);
  if (!analise) return;

  estado.analiseEditandoId = String(analise.id);
  document.getElementById("analise-id").value = analise.id;
  document.getElementById("campo-ponto").value = String(analise.pontoId);
  document.getElementById("campo-data").value = analise.data || dataHojeISO();
  document.getElementById("campo-ph").value = analise.ph ?? "";
  document.getElementById("campo-turbidez").value = analise.turbidez ?? "";
  document.getElementById("campo-cloro").value = analise.cloro_residual ?? "";
  document.getElementById("campo-coliformes-totais").value = analise.coliformes_totais ?? "";
  document.getElementById("campo-coliformes-termo").value = analise.coliformes_termotolerantes ?? "";
  document.getElementById("campo-observacao").value = analise.observacao || "";

  document.getElementById("titulo-formulario").textContent = `Editar Análise #${analise.id}`;
  document.getElementById("btn-salvar-analise").textContent = "Salvar alterações";
  document.getElementById("badge-modo-http").className = "tag-http put";
  document.getElementById("badge-modo-http").textContent = "PUT · Axios";

  atualizarPainelLimitesEFormulario();
  navegarPara("formulario");
}

async function lidarEnvioFormulario(evento) {
  evento.preventDefault();
  const form = evento.target;

  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    mostrarAlerta("Preencha todos os campos obrigatórios antes de salvar.", "warning");
    return;
  }

  if (!navigator.onLine) {
    mostrarAlerta("Você está offline. Operações de cadastro e edição exigem conexão com a API (json-server).", "warning");
    return;
  }

  const dados = lerValoresFormulario();
  const btn = document.getElementById("btn-salvar-analise");
  btn.disabled = true;

  try {
    const responsavelLogado = estado.usuarioAtual
      ? {
          nome: estado.usuarioAtual.nome,
          atuacao: estado.usuarioAtual.atuacao,
          orgao: estado.usuarioAtual.orgao
        }
      : null;

    if (estado.analiseEditandoId) {
      const analiseOriginal = buscarAnalisePorId(estado.analiseEditandoId);
      const responsavel = analiseOriginal?.responsavel || responsavelLogado;
      await atualizarAnalise(estado.analiseEditandoId, { id: estado.analiseEditandoId, ...dados, responsavel });
      mostrarAlerta(`Análise #${estado.analiseEditandoId} atualizada com sucesso via Axios (PUT)!`, "success");
    } else {
      await criarAnalise({ ...dados, responsavel: responsavelLogado });
      mostrarAlerta("Nova análise cadastrada com sucesso via Fetch API (POST)!", "success");
    }

    form.classList.remove("was-validated");
    prepararNovoFormulario();
    await carregarDados();
    navegarPara("analises");
  } catch (erro) {
    console.error("Erro ao salvar análise:", erro);
    mostrarAlerta("Não foi possível salvar a análise. Verifique se o json-server está rodando na porta 3000.", "danger");
  } finally {
    btn.disabled = false;
  }
}

async function lidarExclusao(analiseId) {
  if (!navigator.onLine) {
    mostrarAlerta("Você está offline. A exclusão de análises exige conexão com a API.", "warning");
    return;
  }

  const confirmou = window.confirm(`Deseja realmente excluir a análise #${analiseId}?`);
  if (!confirmou) return;

  try {
    await excluirAnalise(analiseId);
    mostrarAlerta(`Análise #${analiseId} excluída com sucesso via Fetch API (DELETE).`, "info");
    if (String(estado.relatorioAnaliseId) === String(analiseId)) {
      estado.relatorioAnaliseId = null;
    }
    await carregarDados();
  } catch (erro) {
    console.error("Erro ao excluir análise:", erro);
    mostrarAlerta("Não foi possível excluir a análise. Verifique a conexão com a API.", "danger");
  }
}

function preencherSeletorRelatorio() {
  const seletor = document.getElementById("seletor-relatorio");
  if (!estado.analises.length) {
    seletor.innerHTML = `<option value="">Nenhuma análise disponível</option>`;
    return;
  }

  seletor.innerHTML = estado.analises.map(a => {
    const ponto = buscarPontoPorId(a.pontoId);
    const nomePonto = ponto ? ponto.nome : `Ponto #${a.pontoId}`;
    return `<option value="${escaparHTML(a.id)}">#${escaparHTML(a.id)} · ${formatarDataBR(a.data)} - ${escaparHTML(nomePonto)}</option>`;
  }).join("");

  if (estado.relatorioAnaliseId && buscarAnalisePorId(estado.relatorioAnaliseId)) {
    seletor.value = String(estado.relatorioAnaliseId);
  } else {
    estado.relatorioAnaliseId = String(estado.analises[0].id);
    seletor.value = estado.relatorioAnaliseId;
  }
}

function abrirRelatorio(analiseId) {
  estado.relatorioAnaliseId = String(analiseId);
  const seletor = document.getElementById("seletor-relatorio");
  if (seletor) seletor.value = estado.relatorioAnaliseId;
  renderizarRelatorio(estado.relatorioAnaliseId);
  navegarPara("relatorio");
}

function renderizarRelatorio(analiseId) {
  const container = document.getElementById("documento-relatorio");
  const analise = buscarAnalisePorId(analiseId);

  if (!analise) {
    container.innerHTML = `<p class="text-secondary text-center py-4 mb-0">Nenhuma análise selecionada para emissão do relatório.</p>`;
    return;
  }

  const ponto = buscarPontoPorId(analise.pontoId);
  const avaliacao = avaliarAnalise(analise, ponto);
  const agora = new Date().toLocaleString("pt-BR");
  const dataCompleta = formatarDataCompletaExtenso();
  const responsavel = analise.responsavel || null;
  const cabecalhoOrgao = responsavel?.orgao ? responsavel.orgao : "Monitoramento da Qualidade da Água";
  const blocoAssinatura = responsavel
    ? `
      <strong>${escaparHTML(responsavel.nome)}</strong><br>
      ${escaparHTML(responsavel.atuacao)} · ${escaparHTML(responsavel.orgao)}<br>
      <span class="mono small">Emitido pelo AquaLab em ${escaparHTML(dataCompleta)}</span>
    `
    : `
      <strong>Responsável técnico não informado</strong><br>
      <span class="mono small">Emitido pelo AquaLab em ${escaparHTML(dataCompleta)}</span>
    `;

  const linhasTabela = avaliacao.detalhes.map(d => {
    const resultadoTexto = d.valor === null ? "não informado" : formatarNumero(d.valor);
    const situacao = {
      conforme: `<span class="situacao ok">CONFORME</span>`,
      inconforme: `<span class="situacao nok">FORA</span>`,
      na: `<span class="situacao na">n/a</span>`
    }[d.status];

    return `
      <tr class="${d.status === "inconforme" ? "fora" : ""}">
        <td>${escaparHTML(d.nome)}</td>
        <td class="num">${escaparHTML(resultadoTexto)}</td>
        <td class="num">${escaparHTML(d.unidade === "adimensional" ? "-" : d.unidade)}</td>
        <td class="num">${escaparHTML(d.textoLimite)}</td>
        <td>${situacao}</td>
      </tr>
    `;
  }).join("");

  const nomePonto = escaparHTML(ponto ? ponto.nome : `Ponto #${analise.pontoId}`);
  const consideracoesFinais = avaliacao.conforme
    ? `Com base nos resultados da coleta de <strong>${formatarDataBR(analise.data)}</strong>, a amostra do ponto <strong>${nomePonto}</strong> está <strong>CONFORME</strong> para todos os parâmetros avaliados segundo a <strong>${escaparHTML(avaliacao.norma.legislacao)}</strong>.`
    : `Com base nos resultados da coleta de <strong>${formatarDataBR(analise.data)}</strong>, a amostra do ponto <strong>${nomePonto}</strong> está <strong>INCONFORME</strong> frente à <strong>${escaparHTML(avaliacao.norma.legislacao)}</strong>, pelas seguintes não conformidades: <strong>${avaliacao.inconformidades.map(i => `${escaparHTML(i.nome)} (${formatarNumero(i.valor)} ${i.unidade === "adimensional" ? "" : escaparHTML(i.unidade)}; limite ${escaparHTML(i.textoLimite)})`).join("; ")}</strong>. Recomenda-se investigar a causa, adotar medida corretiva e realizar recoleta confirmatória.`;

  container.innerHTML = `
    <header class="laudo-topo">
      <div>
        <div class="laudo-orgao">${escaparHTML(cabecalhoOrgao)}</div>
        <h2 class="laudo-titulo">Relatório Técnico de Qualidade da Água</h2>
        <div class="laudo-registro">Registro nº ${escaparHTML(analise.id)} · emitido em ${escaparHTML(agora)}</div>
      </div>
      <div class="laudo-carimbo ${avaliacao.conforme ? "carimbo-ok" : "carimbo-nok"}">
        <span>PARECER</span>
        <strong>${avaliacao.conforme ? "CONFORME" : "INCONFORME"}</strong>
      </div>
    </header>

    <dl class="laudo-dados">
      <div><dt>Ponto de coleta</dt><dd>${nomePonto}</dd></div>
      <div><dt>Data da coleta</dt><dd class="mono">${formatarDataBR(analise.data)}</dd></div>
      <div><dt>Localização</dt><dd>${escaparHTML(ponto ? ponto.local : "-")}</dd></div>
      <div><dt>Classificação / norma</dt><dd>${escaparHTML(avaliacao.norma.rotulo)}, ${escaparHTML(avaliacao.norma.legislacao)}</dd></div>
    </dl>

    <section class="laudo-secao">
      <h3>1. Resultados e limites legais</h3>
      <div class="table-responsive">
        <table class="tabela-laudo">
          <thead>
            <tr><th>Parâmetro</th><th>Resultado</th><th>Unidade</th><th>VMP / Limite</th><th>Situação</th></tr>
          </thead>
          <tbody>${linhasTabela}</tbody>
        </table>
      </div>
    </section>

    <section class="laudo-secao">
      <h3>2. Observações de campo</h3>
      <p>${analise.observacao ? escaparHTML(analise.observacao) : "Sem observações registradas para esta coleta."}</p>
    </section>

    <section class="laudo-secao">
      <h3>3. Parecer técnico</h3>
      <p>${consideracoesFinais}</p>
    </section>

    <div class="relatorio-assinatura">
      ${blocoAssinatura}
    </div>
  `;
}

function mostrarFeedbackConta(mensagem, tipo = "danger") {
  const container = document.getElementById("feedback-conta");
  if (!mensagem) {
    container.innerHTML = "";
    return;
  }
  container.innerHTML = `
    <div class="alert alert-${tipo} py-2 px-3 small mb-3" role="alert">
      ${escaparHTML(mensagem)}
    </div>
  `;
}

function carregarUsuarioSalvo() {
  try {
    const salvo = localStorage.getItem(CHAVE_USUARIO_STORAGE);
    estado.usuarioAtual = salvo ? JSON.parse(salvo) : null;
  } catch {
    estado.usuarioAtual = null;
  }
  atualizarInterfaceUsuario();
}

function definirUsuarioAtual(usuario) {
  estado.usuarioAtual = usuario
    ? {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        atuacao: usuario.atuacao,
        orgao: usuario.orgao
      }
    : null;

  if (estado.usuarioAtual) {
    localStorage.setItem(CHAVE_USUARIO_STORAGE, JSON.stringify(estado.usuarioAtual));
  } else {
    localStorage.removeItem(CHAVE_USUARIO_STORAGE);
  }

  atualizarInterfaceUsuario();
}

function atualizarInterfaceUsuario() {
  const label = document.getElementById("label-conta-usuario");
  const boxAtiva = document.getElementById("box-conta-ativa");
  const nomeAtivo = document.getElementById("conta-ativa-nome");
  const detalhesAtivo = document.getElementById("conta-ativa-detalhes");

  if (estado.usuarioAtual) {
    const primeiroNome = String(estado.usuarioAtual.nome).split(" ")[0];
    label.textContent = primeiroNome;
    boxAtiva.classList.remove("d-none");
    nomeAtivo.textContent = `${estado.usuarioAtual.atuacao} - ${estado.usuarioAtual.nome}`;
    detalhesAtivo.textContent = `Órgão: ${estado.usuarioAtual.orgao} · ${estado.usuarioAtual.email}`;
  } else {
    label.textContent = "Entrar";
    boxAtiva.classList.add("d-none");
    nomeAtivo.textContent = "";
    detalhesAtivo.textContent = "";
  }
}

function fecharModalConta() {
  const modalEl = document.getElementById("modal-conta");
  const instancia = bootstrap.Modal.getInstance(modalEl);
  if (instancia) instancia.hide();
}

async function lidarLogin(evento) {
  evento.preventDefault();
  mostrarFeedbackConta("");

  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const senha = document.getElementById("login-senha").value;

  if (!email || !senha) {
    mostrarFeedbackConta("Informe e-mail e senha para entrar.", "warning");
    return;
  }

  if (!navigator.onLine) {
    mostrarFeedbackConta("Você está offline. O login exige conexão com a API (json-server).", "warning");
    return;
  }

  const btn = document.getElementById("btn-entrar-conta");
  btn.disabled = true;

  try {
    const usuarios = await buscarUsuarios();
    const encontrado = usuarios.find(
      u => String(u.email).trim().toLowerCase() === email && String(u.senha) === senha
    );

    if (!encontrado) {
      mostrarFeedbackConta("E-mail ou senha inválidos. Verifique os dados ou crie uma nova conta.", "danger");
      return;
    }

    definirUsuarioAtual(encontrado);
    document.getElementById("form-login").reset();
    fecharModalConta();
    mostrarAlerta(`Bem-vindo(a), ${encontrado.atuacao} ${encontrado.nome}!`, "success");
  } catch (erro) {
    console.error("Erro ao efetuar login:", erro);
    mostrarFeedbackConta("Não foi possível conectar à API em localhost:3000.", "danger");
  } finally {
    btn.disabled = false;
  }
}

async function lidarCadastroConta(evento) {
  evento.preventDefault();
  mostrarFeedbackConta("");

  const nome = document.getElementById("conta-nome").value.trim();
  const atuacaoSelect = document.getElementById("conta-atuacao").value;
  const atuacaoOutro = document.getElementById("conta-atuacao-outro").value.trim();
  const orgaoSelect = document.getElementById("conta-orgao").value;
  const orgaoOutro = document.getElementById("conta-orgao-outro").value.trim();
  const email = document.getElementById("conta-email").value.trim().toLowerCase();
  const senha = document.getElementById("conta-senha").value;

  const atuacao = atuacaoSelect === "Outro" ? atuacaoOutro : atuacaoSelect;
  const orgao = orgaoSelect === "Outro" ? orgaoOutro : orgaoSelect;

  if (!nome || !atuacao || !orgao || !email || senha.length < 4) {
    mostrarFeedbackConta("Preencha todos os campos obrigatórios (senha com mínimo de 4 caracteres).", "warning");
    return;
  }

  if (!navigator.onLine) {
    mostrarFeedbackConta("Você está offline. A criação de conta exige conexão com a API (json-server).", "warning");
    return;
  }

  const btn = document.getElementById("btn-criar-conta");
  btn.disabled = true;

  try {
    const usuarios = await buscarUsuarios();
    const jaExiste = usuarios.some(u => String(u.email).trim().toLowerCase() === email);
    if (jaExiste) {
      mostrarFeedbackConta("Já existe uma conta cadastrada com este e-mail. Use a aba Entrar.", "warning");
      return;
    }

    const novoUsuario = await criarUsuario({ nome, email, senha, atuacao, orgao });
    definirUsuarioAtual(novoUsuario);
    document.getElementById("form-cadastro-conta").reset();
    document.getElementById("conta-atuacao-outro").classList.add("d-none");
    document.getElementById("conta-orgao-outro").classList.add("d-none");
    fecharModalConta();
    mostrarAlerta(`Conta criada com sucesso para ${novoUsuario.atuacao} ${novoUsuario.nome} (${novoUsuario.orgao})!`, "success");
  } catch (erro) {
    console.error("Erro ao criar conta:", erro);
    mostrarFeedbackConta("Não foi possível criar a conta. Verifique se o json-server está rodando na porta 3000.", "danger");
  } finally {
    btn.disabled = false;
  }
}

function lidarLogout() {
  definirUsuarioAtual(null);
  mostrarFeedbackConta("Sessão encerrada com sucesso.", "info");
}

const SECOES_VALIDAS = ["analises", "formulario", "relatorio"];

function navegarPara(secao) {
  const destino = SECOES_VALIDAS.includes(secao) ? secao : "analises";
  if (window.location.hash !== `#${destino}`) {
    window.location.hash = `#${destino}`;
  } else {
    mostrarSecao(destino);
  }
}

function mostrarSecao(secao) {
  const alvo = SECOES_VALIDAS.includes(secao) ? secao : "analises";

  document.querySelectorAll(".secao-spa").forEach(el => el.classList.add("d-none"));
  document.getElementById(`secao-${alvo}`).classList.remove("d-none");

  document.querySelectorAll("[data-nav]").forEach(link => {
    link.classList.toggle("active", link.dataset.nav === alvo);
  });

  if (alvo === "relatorio" && estado.relatorioAnaliseId) {
    renderizarRelatorio(estado.relatorioAnaliseId);
  }

  if (alvo === "formulario" && estado.abrirNovoLocalAoNavegar) {
    estado.abrirNovoLocalAoNavegar = false;
    abrirBoxNovoLocal();
  }

  const menu = document.getElementById("menuNavegacao");
  const instanciaCollapse = bootstrap.Collapse.getInstance(menu);
  if (instanciaCollapse) instanciaCollapse.hide();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function atualizarStatusConexao() {
  const banner = document.getElementById("aviso-offline");
  banner.classList.toggle("d-none", navigator.onLine);
}

function inicializarPWA() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js")
        .then(() => console.log("AquaLab Service Worker registrado com sucesso."))
        .catch(erro => console.warn("Falha ao registrar Service Worker:", erro));
    });
  }

  window.addEventListener("online", () => {
    atualizarStatusConexao();
    carregarDados();
  });
  window.addEventListener("offline", atualizarStatusConexao);
  atualizarStatusConexao();

  window.addEventListener("beforeinstallprompt", evento => {
    evento.preventDefault();
    estado.eventoInstalacao = evento;
    document.getElementById("btn-instalar-pwa").classList.remove("d-none");
  });

  document.getElementById("btn-instalar-pwa").addEventListener("click", async () => {
    if (!estado.eventoInstalacao) return;
    estado.eventoInstalacao.prompt();
    await estado.eventoInstalacao.userChoice;
    estado.eventoInstalacao = null;
    document.getElementById("btn-instalar-pwa").classList.add("d-none");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  inicializarPWA();
  carregarUsuarioSalvo();
  document.getElementById("campo-data").value = dataHojeISO();

  document.getElementById("form-login").addEventListener("submit", lidarLogin);
  document.getElementById("form-cadastro-conta").addEventListener("submit", lidarCadastroConta);
  document.getElementById("btn-sair-conta").addEventListener("click", lidarLogout);
  document.getElementById("conta-atuacao").addEventListener("change", evento => {
    const campoOutro = document.getElementById("conta-atuacao-outro");
    campoOutro.classList.toggle("d-none", evento.target.value !== "Outro");
    if (evento.target.value === "Outro") campoOutro.focus();
  });
  document.getElementById("conta-orgao").addEventListener("change", evento => {
    const campoOutro = document.getElementById("conta-orgao-outro");
    campoOutro.classList.toggle("d-none", evento.target.value !== "Outro");
    if (evento.target.value === "Outro") campoOutro.focus();
  });
  document.getElementById("modal-conta").addEventListener("show.bs.modal", () => {
    mostrarFeedbackConta("");
  });

  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.replace("#", "") || "analises";
    if (hash === "formulario" && !estado.analiseEditandoId) {
      prepararNovoFormulario();
    }
    mostrarSecao(hash);
  });

  document.getElementById("btn-recarregar").addEventListener("click", carregarDados);
  document.getElementById("btn-ir-nova-analise").addEventListener("click", () => {
    prepararNovoFormulario();
    navegarPara("formulario");
  });
  document.getElementById("btn-menu-nova-analise").addEventListener("click", () => {
    prepararNovoFormulario();
    navegarPara("formulario");
  });
  document.getElementById("btn-menu-novo-local").addEventListener("click", () => {
    prepararNovoFormulario();
    estado.abrirNovoLocalAoNavegar = true;
    navegarPara("formulario");
  });
  document.getElementById("btn-abrir-novo-local").addEventListener("click", () => {
    const box = document.getElementById("box-novo-local");
    if (box.classList.contains("d-none")) abrirBoxNovoLocal();
    else fecharBoxNovoLocal(false);
  });
  document.getElementById("btn-fechar-novo-local").addEventListener("click", () => fecharBoxNovoLocal(true));
  document.getElementById("btn-cancelar-novo-local").addEventListener("click", () => fecharBoxNovoLocal(true));
  document.getElementById("btn-salvar-novo-local").addEventListener("click", lidarCadastroNovoLocal);
  ["novo-ponto-nome", "novo-ponto-local"].forEach(id => {
    document.getElementById(id).addEventListener("keydown", evento => {
      if (evento.key === "Enter") {
        evento.preventDefault();
        lidarCadastroNovoLocal();
      }
    });
  });
  document.querySelector('[data-nav="formulario"]').addEventListener("click", () => {
    prepararNovoFormulario();
  });
  document.getElementById("btn-cancelar-form").addEventListener("click", () => {
    prepararNovoFormulario();
    navegarPara("analises");
  });
  document.getElementById("btn-voltar-analises").addEventListener("click", () => navegarPara("analises"));
  document.getElementById("btn-imprimir-relatorio").addEventListener("click", () => window.print());

  document.getElementById("filtro-ponto").addEventListener("change", renderizarAnalises);
  document.getElementById("filtro-status").addEventListener("change", renderizarAnalises);
  document.getElementById("btn-limpar-filtros").addEventListener("click", () => {
    document.getElementById("filtro-ponto").value = "";
    document.getElementById("filtro-status").value = "todas";
    renderizarAnalises();
  });

  document.getElementById("lista-analises").addEventListener("click", evento => {
    const botao = evento.target.closest("button[data-acao]");
    if (!botao) return;

    const acao = botao.dataset.acao;
    const id = botao.dataset.id;

    if (acao === "editar") iniciarEdicao(id);
    else if (acao === "relatorio") abrirRelatorio(id);
    else if (acao === "excluir") lidarExclusao(id);
  });

  document.getElementById("campo-ponto").addEventListener("change", evento => {
    if (evento.target.value === "__novo__") {
      evento.target.value = "";
      atualizarPainelLimitesEFormulario();
      abrirBoxNovoLocal();
      return;
    }
    atualizarPainelLimitesEFormulario();
  });
  ["campo-ph", "campo-turbidez", "campo-cloro", "campo-coliformes-totais", "campo-coliformes-termo"]
    .forEach(id => document.getElementById(id).addEventListener("input", atualizarPreviaValidacao));
  document.getElementById("form-analise").addEventListener("submit", lidarEnvioFormulario);

  document.getElementById("seletor-relatorio").addEventListener("change", evento => {
    estado.relatorioAnaliseId = evento.target.value;
    renderizarRelatorio(estado.relatorioAnaliseId);
  });

  const rotaInicial = window.location.hash.replace("#", "") || "analises";
  mostrarSecao(rotaInicial);
  carregarDados();
});
