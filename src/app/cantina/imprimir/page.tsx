import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { listasImpressao, type ListaDia } from "@/lib/lista-impressao";
import { formatarData } from "@/lib/regras";
import { BotaoImprimir } from "@/components/cantina/botao-imprimir";

export const dynamic = "force-dynamic";

function quantidade(valor: number, um: string, varios: string) {
  return `${valor} ${valor === 1 ? um : varios}`;
}

function contagem(lista: ListaDia) {
  const alunos = lista.reservas.filter((reserva) => reserva.vinculo === "ALUNO");
  const servidores = lista.reservas.filter((reserva) => reserva.vinculo === "SERVIDOR");
  const carnesServidor = servidores.reduce((soma, reserva) => soma + (reserva.carnes ?? 0), 0);
  const segundasAluno = alunos.filter((reserva) => reserva.carnes === 2).length;
  const total = quantidade(lista.reservas.length, "reserva", "reservas");
  if (lista.reservas.length === 0) return total;
  const partes = [
    total,
    quantidade(alunos.length, "aluno", "alunos"),
    quantidade(servidores.length, "servidor", "servidores"),
  ];
  if (carnesServidor > 0) {
    partes.push(
      quantidade(carnesServidor, "porção de carne de servidor", "porções de carne de servidor"),
    );
  }
  if (segundasAluno > 0) {
    partes.push(quantidade(segundasAluno, "segunda carne de aluno", "segundas carnes de aluno"));
  }
  return partes.join(" · ");
}

function TabelaDia({ lista }: { lista: ListaDia }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-ifsc">
        {lista.rotulo} — <span className="capitalize">{formatarData(lista.data)}</span>
      </h2>
      {lista.cardapio ? (
        <p className="mt-2 text-sm text-zinc-800">
          <span className="font-medium">Cardápio:</span> {lista.cardapio}
        </p>
      ) : (
        <p className="mt-2 text-sm text-zinc-600">Não há refeição publicada nesse dia.</p>
      )}
      <p className="mt-1 text-sm font-medium text-zinc-800">{contagem(lista)}</p>
      {lista.reservas.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">Ninguém reservou essa refeição.</p>
      ) : (
        <table className="mt-3 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-400 text-left">
              <th className="py-2 pr-2 font-semibold">#</th>
              <th className="py-2 pr-3 font-semibold">Nome</th>
              <th className="py-2 pr-3 font-semibold">Matrícula</th>
              <th className="py-2 pr-3 font-semibold">Vínculo</th>
              <th className="py-2 pr-3 font-semibold">Carnes</th>
              <th className="w-16 py-2 text-center font-semibold">Serviu</th>
            </tr>
          </thead>
          <tbody>
            {lista.reservas.map((reserva, indice) => (
              <tr key={`${lista.data}-${reserva.matricula}`} className="border-b border-zinc-200">
                <td className="py-2 pr-2 text-zinc-500">{indice + 1}</td>
                <td className="py-2 pr-3">{reserva.nome}</td>
                <td className="py-2 pr-3">{reserva.matricula}</td>
                <td className="py-2 pr-3">
                  {reserva.vinculo === "SERVIDOR"
                    ? "Servidor · pagar"
                    : reserva.carnes === 2
                      ? "Aluno · pago, cobrar 2ª"
                      : "Aluno · pago"}
                </td>
                <td className="py-2 pr-3">{reserva.carnes ?? ""}</td>
                <td className="py-2 text-center">
                  <span className="inline-block h-4 w-4 border border-zinc-700 align-middle" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function ImprimirReservas() {
  await exigirSessao("CANTINA", "ADMIN");
  const { hoje, amanha } = await listasImpressao();
  const temReserva = amanha.reservas.length > 0 || hoje.reservas.length > 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 print:max-w-none print:px-0 print:py-0">
      <div className="no-print mb-4">
        <Link href="/cantina" className="text-sm font-semibold text-ifsc">
          Voltar ao painel
        </Link>
      </div>
      <header className="border-b border-zinc-300 pb-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-ifsc">
          Cantina IFSC · São Carlos
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ifsc">Lista de reservas</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Quem reserva agora entra na refeição de amanhã. Imprima ou exporte a planilha e
          guarde. Se faltar luz, sirva por essa lista e marque a coluna Serviu.
        </p>
      </header>

      <div className="no-print mt-4 flex flex-wrap gap-3">
        {temReserva ? <BotaoImprimir /> : null}
        <a
          href="/cantina/imprimir/planilha"
          className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800"
        >
          Exportar planilha
        </a>
      </div>

      <TabelaDia lista={amanha} />
      <TabelaDia lista={hoje} />
    </main>
  );
}
