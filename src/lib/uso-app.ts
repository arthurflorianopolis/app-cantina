import type { Papel, Vinculo } from "@prisma/client";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { ZONA } from "@/lib/regras";

const MINUTO = 60_000;
const JANELA_AGORA = 3 * MINUTO;

export const GRUPOS_USO = ["Aluno", "Servidor", "Cantina", "Administração"] as const;
export type GrupoUso = (typeof GRUPOS_USO)[number];

export type LinhaUso = {
  rotulo: GrupoUso;
  acessaram: number;
  utilizaram: number;
  agora: number;
};

export type ResumoUso = {
  acessaram: number;
  utilizaram: number;
  agora: number;
  tabela: LinhaUso[];
  equipeAgora: { nome: string; papel: "Cantina" | "Administração" }[];
};

function inicioDoDia() {
  return DateTime.now().setZone(ZONA).startOf("day").toJSDate();
}

function grupoDe(papel: Papel, vinculo: Vinculo): GrupoUso {
  if (papel === "CANTINA") return "Cantina";
  if (papel === "ADMIN") return "Administração";
  return vinculo === "SERVIDOR" ? "Servidor" : "Aluno";
}

function contagens(valores: GrupoUso[]) {
  const mapa = new Map<GrupoUso, number>(GRUPOS_USO.map((rotulo) => [rotulo, 0]));
  for (const valor of valores) mapa.set(valor, (mapa.get(valor) ?? 0) + 1);
  return mapa;
}

function linhas(
  acessaram: Map<GrupoUso, number>,
  utilizaram: Map<GrupoUso, number>,
  agora: Map<GrupoUso, number>,
): LinhaUso[] {
  return GRUPOS_USO.map((rotulo) => ({
    rotulo,
    acessaram: acessaram.get(rotulo) ?? 0,
    utilizaram: utilizaram.get(rotulo) ?? 0,
    agora: agora.get(rotulo) ?? 0,
  }));
}

export async function registrarEntrada(usuarioId: string, papel: Papel) {
  const vistoEm = new Date();
  await prisma.$transaction([
    prisma.acesso.create({ data: { usuarioId, papel, em: vistoEm } }),
    prisma.presenca.upsert({
      where: { usuarioId },
      create: { usuarioId, papel, vistoEm },
      update: { papel, vistoEm },
    }),
  ]);
}

export async function marcarPresenca(usuarioId: string, papel: Papel) {
  const existe = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true },
  });
  if (!existe) return;

  const vistoEm = new Date();
  const presenca = await prisma.presenca.findUnique({ where: { usuarioId } });
  if (presenca && vistoEm.getTime() - presenca.vistoEm.getTime() < MINUTO) return;

  await prisma.presenca.upsert({
    where: { usuarioId },
    create: { usuarioId, papel, vistoEm },
    update: { papel, vistoEm },
  });

  const jaEntrouHoje = await prisma.acesso.findFirst({
    where: { usuarioId, em: { gte: inicioDoDia() } },
    select: { id: true },
  });
  if (!jaEntrouHoje) {
    await prisma.acesso.create({ data: { usuarioId, papel, em: vistoEm } });
  }
}

export async function resumoUsoApp(): Promise<ResumoUso> {
  const inicio = inicioDoDia();
  const limiteAgora = new Date(Date.now() - JANELA_AGORA);

  const [acessos, presencas, reservasApp, confirmacoes] = await Promise.all([
    prisma.acesso.findMany({
      where: { em: { gte: inicio } },
      select: { usuarioId: true, papel: true, usuario: { select: { vinculo: true } } },
    }),
    prisma.presenca.findMany({
      where: { vistoEm: { gte: limiteAgora } },
      select: {
        papel: true,
        usuario: { select: { nome: true, vinculo: true } },
      },
    }),
    prisma.reserva.findMany({
      where: {
        origem: "APP",
        OR: [
          { createdAt: { gte: inicio } },
          { updatedAt: { gte: inicio }, status: { not: "CONSUMIDA" } },
        ],
      },
      select: { matriculaId: true, matricula: { select: { vinculo: true } } },
    }),
    prisma.reserva.findMany({
      where: { confirmadoEm: { gte: inicio }, confirmadoPorId: { not: null } },
      select: { confirmadoPorId: true, confirmadoPor: { select: { papel: true } } },
    }),
  ]);

  const pessoasAcesso = new Map<string, GrupoUso>();
  for (const acesso of acessos) {
    if (!pessoasAcesso.has(acesso.usuarioId)) {
      pessoasAcesso.set(acesso.usuarioId, grupoDe(acesso.papel, acesso.usuario.vinculo));
    }
  }

  const pessoasUso = new Map<string, GrupoUso>();
  for (const reserva of reservasApp) {
    const grupo = reserva.matricula.vinculo === "SERVIDOR" ? "Servidor" : "Aluno";
    pessoasUso.set(`matricula:${reserva.matriculaId}`, grupo);
  }
  for (const confirmacao of confirmacoes) {
    if (!confirmacao.confirmadoPorId || !confirmacao.confirmadoPor) continue;
    pessoasUso.set(
      `usuario:${confirmacao.confirmadoPorId}`,
      grupoDe(confirmacao.confirmadoPor.papel, "ALUNO"),
    );
  }

  const pessoasAgora = presencas.map((item) => ({
    grupo: grupoDe(item.papel, item.usuario.vinculo),
    nome: item.usuario.nome,
    papel: item.papel,
  }));

  const tabela = linhas(
    contagens([...pessoasAcesso.values()]),
    contagens([...pessoasUso.values()]),
    contagens(pessoasAgora.map((item) => item.grupo)),
  );

  const equipeAgora = pessoasAgora
    .filter((item) => item.papel === "CANTINA" || item.papel === "ADMIN")
    .map((item) => ({
      nome: item.nome,
      papel: item.papel === "CANTINA" ? ("Cantina" as const) : ("Administração" as const),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return {
    acessaram: pessoasAcesso.size,
    utilizaram: pessoasUso.size,
    agora: pessoasAgora.length,
    tabela,
    equipeAgora,
  };
}
