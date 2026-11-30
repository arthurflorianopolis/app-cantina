import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { buscarPessoas } from "@/lib/busca-pessoa";
import { contarReservasForaDoHorario } from "@/lib/fora-horario";
import { hojeISO, LIMITE_RESERVAS_FORA_DO_HORARIO, textoCarnes } from "@/lib/regras";
import { Card, PageShell, SeloPagamento } from "@/components/ui";
import { AtenderPessoa, BuscaSemQr } from "@/components/cantina/busca-nome";
import { BotaoConfirmar, FormLiberar } from "@/components/cantina/forms";

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; matricula?: string }>;
}) {
  await exigirSessao("CANTINA", "ADMIN");
  const { q, matricula } = await searchParams;
  const termo = (q ?? "").trim();
  const matriculaExata = (matricula ?? "").trim();

  const pessoa = matriculaExata
    ? await prisma.matricula.findUnique({ where: { matricula: matriculaExata } })
    : null;
  const varias = !pessoa && termo.length >= 2 ? await buscarPessoas(termo, { limite: 12 }) : [];

  const cardapio = await prisma.cardapio.findUnique({ where: { data: hojeISO() } });
  const reserva =
    pessoa && cardapio
      ? await prisma.reserva.findUnique({
          where: {
            matriculaId_cardapioId: {
              matriculaId: pessoa.id,
              cardapioId: cardapio.id,
            },
          },
        })
      : null;
  const liberacao =
    pessoa && cardapio
      ? await prisma.liberacao.findUnique({
          where: {
            matriculaId_cardapioId: {
              matriculaId: pessoa.id,
              cardapioId: cardapio.id,
            },
          },
        })
      : null;
  const usadas =
    pessoa?.vinculo === "ALUNO"
      ? await contarReservasForaDoHorario(pessoa.id, pessoa.desbloqueadoEm)
      : 0;

  const semReserva = !reserva || reserva.status === "CANCELADA";

  return (
    <PageShell
      titulo="Atender sem QR"
      descricao="Procure quem já reservou para confirmar. Aluno sem reserva só pode ser liberado para reservar no aplicativo."
    >
      <BuscaSemQr inicial={termo} />

      {!termo ? (
        <Card>
          <p className="text-sm text-zinc-600">
            Comece a digitar o nome. Quem já reservou é confirmado aqui. Aluno sem reserva recebe
            só a liberação. Servidor sem reserva almoça por fora do aplicativo.
          </p>
        </Card>
      ) : null}

      {termo && !pessoa && varias.length > 0 ? (
        <Card className="mx-auto mb-6 max-w-lg">
          <h2 className="font-semibold">Encontrados na lista</h2>
          <ul className="mt-3 divide-y divide-zinc-100">
            {varias.map((item) => (
              <li key={item.matricula} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="block text-sm font-medium">{item.nome}</span>
                  <span className="text-xs text-zinc-500">
                    {item.vinculo === "SERVIDOR" ? "Servidor" : "Aluno"} · {item.matricula}
                  </span>
                </span>
                <AtenderPessoa matricula={item.matricula}>Atender</AtenderPessoa>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {termo && !pessoa && varias.length === 0 ? (
        <Card className="mx-auto mb-6 max-w-lg">
          <h2 className="font-semibold">Não está na lista</h2>
          <p className="mt-1 text-sm text-zinc-600">
            “{termo}” não foi encontrado. A cantina não cadastra pessoa na hora.
          </p>
        </Card>
      ) : null}

      {pessoa ? (
        <Card className="mx-auto max-w-lg">
          <h2 className="font-semibold">{pessoa.nome}</h2>
          <p className="text-sm text-zinc-600">Matrícula {pessoa.matricula}</p>
          <div className="mt-3">
            <SeloPagamento vinculo={pessoa.vinculo} carnes={reserva?.carnes} />
          </div>
          {pessoa.vinculo === "ALUNO" ? (
            <p className="mt-3 text-sm text-zinc-600">
              Reservas fora do horário: {usadas} de {LIMITE_RESERVAS_FORA_DO_HORARIO}.
              {pessoa.bloqueado ? " Conta bloqueada." : ""}
            </p>
          ) : null}

          {reserva?.status === "CONSUMIDA" ? (
            <p className="mt-4 text-sm font-medium text-ifsc">
              Esta pessoa já foi atendida hoje.
              {reserva.carnes
                ? ` ${textoCarnes(reserva.carnes)}${
                    pessoa.vinculo === "ALUNO" && reserva.carnes === 2 ? ". Cobrar a segunda carne." : "."
                  }`
                : ""}
            </p>
          ) : reserva?.status === "RESERVADA" ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-zinc-700">
                {reserva.carnes
                  ? `Já tinha reserva, com ${textoCarnes(reserva.carnes).toLowerCase()}${
                      pessoa.vinculo === "ALUNO" && reserva.carnes === 2
                        ? ". O almoço está pago; cobre a segunda carne"
                        : ""
                    }. Confirme a refeição.`
                  : "Já tinha reserva. Confirme a refeição."}
                {reserva.foraDoHorario ? " Reserva feita fora do horário." : ""}
              </p>
              <BotaoConfirmar matricula={pessoa.matricula} />
            </div>
          ) : semReserva && pessoa.vinculo === "SERVIDOR" ? (
            <p className="mt-4 text-sm text-zinc-700">
              Sem reserva. Servidor almoça por fora do aplicativo.
            </p>
          ) : semReserva && pessoa.bloqueado ? (
            <p className="mt-4 text-sm text-zinc-700">
              Aluno bloqueado. A cantina não libera. Só o administrador desbloqueia.
            </p>
          ) : semReserva && liberacao ? (
            <p className="mt-4 text-sm text-zinc-700">
              Liberado hoje. A pessoa precisa abrir o aplicativo e concluir a reserva.
            </p>
          ) : semReserva ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-zinc-700">Não reservou.</p>
              {cardapio ? (
                <FormLiberar matricula={pessoa.matricula} />
              ) : (
                <p className="text-sm text-zinc-500">Não há cardápio para hoje.</p>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}

      <p className="mt-6 text-center text-sm">
        <Link href="/cantina/escanear" className="font-semibold text-ifsc">
          Voltar para o QR
        </Link>
      </p>
    </PageShell>
  );
}
