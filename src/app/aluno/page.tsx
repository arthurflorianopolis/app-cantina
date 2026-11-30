import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { contarReservasForaDoHorario } from "@/lib/fora-horario";
import {
  amanhaISO,
  formatarData,
  hojeISO,
  HORA_LIMITE_RESERVA,
  janelaReservaAberta,
  LIMITE_RESERVAS_FORA_DO_HORARIO,
  textoCarnes,
} from "@/lib/regras";
import { Aviso, Card, PageShell, SeloPagamento } from "@/components/ui";
import { FormCancelar, FormReservar } from "@/components/aluno/forms";

export const dynamic = "force-dynamic";

function AvisoForaDoHorario({ usadas }: { usadas: number }) {
  const proxima = usadas + 1;
  return (
    <Aviso tipo="alerta">
      Esta reserva é fora do horário e será a {proxima}ª de {LIMITE_RESERVAS_FORA_DO_HORARIO}. Se
      passar de {LIMITE_RESERVAS_FORA_DO_HORARIO}, a conta fica bloqueada.
    </Aviso>
  );
}

async function reservaDoDia(matriculaId: string | undefined, cardapioId: string | undefined) {
  if (!matriculaId || !cardapioId) return null;
  return prisma.reserva.findFirst({
    where: {
      matriculaId,
      cardapioId,
      status: { in: ["RESERVADA", "CONSUMIDA"] },
    },
  });
}

