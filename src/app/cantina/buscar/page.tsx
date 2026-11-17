import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { hojeISO, textoCarnes } from "@/lib/regras";
import { Card, PageShell, SeloPagamento } from "@/components/ui";
import { BotaoConfirmar, FormInclusaoManual, FormPessoaNova } from "@/components/cantina/forms";

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await exigirSessao("CANTINA", "ADMIN");
  const { q } = await searchParams;
  const termo = (q ?? "").trim();

  const pessoa = termo
    ? await prisma.matricula.findFirst({
        where: {
          OR: [
            { matricula: { contains: termo } },
            { nome: { contains: termo } },
          ],
        },
      })
    : null;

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

  const semReserva = !reserva || reserva.status === "CANCELADA";

  return (
    <PageShell
      titulo="Atender sem QR"
      descricao="A pessoa está na fila e o código não abriu. Procure o nome ou a matrícula."
    >
      <form className="mb-6 flex gap-2">
        <input
          name="q"
          defaultValue={termo}
          placeholder="Nome ou matrícula"
          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm"
        />
        <button className="rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white">
          Procurar
        </button>
      </form>

      {!termo ? (
        <Card>
          <p className="text-sm text-zinc-600">
            Se a pessoa já reservou, a tela só pede para confirmar. Se não reservou, a inclusão
            manual aparece na hora, com o motivo para escolher.
          </p>
        </Card>
      ) : null}

      {termo && !pessoa ? (
        <Card className="mx-auto mb-6 max-w-lg">
          <h2 className="font-semibold">Não está na lista</h2>
          <p className="mt-1 text-sm text-zinc-600">
            “{termo}” não foi encontrado. Inclua a pessoa agora.
          </p>
          <div className="mt-4">
            <FormPessoaNova nomeInicial={/^\d+$/.test(termo) ? "" : termo} />
          </div>
        </Card>
      ) : null}

      {pessoa ? (
        <Card className="mx-auto max-w-lg">
          <h2 className="font-semibold">{pessoa.nome}</h2>
          <p className="text-sm text-zinc-600">Matrícula {pessoa.matricula}</p>
          <div className="mt-3">
            <SeloPagamento vinculo={pessoa.vinculo} />
          </div>

          {reserva?.status === "CONSUMIDA" ? (
            <p className="mt-4 text-sm font-medium text-ifsc">Esta pessoa já foi atendida hoje.</p>
          ) : reserva?.status === "RESERVADA" ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-zinc-700">
                {pessoa.vinculo === "SERVIDOR" && reserva.carnes
                  ? `Já tinha reserva, com ${textoCarnes(reserva.carnes).toLowerCase()}. Confirme a refeição.`
                  : "Já tinha reserva. Confirme a refeição."}
              </p>
              <BotaoConfirmar matricula={pessoa.matricula} />
            </div>
          ) : semReserva ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-zinc-700">Não reservou. Inclua agora e escolha o motivo.</p>
              {cardapio ? (
                <FormInclusaoManual matriculaInicial={pessoa.matricula} />
              ) : (
                <p className="text-sm text-zinc-500">Não há cardápio para hoje.</p>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}

      {!termo || pessoa ? (
        <Card className="mx-auto mt-6 max-w-lg">
          <h2 className="font-semibold">Pessoa que não está na lista</h2>
          <p className="mt-1 mb-4 text-sm text-zinc-600">
            Informe o nome, se é aluno ou servidor, e o motivo. A refeição fica confirmada na hora.
          </p>
          <FormPessoaNova />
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
