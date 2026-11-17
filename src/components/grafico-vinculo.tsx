export function contarVinculo<T extends { vinculo: "ALUNO" | "SERVIDOR" }>(lista: T[]) {
  const alunos = lista.filter((item) => item.vinculo === "ALUNO").length;
  const servidores = lista.filter((item) => item.vinculo === "SERVIDOR").length;
  return { alunos, servidores, total: alunos + servidores };
}

export function GraficoVinculo({
  titulo,
  alunos,
  servidores,
}: {
  titulo: string;
  alunos: number;
  servidores: number;
}) {
  const total = alunos + servidores;
  const maior = Math.max(alunos, servidores, 1);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-zinc-900">{titulo}</h2>
      <p className="mt-1 text-sm text-zinc-500">{total} no total</p>
      <div className="mt-4 space-y-3">
        <Barra rotulo="Alunos" valor={alunos} maior={maior} cor="bg-ifsc" />
        <Barra rotulo="Servidores" valor={servidores} maior={maior} cor="bg-amber-500" />
      </div>
    </section>
  );
}

function Barra({
  rotulo,
  valor,
  maior,
  cor,
}: {
  rotulo: string;
  valor: number;
  maior: number;
  cor: string;
}) {
  const largura = valor === 0 ? 0 : Math.max(8, Math.round((valor / maior) * 100));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium text-zinc-700">{rotulo}</span>
        <span className="text-lg font-semibold text-zinc-900">{valor}</span>
      </div>
      <div className="h-3 rounded-full bg-zinc-100">
        <div className={`h-3 rounded-full ${cor}`} style={{ width: `${largura}%` }} />
      </div>
    </div>
  );
}

export function GraficoDias({
  dias,
}: {
  dias: { rotulo: string; alunos: number; servidores: number }[];
}) {
  const maior = Math.max(1, ...dias.flatMap((dia) => [dia.alunos, dia.servidores]));

  return (
    <div className="flex items-end gap-4 overflow-x-auto pt-2">
      {dias.map((dia) => (
        <div key={dia.rotulo} className="flex w-16 shrink-0 flex-col items-center">
          <div className="flex h-36 items-end gap-1">
            <Coluna valor={dia.alunos} maior={maior} cor="bg-ifsc" />
            <Coluna valor={dia.servidores} maior={maior} cor="bg-amber-500" />
          </div>
          <p className="mt-2 text-center text-xs font-medium text-zinc-700">{dia.rotulo}</p>
          <p className="text-center text-[11px] text-zinc-500">
            {dia.alunos} aluno{dia.alunos === 1 ? "" : "s"}
            <br />
            {dia.servidores} servidor{dia.servidores === 1 ? "" : "es"}
          </p>
        </div>
      ))}
    </div>
  );
}

function Coluna({ valor, maior, cor }: { valor: number; maior: number; cor: string }) {
  const altura = valor === 0 ? 0 : Math.max(8, Math.round((valor / maior) * 100));
  return (
    <div className="flex h-full w-5 flex-col justify-end">
      <span className="mb-1 text-center text-[11px] font-semibold text-zinc-700">{valor}</span>
      <div className={`w-5 rounded-t ${cor}`} style={{ height: `${altura}%` }} />
    </div>
  );
}
