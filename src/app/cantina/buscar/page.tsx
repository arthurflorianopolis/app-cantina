import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { buscarPessoas } from "@/lib/busca-pessoa";
import { hojeISO, textoCarnes } from "@/lib/regras";
import { Card, PageShell, SeloPagamento } from "@/components/ui";
import { AtenderPessoa, BuscaSemQr } from "@/components/cantina/busca-nome";
import { BotaoConfirmar, FormInclusaoManual, FormPessoaNova } from "@/components/cantina/forms";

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

  const semReserva = !reserva || reserva.status === "CANCELADA";

  return (
    <PageShell
      titulo="Atender sem QR"
      descricao="A pessoa está na fila e o código não abriu. Procure o nome ou a matrícula."
    >
      <BuscaSemQr inicial={termo} />

      {!termo ? (
        <Card>
          <p className="text-sm text-zinc-600">
            Comece a digitar o nome. Alunos da matrícula aparecem na hora. Servidor só aparece
            se já estiver na lista. Quem esqueceu o QR entra como servido ao ser escolhido.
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
            <SeloPagamento vinculo={pessoa.vinculo} carnes={reserva?.carnes} />
          </div>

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
