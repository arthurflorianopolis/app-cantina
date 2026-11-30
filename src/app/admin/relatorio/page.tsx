import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { formatarDataCurta, hojeISO, rotuloStatus, textoOrigem } from "@/lib/regras";
import { Card, PageShell } from "@/components/ui";
import { GraficoDias, GraficoVinculo } from "@/components/grafico-vinculo";

export default async function RelatorioPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  await exigirSessao("ADMIN");
  const hoje = hojeISO();
  const { de, ate } = await searchParams;
  const inicio = de || hoje;
  const fim = ate || hoje;

  const cardapios = await prisma.cardapio.findMany({
    where: { data: { gte: inicio, lte: fim } },
    include: {
      reservas: { include: { matricula: true } },
    },
    orderBy: { data: "asc" },
  });

  const linhas = cardapios.flatMap((cardapio) =>
    cardapio.reservas.map((reserva) => ({
      data: cardapio.data,
      nome: reserva.matricula.nome,
      matricula: reserva.matricula.matricula,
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
    })),
  );

  const ativas = linhas.filter((l) => l.status !== "Cancelada");
  const previstos = ativas.length;
  const consumidas = linhas.filter((l) => l.status === "Consumida").length;
  const alunosPrevistos = ativas.filter((l) => l.vinculo === "Aluno").length;
  const servidoresPrevistos = ativas.filter((l) => l.vinculo === "Servidor").length;
  const alunosConsumidos = linhas.filter((l) => l.status === "Consumida" && l.vinculo === "Aluno").length;
  const servidoresConsumidos = linhas.filter(
    (l) => l.status === "Consumida" && l.vinculo === "Servidor",
  ).length;
  const porDia = new Map<string, { alunos: number; servidores: number }>();
  for (const linha of ativas) {
    const atual = porDia.get(linha.data) ?? { alunos: 0, servidores: 0 };
    if (linha.vinculo === "Servidor") atual.servidores += 1;
    else atual.alunos += 1;
    porDia.set(linha.data, atual);
  }
  const dias = [...porDia.entries()].map(([data, contagem]) => ({
    rotulo: formatarDataCurta(data),
    ...contagem,
  }));
  const faltas = linhas.filter((l) => l.status === "Não compareceu").length;
  const foraDoHorario = linhas.filter((l) => l.origem === "Fora do horário").length;

  return (
    <PageShell titulo="Relatório" descricao="Reservas, consumo, faltas e reservas fora do horário.">
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          De
          <input
            type="date"
            name="de"
            defaultValue={inicio}
            className="mt-1 block rounded-xl border border-zinc-300 px-3 py-2"
          />
        </label>
        <label className="text-sm">
          Até
          <input
            type="date"
            name="ate"
            defaultValue={fim}
            className="mt-1 block rounded-xl border border-zinc-300 px-3 py-2"
          />
        </label>
        <button className="rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white">
          Filtrar
        </button>
        <a
          href={`/api/admin/relatorio?de=${inicio}&ate=${fim}`}
          className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold"
        >
          Exportar CSV
        </a>
      </form>

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <Card>
          <p className="text-sm text-zinc-500">Previstas</p>
          <p className="text-2xl font-semibold text-ifsc">{previstos}</p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Consumidas</p>
          <p className="text-2xl font-semibold text-ifsc">{consumidas}</p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Faltas</p>
          <p className="text-2xl font-semibold text-ifsc">{faltas}</p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Fora do horário</p>
          <p className="text-2xl font-semibold text-ifsc">{foraDoHorario}</p>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <GraficoVinculo titulo="Previstos no período" alunos={alunosPrevistos} servidores={servidoresPrevistos} />
        <GraficoVinculo titulo="Consumidos no período" alunos={alunosConsumidos} servidores={servidoresConsumidos} />
      </div>

      {dias.length > 0 ? (
        <Card className="mb-6">
          <h2 className="font-semibold">Por dia</h2>
          <p className="mt-1 text-sm text-zinc-500">Verde é aluno. Amarelo é servidor.</p>
          <div className="mt-4">
            <GraficoDias dias={dias} />
          </div>
        </Card>
      ) : null}

      <Card>
        {linhas.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum registro no período.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-zinc-500">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Matrícula</th>
                  <th className="py-2 pr-3">Nome</th>
                  <th className="py-2 pr-3">Vínculo</th>
                  <th className="py-2 pr-3">Pagamento</th>
                  <th className="py-2 pr-3">Carnes</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Origem</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha, i) => (
                  <tr key={`${linha.matricula}-${linha.data}-${i}`} className="border-b border-zinc-100">
                    <td className="py-2 pr-3">{formatarDataCurta(linha.data)}</td>
                    <td className="py-2 pr-3 font-mono">{linha.matricula}</td>
                    <td className="py-2 pr-3">{linha.nome}</td>
                    <td className="py-2 pr-3">{linha.vinculo}</td>
                    <td className="py-2 pr-3">{linha.pagamento}</td>
                    <td className="py-2 pr-3">{linha.carnes}</td>
                    <td className="py-2 pr-3">{linha.status}</td>
                    <td className="py-2">{linha.origem}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </PageShell>
  );
}
