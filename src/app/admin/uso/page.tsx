import { exigirSessao } from "@/lib/auth";
import { marcarPresenca } from "@/lib/uso-app";
import { PageShell } from "@/components/ui";
import { UsoDoAplicativo } from "@/components/admin/uso-app";

export const dynamic = "force-dynamic";

export default async function UsoPage() {
  const sessao = await exigirSessao("ADMIN");
  await marcarPresenca(sessao.sub, sessao.papel);

  return (
    <PageShell
      titulo="Uso do aplicativo"
      descricao="Acompanhamento do dia, separado da refeição. Aluno e servidor aparecem só na quantidade. O nome aparece para quem está na cantina ou na administração."
    >
      <UsoDoAplicativo />
    </PageShell>
  );
}
