"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { amanhaISO, novoQrToken, podeReservar } from "@/lib/regras";
import { garantirMatriculaServidor } from "@/lib/servidor";

export type EstadoReserva = { erro: string } | { ok: true } | null;

function carnesEscolhidas(formData: FormData, servidor: boolean): number | { erro: string } {
  if (!servidor) return formData.get("carnes") === "2" ? 2 : 1;
  const valor = Number(formData.get("carnes"));
  if (valor !== 1 && valor !== 2) {
    return { erro: "Escolha se quer uma ou duas carnes." };
  }
  return valor;
}

export async function reservarHojeAction(
  dataRefeicao: string | undefined,
  formData: FormData,
): Promise<EstadoReserva> {
  const sessao = await exigirSessao("ALUNO");
  let usuario = await prisma.usuario.findUnique({
    where: { id: sessao.sub },
    include: { matricula: true },
  });
  if (!usuario) {
    return { erro: "Sua conta não está na lista de matrículas ativas." };
  }
  if (!usuario.matricula && usuario.vinculo === "SERVIDOR") {
    const registro = await garantirMatriculaServidor(usuario.email, usuario.nome);
    usuario = await prisma.usuario.update({
      where: { id: usuario.id },
      data: { matriculaId: registro.id },
      include: { matricula: true },
    });
  }
  if (!usuario.matricula) {
    return { erro: "Sua conta não está na lista de matrículas ativas." };
  }

  const data = amanhaISO();
  if (dataRefeicao && dataRefeicao !== data) {
    return { erro: "Só é possível reservar o cardápio de amanhã." };
  }
  if (!podeReservar(data)) {
    return { erro: "O prazo de reserva encerrou às 22h." };
  }

  const cardapio = await prisma.cardapio.findUnique({ where: { data } });
  if (!cardapio) {
    return { erro: "O cardápio ainda não foi publicado." };
  }

  const existente = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: usuario.matricula.id,
        cardapioId: cardapio.id,
      },
    },
  });

  if (existente?.status === "RESERVADA" || existente?.status === "CONSUMIDA") {
    return { erro: "Você já tem reserva para este dia." };
  }

  const servidor = usuario.matricula.vinculo === "SERVIDOR";
  const carnes = carnesEscolhidas(formData, servidor);
  if (typeof carnes === "object") return carnes;

  if (existente) {
    await prisma.reserva.update({
      where: { id: existente.id },
      data: {
        status: "RESERVADA",
        origem: "APP",
        carnes,
        qrToken: novoQrToken(),
        motivoManual: null,
        confirmadoEm: null,
        confirmadoPorId: null,
      },
    });
  } else {
    await prisma.reserva.create({
      data: {
        matriculaId: usuario.matricula.id,
        cardapioId: cardapio.id,
        qrToken: novoQrToken(),
        status: "RESERVADA",
        carnes,
        origem: "APP",
      },
    });
  }

  revalidatePath("/aluno");
  revalidatePath("/cantina");
  redirect(`/aluno/comprovante/${data}`);
}

export async function cancelarReservaAction(data: string): Promise<EstadoReserva> {
  const sessao = await exigirSessao("ALUNO");
  const usuario = await prisma.usuario.findUnique({
    where: { id: sessao.sub },
    include: { matricula: true },
  });
  if (!usuario?.matricula) {
    return { erro: "Sua conta não está ligada a uma matrícula." };
  }
  if (!podeReservar(data)) {
    return { erro: "Não é mais possível cancelar esta reserva." };
  }

  const cardapio = await prisma.cardapio.findUnique({ where: { data } });
  if (!cardapio) return { erro: "Reserva não encontrada." };

  const reserva = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: usuario.matricula.id,
        cardapioId: cardapio.id,
      },
    },
  });

  if (!reserva || reserva.status !== "RESERVADA") {
    return { erro: "Não há reserva ativa para cancelar." };
  }

  await prisma.reserva.update({
    where: { id: reserva.id },
    data: { status: "CANCELADA" },
  });

  revalidatePath("/aluno");
  redirect("/aluno");
}
