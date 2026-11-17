import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { FormPrimeiroAcesso } from "@/components/auth/forms";
import { modoTeste } from "@/lib/regras";

export default function PrimeiroAcessoPage() {
  if (!modoTeste()) redirect("/login");

  return (
    <main className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-semibold text-ifsc">Primeiro acesso</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Informe só a matrícula. Na próxima tela você define a senha.
          </p>
        </div>
        <Card>
          <FormPrimeiroAcesso />
        </Card>
      </div>
    </main>
  );
}
