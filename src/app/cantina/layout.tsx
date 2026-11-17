import { exigirSessao } from "@/lib/auth";
import { Cabecalho } from "@/components/layout/cabecalho";
import { marcarPresenca } from "@/lib/uso-app";

export default async function CantinaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessao = await exigirSessao("CANTINA", "ADMIN");
  await marcarPresenca(sessao.sub, sessao.papel);
  return (
    <div className="min-h-full">
      <Cabecalho nome={sessao.nome} papel={sessao.papel} />
      {children}
    </div>
  );
}
