"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { buscarPessoas, pessoaPorNomeExato, type PessoaBusca } from "@/lib/busca-pessoa";
import { formatarData, hojeISO, novoQrToken, textoCarnes, textoPagamento } from "@/lib/regras";

export type EstadoCantina = {
  erro?: string;
  ok?: boolean;
  mensagem?: string;
  nome?: string;
  matricula?: string;
  vinculo?: "ALUNO" | "SERVIDOR";
  carnes?: number | null;
  precisaIncluir?: boolean;
} | null;

function respostaConsumo(
  nome: string,
  matricula: string,
  vinculo: "ALUNO" | "SERVIDOR",
  carnes?: number | null,
): EstadoCantina {
  const carne =
    vinculo === "SERVIDOR" && carnes ? ` ${textoCarnes(carnes)}.` : "";
  return {
    ok: true,
    vinculo,
    nome,
    matricula,
    carnes: vinculo === "SERVIDOR" ? carnes : null,
    mensagem: `Consumo confirmado.${carne} ${textoPagamento(vinculo)}`,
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
    return { erro: "Não há reserva ativa. Use a inclusão manual." };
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
      precisaIncluir: true,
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
      carnes: registro.vinculo === "SERVIDOR" ? reserva.carnes : null,
      mensagem: "Esta pessoa já foi atendida hoje.",
    };
  }

  return confirmarPorMatriculaAction(registro.matricula);
}

function motivoDoFormulario(formData: FormData) {
  const motivoOpcao = String(formData.get("motivoOpcao") ?? "").trim();
  const motivoOutro = String(formData.get("motivoOutro") ?? "").trim();
  const motivos = new Set(["Esqueceu de reservar", "QR não leu", "Autorizado pela cantina"]);
  if (motivoOpcao === "Outro") return motivoOutro;
  return motivos.has(motivoOpcao) ? motivoOpcao : "";
}

async function confirmarPessoaDaLista(
  matricula: string,
  motivo: string,
  sessaoId: string,
): Promise<EstadoCantina> {
  const registro = await prisma.matricula.findUnique({ where: { matricula } });
  if (!registro) return { erro: "Matrícula não encontrada na lista." };

  const cardapio = await cardapioDeHoje();
  if (!cardapio) return { erro: "Não há cardápio para hoje." };

  const existente = await prisma.reserva.findUnique({
    where: {
      matriculaId_cardapioId: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
      },
    },
  });

  if (existente?.status === "CONSUMIDA") {
    return { erro: "Esta pessoa já foi confirmada hoje." };
  }

  if (existente && existente.status === "RESERVADA") {
    await prisma.reserva.update({
      where: { id: existente.id },
      data: {
        status: "CONSUMIDA",
        confirmadoEm: new Date(),
        confirmadoPorId: sessaoId,
      },
    });
  } else if (existente) {
    await prisma.reserva.update({
      where: { id: existente.id },
      data: {
        status: "CONSUMIDA",
        origem: "MANUAL",
        motivoManual: motivo,
        qrToken: novoQrToken(),
        confirmadoEm: new Date(),
        confirmadoPorId: sessaoId,
      },
    });
  } else {
    await prisma.reserva.create({
      data: {
        matriculaId: registro.id,
        cardapioId: cardapio.id,
        qrToken: novoQrToken(),
        status: "CONSUMIDA",
        origem: "MANUAL",
        motivoManual: motivo,
        confirmadoEm: new Date(),
        confirmadoPorId: sessaoId,
      },
    });
  }

  revalidatePath("/cantina");
  revalidatePath("/cantina/buscar");
  return {
    ...respostaConsumo(registro.nome, registro.matricula, registro.vinculo, existente?.carnes),
    mensagem: `${registro.nome} foi incluída(o) e confirmada(o). ${textoPagamento(registro.vinculo)}`,
  };
}

export async function incluirPessoaNovaAction(
  _prev: EstadoCantina,
  formData: FormData,
): Promise<EstadoCantina> {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  const nome = String(formData.get("nome") ?? "").trim();
  const vinculo = String(formData.get("vinculo") ?? "") === "SERVIDOR" ? "SERVIDOR" : "ALUNO";
  const motivo = motivoDoFormulario(formData);
  const matriculaExistente = String(formData.get("matriculaExistente") ?? "").trim();

  if (!nome) return { erro: "Informe o nome da pessoa." };
  if (!motivo) {
    return {
      erro:
        String(formData.get("motivoOpcao") ?? "") === "Outro"
          ? "Escreva o motivo em Outro."
          : "Escolha o motivo da inclusão.",
    };
  }

  const cardapio = await cardapioDeHoje();
  if (!cardapio) return { erro: "Não há cardápio para hoje." };

  const escolhida = matriculaExistente
    ? await prisma.matricula.findUnique({ where: { matricula: matriculaExistente } })
    : null;
  if (escolhida) {
    return confirmarPessoaDaLista(escolhida.matricula, motivo, sessao.sub);
  }

  const exato = await pessoaPorNomeExato(nome, vinculo);
  if (exato.varias) {
    return { erro: "Há mais de uma pessoa com esse nome. Escolha o nome na lista." };
  }
  if (exato.unica) {
    return confirmarPessoaDaLista(exato.unica.matricula, motivo, sessao.sub);
  }

  const codigo = `visita-${crypto.randomUUID().slice(0, 8)}`;
  const registro = await prisma.matricula.create({
    data: {
      matricula: codigo,
      nome,
      email: `${codigo}@cantina.local`,
      vinculo,
      ativa: true,
    },
  });

  await prisma.reserva.create({
    data: {
      matriculaId: registro.id,
      cardapioId: cardapio.id,
      qrToken: novoQrToken(),
      status: "CONSUMIDA",
      origem: "MANUAL",
      motivoManual: motivo,
      confirmadoEm: new Date(),
      confirmadoPorId: sessao.sub,
    },
  });

  revalidatePath("/cantina");
  revalidatePath("/admin/matriculas");
  return {
    ...respostaConsumo(registro.nome, registro.matricula, registro.vinculo),
    mensagem: `${registro.nome} entrou agora e foi confirmada(o). ${textoPagamento(registro.vinculo)}`,
  };
}

export async function inclusaoManualAction(
  _prev: EstadoCantina,
  formData: FormData,
): Promise<EstadoCantina> {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  const matricula = String(formData.get("matricula") ?? "").trim();
  const motivo = motivoDoFormulario(formData);
  const motivoOpcao = String(formData.get("motivoOpcao") ?? "").trim();

  if (!matricula || !motivo) {
    return {
      erro:
        motivoOpcao === "Outro"
          ? "Escreva o motivo em Outro."
          : "Escolha o motivo da inclusão.",
    };
  }

  return confirmarPessoaDaLista(matricula, motivo, sessao.sub);
}
