import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { amanhaISO, dataSimuladaISO, formatarData, hojeISO, modoTeste, textoCarnes } from "@/lib/regras";
import { Card, PageShell } from "@/components/ui";
import { RelogioTeste } from "@/components/cantina/relogio-teste";
import { contarVinculo, GraficoVinculo } from "@/components/grafico-vinculo";

export const dynamic = "force-dynamic";

export default async function CantinaPainel() {
  await exigirSessao("CANTINA", "ADMIN");
  const hoje = hojeISO();
  const amanha = amanhaISO();
  const includeReservas = {
    reservas: {
      include: { matricula: true },
      orderBy: { createdAt: "asc" as const },
    },
  };
  const [cardapioHoje, cardapioAmanha] = await Promise.all([
    prisma.cardapio.findUnique({
      where: { data: hoje },
      include: includeReservas,
    }),
    prisma.cardapio.findUnique({
      where: { data: amanha },
      include: includeReservas,
    }),
  ]);

  const reservasAmanha =
    cardapioAmanha?.reservas.filter((r) => r.status !== "CANCELADA") ?? [];
  const reservasHoje = [
    ...(cardapioHoje?.reservas.filter((r) => r.status !== "CANCELADA") ?? []),
  ].sort((a, b) => {
    const faltaA = a.status === "RESERVADA" ? 0 : 1;
    const faltaB = b.status === "RESERVADA" ? 0 : 1;
    if (faltaA !== faltaB) return faltaA - faltaB;
    return a.matricula.nome.localeCompare(b.matricula.nome, "pt-BR");
  });
  const previstosHoje = reservasHoje.length;
  const servidas = reservasHoje.filter((r) => r.status === "CONSUMIDA");
  const foraDoHorario = reservasHoje.filter((r) => r.foraDoHorario);
  const faltamHoje = reservasHoje.filter((r) => r.status === "RESERVADA").length;
  const amanhaPorVinculo = contarVinculo(reservasAmanha.map((r) => r.matricula));
  const hojePorVinculo = contarVinculo(reservasHoje.map((r) => r.matricula));
  const servidosPorVinculo = contarVinculo(servidas.map((r) => r.matricula));

  return (
    <PageShell
      titulo="Painel da cantina"
      descricao={`${formatarData(hoje)}. Cardápio só nos dias em que a cantina publicar.`}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-zinc-500">Previstos amanhã</p>
          <p className="mt-1 text-3xl font-semibold text-ifsc">{reservasAmanha.length}</p>
          <p className="text-xs text-zinc-500">
            {amanhaPorVinculo.alunos} alunos · {amanhaPorVinculo.servidores} servidores
          </p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Previstos hoje</p>
          <p className="mt-1 text-3xl font-semibold text-ifsc">{previstosHoje}</p>
          <p className="text-xs text-zinc-500">
            {hojePorVinculo.alunos} alunos · {hojePorVinculo.servidores} servidores
          </p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Já servidos hoje</p>
          <p className="mt-1 text-3xl font-semibold text-ifsc">{servidas.length}</p>
          <p className="text-xs text-zinc-500">
            {servidosPorVinculo.alunos} alunos · {servidosPorVinculo.servidores} servidores
            {foraDoHorario.length > 0 ? ` · ${foraDoHorario.length} fora do horário` : ""}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Faltam hoje</p>
          <p className="mt-1 text-3xl font-semibold text-ifsc">{faltamHoje}</p>
          <p className="text-xs text-zinc-500">ainda não passaram no QR</p>
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/cantina/escanear"
          className="rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white"
        >
          Escanear QR
        </Link>
        <Link
          href="/cantina/buscar"
          className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold"
        >
          Atender sem QR
        </Link>
        <Link
          href="/cantina/cardapio"
          className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold"
        >
          Cardápio de amanhã
        </Link>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <GraficoVinculo
          titulo="Amanhã, por vínculo"
          alunos={amanhaPorVinculo.alunos}
          servidores={amanhaPorVinculo.servidores}
        />
        <GraficoVinculo
          titulo="Servidos hoje, por vínculo"
          alunos={servidosPorVinculo.alunos}
          servidores={servidosPorVinculo.servidores}
        />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Sendo servido hoje</h2>
          <p className="text-sm capitalize text-zinc-500">{formatarData(hoje)}</p>
          {cardapioHoje ? (
            <p className="mt-2 text-sm text-zinc-700">{cardapioHoje.descricao}</p>
          ) : (
            <p className="mt-2 text-sm text-zinc-500">Hoje não há refeição.</p>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Cardápio de amanhã</h2>
          <p className="text-sm capitalize text-zinc-500">{formatarData(amanha)}</p>
          {cardapioAmanha ? (
            <>
              <p className="mt-2 text-sm text-zinc-700">{cardapioAmanha.descricao}</p>
              <p className="mt-2 text-lg font-semibold text-ifsc">
                {reservasAmanha.length} reserva(s)
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-zinc-500">
              Sem refeição amanhã. Publique só se for servir.
            </p>
          )}
          <Link
            href="/cantina/cardapio"
            className="mt-4 inline-flex text-sm font-semibold text-ifsc"
          >
            {cardapioAmanha ? "Alterar o de amanhã" : "Publicar o de amanhã"}
          </Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Reservas de amanhã</h2>
              <p className="text-xs text-zinc-500">A cozinha usa esta lista para se preparar.</p>
            </div>
            <Link href="/cantina/imprimir" className="shrink-0 text-sm font-semibold text-ifsc">
              Imprimir
            </Link>
          </div>
          {reservasAmanha.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">Ninguém reservou a refeição de amanhã.</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {reservasAmanha.map((reserva) => (
                <li key={reserva.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{reserva.matricula.nome}</span>
                  <span className="flex items-center gap-2 text-right text-zinc-500">
                    {reserva.matricula.vinculo === "SERVIDOR"
                      ? "Servidor · pagar agora"
                      : reserva.carnes === 2
                        ? "Aluno · pago, cobrar 2ª"
                        : "Aluno · pago"}
                    {reserva.carnes ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          reserva.matricula.vinculo === "SERVIDOR" || reserva.carnes === 2
                            ? "bg-amber-100 text-amber-950"
                            : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {textoCarnes(reserva.carnes)}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Reservas de hoje</h2>
              <p className="text-xs text-zinc-500">Quem ainda não almoçou aparece primeiro.</p>
            </div>
            <Link href="/cantina/imprimir" className="shrink-0 text-sm font-semibold text-ifsc">
              Imprimir
            </Link>
          </div>
          {reservasHoje.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">Ninguém reservou esta refeição.</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {reservasHoje.map((reserva) => (
                <li key={reserva.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{reserva.matricula.nome}</span>
                  <span className="flex items-center gap-2 text-right text-zinc-500">
                    {reserva.matricula.vinculo === "SERVIDOR"
                      ? "Servidor"
                      : reserva.carnes === 2
                        ? "Aluno · cobrar 2ª"
                        : "Aluno"}
                    {reserva.carnes ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          reserva.matricula.vinculo === "SERVIDOR" || reserva.carnes === 2
                            ? "bg-amber-100 text-amber-950"
                            : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {textoCarnes(reserva.carnes)}
                      </span>
                    ) : null}
                    <span>{reserva.status === "CONSUMIDA" ? "Servido" : "Aguardando"}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {modoTeste() ? (
        <div className="mt-6">
          <RelogioTeste hoje={formatarData(hoje)} simulado={Boolean(dataSimuladaISO())} />
        </div>
      ) : null}
    </PageShell>
  );
}
