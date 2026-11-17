import { Card } from "@/components/ui";
import { resumoUsoApp } from "@/lib/uso-app";

export async function UsoDoAplicativo() {
  const resumo = await resumoUsoApp();
  const numeros = [
    {
      rotulo: "Acessaram hoje",
      total: resumo.acessaram,
      detalhe: "Abriram o app hoje, com login novo ou sessão que já existia.",
    },
    {
      rotulo: "Utilizaram hoje",
      total: resumo.utilizaram,
      detalhe: "Reservaram, cancelaram ou confirmaram uma refeição hoje.",
    },
    {
      rotulo: "Agora",
      total: resumo.agora,
      detalhe: "Tiveram atividade nos últimos 3 minutos.",
    },
  ];

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {numeros.map((item) => (
          <Card key={item.rotulo}>
            <p className="text-sm text-zinc-500">{item.rotulo}</p>
            <p className="mt-1 text-3xl font-semibold text-ifsc">{item.total}</p>
            <p className="mt-2 text-xs text-zinc-500">{item.detalhe}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-3">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-zinc-500">
                <th className="py-2 pr-3 font-medium">Grupo</th>
                <th className="py-2 pr-3 font-medium">Acessaram</th>
                <th className="py-2 pr-3 font-medium">Utilizaram</th>
                <th className="py-2 font-medium">Agora</th>
              </tr>
            </thead>
            <tbody>
              {resumo.tabela.map((linha) => (
                <tr key={linha.rotulo} className="border-b border-zinc-100">
                  <td className="py-2 pr-3">{linha.rotulo}</td>
                  <td className="py-2 pr-3">{linha.acessaram}</td>
                  <td className="py-2 pr-3">{linha.utilizaram}</td>
                  <td className="py-2">{linha.agora}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2 pr-3 font-semibold">Total</td>
                <td className="py-2 pr-3 font-semibold">{resumo.acessaram}</td>
                <td className="py-2 pr-3 font-semibold">{resumo.utilizaram}</td>
                <td className="py-2 font-semibold">{resumo.agora}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {resumo.equipeAgora.length > 0 ? (
          <p className="mt-4 text-sm text-zinc-700">
            Equipe com o app aberto:{" "}
            {resumo.equipeAgora.map((pessoa) => `${pessoa.nome} (${pessoa.papel})`).join(", ")}.
          </p>
        ) : null}
      </Card>
    </>
  );
}
