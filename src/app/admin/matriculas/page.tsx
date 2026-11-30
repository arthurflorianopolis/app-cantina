import { prisma } from "@/lib/prisma";
import { exigirSessao } from "@/lib/auth";
import { reservasForaDoHorarioNoPeriodo } from "@/lib/fora-horario";
import { LIMITE_RESERVAS_FORA_DO_HORARIO } from "@/lib/regras";
import { Card, PageShell } from "@/components/ui";
import { FormDesbloquear, FormImportarCsv, FormMatriculaManual } from "@/components/admin/forms";

export default async function MatriculasPage() {
  await exigirSessao("ADMIN");
  const [matriculas, tardias] = await Promise.all([
    prisma.matricula.findMany({
      orderBy: { nome: "asc" },
      take: 200,
    }),
    prisma.reserva.findMany({
      where: { foraDoHorario: true, status: { in: ["RESERVADA", "CONSUMIDA"] } },
      select: { matriculaId: true, createdAt: true },
    }),
  ]);
  const porMatricula = new Map<string, { createdAt: Date }[]>();
  for (const reserva of tardias) {
    const lista = porMatricula.get(reserva.matriculaId) ?? [];
    lista.push(reserva);
    porMatricula.set(reserva.matriculaId, lista);
  }
  const situacao = (item: (typeof matriculas)[number]) => {
    if (item.vinculo !== "ALUNO") return "—";
    const usadas = reservasForaDoHorarioNoPeriodo(
      porMatricula.get(item.id) ?? [],
      item.desbloqueadoEm,
    ).length;
    if (item.bloqueado) return `Bloqueado · ${usadas} de ${LIMITE_RESERVAS_FORA_DO_HORARIO}`;
    if (usadas > 0) return `${usadas} de ${LIMITE_RESERVAS_FORA_DO_HORARIO}`;
    return "—";
  };

  return (
    <PageShell
      titulo="Matrículas"
      descricao="O e-mail define o vínculo. @aluno.ifsc.edu.br já pagou o almoço. @ifsc.edu.br paga na hora."
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-6">
          <Card>
            <FormMatriculaManual />
          </Card>
          <Card>
            <FormImportarCsv />
          </Card>
        </div>
        <Card>
          <h2 className="mb-3 font-semibold">{matriculas.length} na lista</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-zinc-500">
                  <th className="py-2 pr-3">Matrícula</th>
                  <th className="py-2 pr-3">Nome</th>
                  <th className="py-2 pr-3">Vínculo</th>
                  <th className="py-2 pr-3">Fora do horário</th>
                  <th className="py-2">E-mail</th>
                </tr>
              </thead>
              <tbody>
                {matriculas.map((item) => (
                  <tr key={item.id} className="border-b border-zinc-100">
                    <td className="py-2 pr-3 font-mono">{item.matricula}</td>
                    <td className="py-2 pr-3">{item.nome}</td>
                    <td className="py-2 pr-3">
                      {item.vinculo === "SERVIDOR" ? "Servidor" : "Aluno"}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="block">{situacao(item)}</span>
                      {item.bloqueado ? <FormDesbloquear matricula={item.matricula} /> : null}
                    </td>
                    <td className="py-2 text-zinc-600">{item.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
