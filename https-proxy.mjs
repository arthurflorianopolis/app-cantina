import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";

const destino = { hostname: "127.0.0.1", port: 3000 };
const nomePublico = "cantina.saocarlos.ifsc.edu.br";
const acmeDir = process.env.ACME_DIR || "/acme";
const cert = fs.readFileSync(process.env.TLS_CERT || "/data/tls.crt");
const key = fs.readFileSync(process.env.TLS_KEY || "/data/tls.key");

function nomeSeguro(pedido) {
  const host = String(pedido.headers.host || nomePublico).replace(/:\d+$/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host === "localhost") return nomePublico;
  return host;
}

function encaminhar(proto) {
  return (pedido, resposta) => {
    const hostPublico = String(pedido.headers.host || "172.16.110.6").replace(/:\d+$/, "");
    const headers = {
      ...pedido.headers,
      host: hostPublico,
      "x-forwarded-host": hostPublico,
      "x-forwarded-proto": proto,
      "x-forwarded-for": pedido.socket.remoteAddress || "",
    };
    delete headers.connection;

    const proxy = http.request(
      {
        ...destino,
        path: pedido.url,
        method: pedido.method,
        headers,
      },
      (volta) => {
        const headers = { ...volta.headers };
        if (proto === "https") headers["strict-transport-security"] = "max-age=15552000";
        resposta.writeHead(volta.statusCode || 502, headers);
        volta.pipe(resposta);
      },
    );
    proxy.on("error", () => {
      if (!resposta.headersSent) resposta.writeHead(502);
      resposta.end("Serviço iniciando, tente de novo.");
    });
    pedido.pipe(proxy);
  };
}

function servirAcme(pedido, resposta) {
  const caminho = (pedido.url || "/").split("?")[0];
  const prefixo = "/.well-known/acme-challenge/";
  if (!caminho.startsWith(prefixo)) return false;
  const token = caminho.slice(prefixo.length);
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(token)) {
    resposta.writeHead(404);
    resposta.end();
    return true;
  }
  const arquivo = path.join(acmeDir, ".well-known", "acme-challenge", token);
  fs.readFile(arquivo, (erro, dados) => {
    if (erro || resposta.headersSent) {
      if (!resposta.headersSent) resposta.writeHead(404);
      resposta.end();
      return;
    }
    resposta.writeHead(200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Length": dados.length,
    });
    resposta.end(dados);
  });
  return true;
}

function redirecionarHttps(pedido, resposta) {
  const caminho = pedido.url || "/";
  if (servirAcme(pedido, resposta)) return;
  resposta.writeHead(308, {
    Location: `https://${nomeSeguro(pedido)}${caminho}`,
    "Cache-Control": "no-store",
  });
  resposta.end();
}

http.createServer(redirecionarHttps).listen(80, "0.0.0.0");
https.createServer({ key, cert }, encaminhar("https")).listen(443, "0.0.0.0");
