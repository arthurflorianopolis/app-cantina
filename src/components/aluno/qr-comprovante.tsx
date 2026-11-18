export function QrComprovante({
  imagem,
  nome,
  data,
  prato,
  vinculo = "ALUNO",
  carnes,
}: {
  imagem: string;
  nome: string;
  data: string;
  prato: string;
  vinculo?: "ALUNO" | "SERVIDOR";
  carnes?: number | null;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-6">
      <img
        src={imagem}
        alt="QR Code da reserva"
        width={220}
        height={220}
        className="h-56 w-56 bg-white"
      />
      <div className="text-center">
        <p className="font-semibold text-zinc-900">{nome}</p>
        <p className="text-sm capitalize text-zinc-600">{data}</p>
        <p className="mt-2 text-sm text-zinc-700">{prato}</p>
        {carnes ? (
          <p className="mt-2 text-sm font-semibold text-zinc-900">
            {carnes === 2 ? "Duas carnes" : "Uma carne"}
          </p>
        ) : null}
        <p
          className={`mt-3 text-sm font-semibold ${
            vinculo === "SERVIDOR" || carnes === 2 ? "text-amber-800" : "text-emerald-800"
          }`}
        >
          {vinculo === "SERVIDOR"
            ? "Servidor. Pague na cantina."
            : carnes === 2
              ? "Aluno. Almoço já pago. A segunda carne é paga na cantina."
              : "Aluno. Almoço já pago."}
        </p>
      </div>
      <p className="max-w-xs text-center text-xs text-zinc-500">
        Mostre este QR na cantina. Ele vale só para esta refeição e deixa de funcionar depois de usado.
      </p>
    </div>
  );
}
