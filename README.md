# AquaLab - Vigilância da Qualidade da Água (PWA)

Aplicativo web progressivo (**PWA**) *Mobile-First* em formato **SPA** desenvolvido para a atividade **Mão na Massa 2 (MM2)** da disciplina **Programação para Dispositivos Móveis (PDM014703)** - IFSC.

O **AquaLab** apoia a rotina da Vigilância Sanitária no registro, validação legal e emissão de **Relatório Técnico Simplificado** (via impressão/PDF) de análises de qualidade da água tratada, bruta e residuária.

---

## Referências Legais Aplicadas

| Tipo de Água | Legislação de Referência | Parâmetros Avaliados no MVP |
|---|---|---|
| **Água Tratada** | Portaria GM/MS nº 888/2021 | pH `6,0-9,5` · Turbidez `≤ 5,0 uT` · Cloro Residual `0,2-2,0 mg/L` · Coliformes Totais e Termotolerantes `= 0 NMP/100 mL` |
| **Água Bruta** | Resolução CONAMA nº 357/2005 (Classe 2) | pH `6,0-9,0` · Turbidez `≤ 100 NTU` · Coliformes Termotolerantes `≤ 1.000 NMP/100 mL` *(Cloro e Coliformes Totais: N/A)* |
| **Água Residuária** | Resolução CONAMA nº 430/2011 | pH `5,0-9,0` *(Demais parâmetros: opcionais / N/A na avaliação automática)* |

---

## Mapeamento dos Conteúdos da Disciplina

| Tema da disciplina | Onde está no projeto |
|---|---|
| **Framework Responsivo (Bootstrap 5)** | `index.html` e `styles.css` - layout *Mobile-First*, navbar colapsável, grid responsivo, cards KPI, badges e formulário |
| **Single-Page Application (SPA)** | `index.html` e `app.js` - alternância entre `#analises`, `#formulario` e `#relatorio` via `window.location.hash` e `hashchange` sem recarregar a página |
| **API REST com Axios (`GET` e `PUT`)** | `app.js` - `carregarDados()` (`axios.get` em `/pontos_coleta` e `/analises`) e `atualizarAnalise()` (`axios.put` em `/analises/:id`) |
| **API REST com Fetch API (`POST` e `DELETE`)** | `app.js` - `criarAnalise()` (`fetch` com `POST` em `/analises` e checagem de `resposta.ok`) e `excluirAnalise()` (`fetch` com `DELETE` em `/analises/:id`) |
| **Back-end simulado (`json-server`)** | `db.json` - coleções `pontos_coleta` e `analises` servidas em `http://localhost:3000` |
| **Progressive Web App (PWA)** | `manifest.json`, `icons/icon-192.png`, `icons/icon-512.png` e `sw.js` (registrado em `app.js`) |
| **Funcionamento Offline** | `sw.js` (Cache-First para arquivos estáticos/CDNs + Network-First `CACHE_API` para `GET` da porta `3000`) + banner offline em `app.js` |
| **Relatório Técnico (`@media print`)** | `index.html`, `styles.css` e `app.js` - visão `#relatorio` com quadro comparativo legal, parecer e `window.print()` (funciona inclusive offline) |

---

## Como Executar Localmente

Pré-requisito: **Node.js** instalado (`npx` disponível no terminal).

Abra **dois terminais** dentro da pasta do projeto (`mm2-aqualab-pwa/`):

### Terminal 1 - API REST simulada (`json-server`)
```bash
npx json-server db.json --port 3000
```

### Terminal 2 - Servidor estático para a aplicação PWA
```bash
npx serve .
```

Abra no navegador o endereço exibido pelo `serve` (geralmente `http://localhost:3000` é a API e `http://localhost:3001` ou `http://localhost:5000` é o aplicativo).

> **Importante:** O Service Worker e o Manifesto do PWA **não funcionam** abrindo o `index.html` direto do disco (`file://`). Use sempre `http://localhost`.

---

## Como Testar o Modo Offline (Chrome DevTools)

1. Com os dois terminais rodando, acesse o aplicativo pelo `http://localhost:<porta>` e aguarde carregar as análises.
2. Abra o **DevTools (`F12`)** → aba **Application**:
   * Em **Manifest**, confira se o nome, ícones (`192x192` e `512x512`) e `start_url` aparecem sem erros.
   * Em **Service Workers**, verifique se `sw.js` está ativo (*activated and is running*).
3. Marque a caixa **Offline** em *Service Workers* (ou na aba *Network*) e recarregue a página (`F5`).
4. Resultado esperado:
   * A interface abre normalmente do cache;
   * O banner amarelo de **Modo Offline** aparece no topo;
   * As análises já carregadas continuam visíveis (servidas do `CACHE_API`) e o **Relatório Técnico** continua funcionando;
   * Tentar salvar ou excluir offline exibe um aviso claro informando que a operação requer conexão com a API.

---

## Estrutura de Arquivos

```text
mm2-aqualab-pwa/
├── index.html          # Estrutura SPA (Bootstrap 5.3.3 + Bootstrap Icons + Axios)
├── styles.css          # Estilos responsivos e regras @media print para o relatório
├── app.js              # SPA (#hash), regras legais, Axios (GET/PUT), Fetch (POST/DELETE) e PWA
├── db.json             # Base simulada para o json-server (pontos_coleta e analises)
├── manifest.json       # Manifesto PWA
├── sw.js               # Service Worker (Cache-First estático + Network-First API)
├── icons/
│   ├── icon-192.png    # Ícone PWA 192x192
│   └── icon-512.png    # Ícone PWA 512x512
├── .gitignore          # Ignora node_modules/ e arquivos temporários
└── README.md           # Documentação e instruções de execução
```