import Papa from "papaparse";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { hojeISO, rotuloStatus, textoOrigem } from "@/lib/regras";

export async function GET(req: NextRequest) {
  await exigirSessao("ADMIN");
  const hoje = hojeISO();
  const inicio = req.nextUrl.searchParams.get("de") || hoje;
  const fim = req.nextUrl.searchParams.get("ate") || hoje;

  const cardapios = await prisma.cardapio.findMany({
    where: { data: { gte: inicio, lte: fim } },
    include: { reservas: { include: { matricula: true } } },
    orderBy: { data: "asc" },
  });

  const linhas = cardapios.flatMap((cardapio) =>
    cardapio.reservas.map((reserva) => ({
      data: cardapio.data,
      matricula: reserva.matricula.matricula,
      nome: reserva.matricula.nome,
      vinculo: reserva.matricula.vinculo === "SERVIDOR" ? "Servidor" : "Aluno",
      pagamento:
        reserva.matricula.vinculo === "SERVIDOR"
          ? "Na hora"
          : reserva.carnes === 2
            ? "Já pago · 2ª carne"
            : "Já pago",
      carnes: reserva.carnes ? String(reserva.carnes) : "",
      status: rotuloStatus(reserva.status, cardapio.data),
      origem: textoOrigem(reserva.origem, reserva.foraDoHorario),
      motivo: reserva.motivoManual ?? "",
    })),
  );

  const csv = Papa.unparse(linhas, {
    columns: ["data", "matricula", "nome", "vinculo", "pagamento", "carnes", "status", "origem", "motivo"],
  });

  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cantina-${inicio}-a-${fim}.csv"`,
    },
  });
}