export default async function AlunoInicio() {
  const sessao = await exigirSessao("ALUNO");
  const usuario = await prisma.usuario.findUnique({
    where: { id: sessao.sub },
    include: { matricula: true },
  });

  const hoje = hojeISO();
  const amanha = amanhaISO();
  const [cardapioHoje, cardapioAmanha] = await Promise.all([
    prisma.cardapio.findUnique({ where: { data: hoje } }),
    prisma.cardapio.findUnique({ where: { data: amanha } }),
  ]);

  const vinculo = usuario?.matricula?.vinculo ?? usuario?.vinculo ?? "ALUNO";
  const bloqueado = Boolean(usuario?.matricula?.bloqueado && vinculo === "ALUNO");
  const cardapio = cardapioAmanha ?? cardapioHoje ?? null;
  const data = cardapioAmanha ? amanha : hoje;
  const eAmanha = Boolean(cardapioAmanha);
  const podeReservarAgora = eAmanha && janelaReservaAberta() && !bloqueado;
  const usadas =
    usuario?.matricula && vinculo === "ALUNO"
      ? await contarReservasForaDoHorario(usuario.matricula.id, usuario.matricula.desbloqueadoEm)
      : 0;
  const liberacaoHoje =
    usuario?.matricula && cardapioHoje && vinculo === "ALUNO" && !bloqueado
      ? await prisma.liberacao.findUnique({
          where: {
            matriculaId_cardapioId: {
              matriculaId: usuario.matricula.id,
              cardapioId: cardapioHoje.id,
            },
          },
        })
      : null;

  const [reservaVisivel, reservaHoje] = await Promise.all([
    reservaDoDia(usuario?.matricula?.id, cardapio?.id),
    reservaDoDia(usuario?.matricula?.id, cardapioHoje?.id),
  ]);

  return (
    <PageShell
      titulo={`Olá, ${sessao.nome.split(" ")[0]}`}
      descricao={
        vinculo === "SERVIDOR"
          ? "Reserve até as 22h quando houver cardápio de amanhã. Sem reserva, o almoço fica fora do aplicativo."
          : "Reserve até as 22h quando houver cardápio de amanhã. Se a cantina liberar, dá para reservar a refeição de hoje. Três reservas fora do horário bloqueiam a conta."
      }
    >
      {vinculo === "ALUNO" ? (
        <p className="mx-auto mb-4 max-w-md text-sm text-zinc-600">
          Reservas fora do horário: {usadas} de {LIMITE_RESERVAS_FORA_DO_HORARIO}.
          {bloqueado ? " Conta bloqueada. Procure a administração." : ""}
        </p>
      ) : null}
      <div className="mx-auto mb-4 max-w-md">
        <SeloPagamento vinculo={vinculo} paraQuem="pessoa" carnes={reservaVisivel?.carnes} />
      </div>
      <Card className="mx-auto max-w-md">
        <p className="text-xs font-semibold uppercase tracking-wide text-ifsc">
          {eAmanha ? "Cardápio de amanhã" : "Cardápio"}
        </p>
        <h2 className="mt-1 text-lg font-semibold text-zinc-900">{formatarData(data)}</h2>
        {cardapio ? (
          <p className="mt-3 text-sm leading-relaxed text-zinc-700">{cardapio.descricao}</p>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">
            A cantina ainda não publicou cardápio de amanhã. Não há refeição todos os dias.
          </p>
        )}

        <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4">
          {reservaVisivel?.status === "CONSUMIDA" ? (
            <p className="text-sm font-medium text-ifsc">Refeição já confirmada na cantina.</p>
          ) : reservaVisivel?.status === "RESERVADA" ? (
            <>
              <p className="text-sm text-zinc-700">
                {reservaVisivel.carnes
                  ? `Reserva confirmada, com ${textoCarnes(reservaVisivel.carnes).toLowerCase()}${
                      vinculo === "ALUNO" && reservaVisivel.carnes === 2
                        ? ". A segunda carne é paga na cantina"
                        : ""
                    }. Apresente o QR na cantina.`
                  : "Reserva confirmada. Apresente o QR na cantina."}
              </p>
              <Link
                href={`/aluno/comprovante/${data}`}
                className="inline-flex w-full items-center justify-center rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white"
              >
                Ver QR Code
              </Link>
              {podeReservarAgora ? <FormCancelar data={data} /> : null}
            </>
          ) : bloqueado ? (
            <p className="text-sm text-zinc-700">
              Sua conta está bloqueada para novas reservas. Procure a administração.
            </p>
          ) : podeReservarAgora && cardapio ? (
            <>
              <p className="text-sm text-zinc-600">
                {vinculo === "SERVIDOR"
                  ? `Escolha uma ou duas carnes e reserve até às ${HORA_LIMITE_RESERVA}h para gerar o QR.`
                  : `Se for almoçar amanhã, reserve até às ${HORA_LIMITE_RESERVA}h. O almoço já inclui uma carne.`}
              </p>
              <FormReservar data={amanha} servidor={vinculo === "SERVIDOR"} />
            </>
          ) : eAmanha && !janelaReservaAberta() ? (
            <p className="text-sm text-zinc-500">
              Prazo de reserva encerrado às {HORA_LIMITE_RESERVA}h.
            </p>
          ) : !eAmanha && cardapio && liberacaoHoje && !reservaHoje ? (
            <>
              <p className="text-sm text-zinc-700">A cantina liberou a reserva de hoje.</p>
              <AvisoForaDoHorario usadas={usadas} />
              <FormReservar data={hoje} />
            </>
          ) : !eAmanha && cardapio ? (
            <p className="text-sm text-zinc-500">
              Este é o cardápio de hoje (publicado ontem). A reserva já encerrou. Quando a cantina
              publicar o de amanhã, ele substitui esta tela.
            </p>
          ) : (
            <p className="text-sm text-zinc-500">Não há cardápio de amanhã publicado.</p>
          )}
        </div>
      </Card>

      {eAmanha && liberacaoHoje && !reservaHoje ? (
        <Card className="mx-auto mt-4 max-w-md">
          <h2 className="font-semibold">Refeição de hoje</h2>
          <p className="mt-2 text-sm text-zinc-700">
            A cantina liberou a reserva de hoje
            {cardapioHoje ? `: ${cardapioHoje.descricao}` : ""}.
          </p>
          <div className="mt-4 space-y-3">
            <AvisoForaDoHorario usadas={usadas} />
            <FormReservar data={hoje} />
          </div>
        </Card>
      ) : null}

      {eAmanha && reservaHoje?.status === "RESERVADA" ? (
        <p className="mx-auto mt-4 max-w-md text-center text-sm">
          <Link href={`/aluno/comprovante/${hoje}`} className="font-semibold text-ifsc">
            Ver QR da refeição de hoje
          </Link>
        </p>
      ) : null}
    </PageShell>
  );
}
