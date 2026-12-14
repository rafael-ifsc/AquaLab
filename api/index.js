"use strict";

const fs = require("fs");
const path = require("path");
const dadosIniciais = require("../db.json");

const COLECOES_PERMITIDAS = new Set(["usuarios", "pontos_coleta", "analises"]);
const ARQUIVO_TMP = path.join("/tmp", "aqualab-db.json");

let memoriaDB = null;

function clonar(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function carregarDB() {
  try {
    if (fs.existsSync(ARQUIVO_TMP)) {
      const conteudo = fs.readFileSync(ARQUIVO_TMP, "utf8");
      const parsed = JSON.parse(conteudo);
      memoriaDB = parsed;
      return parsed;
    }
  } catch (_) {

  }

  if (!memoriaDB) {
    memoriaDB = clonar(dadosIniciais);
    salvarDB(memoriaDB);
  }

  return memoriaDB;
}

function salvarDB(db) {
  memoriaDB = db;
  try {
    fs.writeFileSync(ARQUIVO_TMP, JSON.stringify(db, null, 2), "utf8");
  } catch (_) {

  }
}

function lerCorpoJSON(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === "string" && req.body.trim()) {
    return Promise.resolve(JSON.parse(req.body));
  }
  if (Buffer.isBuffer(req.body) && req.body.length > 0) {
    return Promise.resolve(JSON.parse(req.body.toString("utf8")));
  }

  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (erro) {
        reject(erro);
      }
    });
    req.on("error", reject);
  });
}

function gerarProximoId(itens) {
  const maiorId = itens.reduce((max, item) => {
    const num = Number(item.id);
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return String(maiorId + 1);
}

function extrairRota(req) {
  let colecao = req.query && req.query.colecao ? String(req.query.colecao) : "";
  let id = req.query && req.query.id ? String(req.query.id) : "";

  if (!colecao && req.url) {
    const caminho = req.url.split("?")[0].replace(/^\/api\/?/, "");
    const partes = caminho.split("/").filter(Boolean);
    if (partes[0] && partes[0] !== "index.js") {
      colecao = decodeURIComponent(partes[0]);
      if (partes[1]) id = decodeURIComponent(partes[1]);
    }
  }

  return { colecao, id };
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const { colecao, id } = extrairRota(req);

  if (!COLECOES_PERMITIDAS.has(colecao)) {
    return res.status(404).json({ erro: "Coleção não encontrada." });
  }

  const db = carregarDB();
  const lista = Array.isArray(db[colecao]) ? db[colecao] : [];

  try {
    if (req.method === "GET") {
      if (id) {
        const encontrado = lista.find(item => String(item.id) === String(id));
        if (!encontrado) {
          return res.status(404).json({ erro: "Registro não encontrado." });
        }
        return res.status(200).json(encontrado);
      }
      return res.status(200).json(lista);
    }

    if (req.method === "POST") {
      const corpo = await lerCorpoJSON(req);
      const novoItem = {
        ...corpo,
        id: corpo.id !== undefined && corpo.id !== null && String(corpo.id).trim() !== ""
          ? String(corpo.id)
          : gerarProximoId(lista)
      };
      lista.push(novoItem);
      db[colecao] = lista;
      salvarDB(db);
      return res.status(201).json(novoItem);
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      if (!id) {
        return res.status(400).json({ erro: "ID obrigatório para atualização." });
      }
      const indice = lista.findIndex(item => String(item.id) === String(id));
      if (indice === -1) {
        return res.status(404).json({ erro: "Registro não encontrado." });
      }
      const corpo = await lerCorpoJSON(req);
      const atualizado = req.method === "PATCH"
        ? { ...lista[indice], ...corpo, id: String(id) }
        : { ...corpo, id: String(id) };
      lista[indice] = atualizado;
      db[colecao] = lista;
      salvarDB(db);
      return res.status(200).json(atualizado);
    }

    if (req.method === "DELETE") {
      if (!id) {
        return res.status(400).json({ erro: "ID obrigatório para exclusão." });
      }
      const indice = lista.findIndex(item => String(item.id) === String(id));
      if (indice === -1) {
        return res.status(404).json({ erro: "Registro não encontrado." });
      }
      const [removido] = lista.splice(indice, 1);
      db[colecao] = lista;
      salvarDB(db);
      return res.status(200).json(removido);
    }

    return res.status(405).json({ erro: "Método HTTP não permitido." });
  } catch (erro) {
    return res.status(400).json({ erro: "Requisição inválida.", detalhe: erro.message });
  }
};

