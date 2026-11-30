"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { buscarPessoas, type PessoaBusca } from "@/lib/busca-pessoa";
import { contarReservasForaDoHorario } from "@/lib/fora-horario";
import { formatarData, hojeISO, LIMITE_RESERVAS_FORA_DO_HORARIO, textoCarnes, textoPagamento } from "@/lib/regras";

export type EstadoCantina = {
  erro?: string;
  ok?: boolean;
  mensagem?: string;
  nome?: string;
  matricula?: string;
  vinculo?: "ALUNO" | "SERVIDOR";
  carnes?: number | null;
} | null;

function respostaConsumo(
  nome: string,
  matricula: string,
  vinculo: "ALUNO" | "SERVIDOR",
  carnes?: number | null,
): EstadoCantina {
  const carne = carnes ? ` ${textoCarnes(carnes)}.` : "";
  return {
    ok: true,
    vinculo,
    nome,
    matricula,
    carnes: carnes ?? null,
    mensagem: `Consumo confirmado.${carne} ${textoPagamento(vinculo, carnes)}`,
  };
}

async function cardapioDeHoje() {
  return prisma.cardapio.findUnique({ where: { data: hojeISO() } });
}

export async function confirmarPorQrAction(token: string): Promise<EstadoCantina> {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  const qrToken = token.trim();
  if (!qrToken) return { erro: "QR inválido." };

  const reserva = await prisma.reserva.findUnique({
    where: { qrToken },
    include: { matricula: true, cardapio: true },
  });

  if (!reserva) {
    return { erro: "QR não encontrado." };
  }
  if (reserva.cardapio.data !== hojeISO()) {
    return {
      erro: `Este QR é da refeição de ${formatarData(reserva.cardapio.data)}. Só vale no dia da refeição.`,
    };
  }
  if (reserva.status === "CANCELADA") {
    return { erro: "Esta reserva foi cancelada." };
  }
  if (reserva.status === "CONSUMIDA") {
    return { erro: "Esta reserva já foi utilizada." };
  }

  await prisma.reserva.update({
    where: { id: reserva.id },
    data: {
      status: "CONSUMIDA",
      confirmadoEm: new Date(),
      confirmadoPorId: sessao.sub,
    },
  });

  revalidatePath("/cantina");
  return respostaConsumo(
    reserva.matricula.nome,
    reserva.matricula.matricula,
    reserva.matricula.vinculo,
    reserva.carnes,
  );
}

export async function confirmarPorMatriculaAction(
  matricula: string,
): Promise<EstadoCantina> {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  const registro = await prisma.matricula.findUnique({
    where: { matricula: matricula.trim() },
  });
  if (!registro) return { erro: "Matrícula não encontrada." };

  const cardapio = await cardapioDeHoje();
  if (!cardapio) return { erro: "Não há cardápio para hoje." };

  const reserva = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
      },
    },
  });

  if (!reserva || reserva.status === "CANCELADA") {
    return { erro: "Não há reserva ativa para confirmar." };
  }
  if (reserva.status === "CONSUMIDA") {
    return { erro: "Esta pessoa já foi confirmada hoje." };
  }

  await prisma.reserva.update({
    where: { id: reserva.id },
    data: {
      status: "CONSUMIDA",
      confirmadoEm: new Date(),
      confirmadoPorId: sessao.sub,
    },
  });

  revalidatePath("/cantina");
  revalidatePath("/cantina/buscar");
  return respostaConsumo(registro.nome, registro.matricula, registro.vinculo, reserva.carnes);
}

export async function sugerirPessoasAction(
  termo: string,
  vinculo?: "ALUNO" | "SERVIDOR",
): Promise<PessoaBusca[]> {
  await exigirSessao("CANTINA", "ADMIN");
  return buscarPessoas(termo, { vinculo, limite: 8 });
}

export async function atenderSemQrAction(matricula: string): Promise<EstadoCantina> {
  const registro = await prisma.matricula.findUnique({
    where: { matricula: matricula.trim() },
  });
  if (!registro) return { erro: "Matrícula não encontrada." };

  const cardapio = await cardapioDeHoje();
  if (!cardapio) return { erro: "Não há cardápio para hoje." };

  const reserva = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
      },
    },
  });

  if (!reserva || reserva.status === "CANCELADA") {
    return {
      ok: true,
      nome: registro.nome,
      matricula: registro.matricula,
      vinculo: registro.vinculo,
    };
  }
  if (reserva.status === "CONSUMIDA") {
    return {
      ok: true,
      nome: registro.nome,
      matricula: registro.matricula,
      vinculo: registro.vinculo,
      carnes: reserva.carnes,
      mensagem: "Esta pessoa já foi atendida hoje.",
    };
  }

  return confirmarPorMatriculaAction(registro.matricula);
}

export async function liberarAlunoAction(
  _prev: EstadoCantina,
  formData: FormData,
): Promise<EstadoCantina> {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  const matricula = String(formData.get("matricula") ?? "").trim();
  const registro = await prisma.matricula.findUnique({ where: { matricula } });
  if (!registro) return { erro: "Matrícula não encontrada na lista." };
  if (registro.vinculo !== "ALUNO") {
    return { erro: "Servidor sem reserva almoça por fora do aplicativo." };
  }
  if (registro.bloqueado) {
    return { erro: "Este aluno está bloqueado. Só o administrador desbloqueia." };
  }

  const cardapio = await cardapioDeHoje();
  if (!cardapio) return { erro: "Não há cardápio para hoje." };

  const reserva = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
      },
    },
  });
  if (reserva?.status === "RESERVADA" || reserva?.status === "CONSUMIDA") {
    return { erro: "Este aluno já tem reserva hoje. Confirme o consumo." };
  }

  await prisma.liberacao.upsert({
    where: {
      matriculaId_cardapioId: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
      },
    },
    create: {
      matriculaId: registro.id,
      cardapioId: cardapio.id,
      liberadoPorId: sessao.sub,
    },
    update: {},
  });

  const usadas = await contarReservasForaDoHorario(registro.id, registro.desbloqueadoEm);
  const proxima = Math.min(usadas + 1, LIMITE_RESERVAS_FORA_DO_HORARIO);

  revalidatePath("/cantina/buscar");
  revalidatePath("/aluno");
  return {
    ok: true,
    nome: registro.nome,
    matricula: registro.matricula,
    vinculo: registro.vinculo,
    mensagem: `${registro.nome} pode reservar a refeição de hoje no aplicativo. Será a reserva fora do horário ${proxima} de ${LIMITE_RESERVAS_FORA_DO_HORARIO}.`,
  };
}
