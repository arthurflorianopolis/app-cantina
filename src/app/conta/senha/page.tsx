import { exigirSessao } from "@/lib/auth";
import { FormTrocarSenha } from "@/components/auth/forms";
import { Card, PageShell } from "@/components/ui";

export default async function SenhaPage() {
  await exigirSessao();
  return (
    <PageShell
      titulo="Trocar senha"
      descricao="Vale para a conta da cantina e da administração. A senha atual continua valendo até você salvar a nova."
    >
      <Card className="max-w-md">
        <FormTrocarSenha />
      </Card>
    </PageShell>
  );
}
