import { prisma } from "@/lib/prisma";
import { amanhaISO, hojeISO } from "@/lib/regras";

export type LinhaReserva = {
  nome: string;
  matricula: string;
  vinculo: "ALUNO" | "SERVIDOR";
  carnes: number | null;
};

export type ListaDia = {
  data: string;
  rotulo: "Hoje" | "Amanhã";
  cardapio: string | null;
  reservas: LinhaReserva[];
};

async function listaDoDia(data: string, rotulo: "Hoje" | "Amanhã"): Promise<ListaDia> {
  const cardapio = await prisma.cardapio.findUnique({
    where: { data },
    include: { reservas: { include: { matricula: true } } },
  });
  const reservas = (cardapio?.reservas ?? [])
    .filter((reserva) => reserva.status !== "CANCELADA")
    .map((reserva) => ({
      nome: reserva.matricula.nome,
      matricula: reserva.matricula.matricula,
      vinculo: reserva.matricula.vinculo,
      carnes: reserva.carnes,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return {
    data,
    rotulo,
    cardapio: cardapio?.descricao ?? null,
    reservas,
  };
}

export async function listasImpressao() {
  const [hoje, amanha] = await Promise.all([
    listaDoDia(hojeISO(), "Hoje"),
    listaDoDia(amanhaISO(), "Amanhã"),
  ]);
  return { hoje, amanha };
}

function celula(valor: string) {
  return `"${valor.replaceAll('"', '""')}"`;
}

export function csvReservas(listas: ListaDia[]) {
  const cabecalho = ["Refeição", "Data", "Cardápio", "Nome", "Matrícula", "Vínculo", "Pagamento", "Carnes"];
  const linhas = [cabecalho.map(celula).join(";")];
  for (const lista of listas) {
    for (const reserva of lista.reservas) {
      linhas.push(
        [
          lista.rotulo,
          lista.data,
          lista.cardapio ?? "",
          reserva.nome,
          reserva.matricula,
          reserva.vinculo === "SERVIDOR" ? "Servidor" : "Aluno",
          reserva.vinculo === "SERVIDOR"
            ? "Pagar na hora"
            : reserva.carnes === 2
              ? "Já pago · cobrar 2ª carne"
              : "Já pago",
          reserva.carnes ? String(reserva.carnes) : "",
        ]
          .map(celula)
          .join(";"),
      );
    }
  }
  return linhas.join("\r\n");
}
