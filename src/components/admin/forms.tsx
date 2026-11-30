"use client";

import { useActionState, useEffect, useState, type FormEvent } from "react";
import {
  criarMatriculaAction,
  criarOperadorAction,
  desbloquearAlunoAction,
  importarMatriculasAction,
  salvarCardapioAction,
  type EstadoAdmin,
} from "@/actions/admin";
import { AreaTexto, Aviso, Botao, Campo } from "@/components/ui";

export function FormMatriculaManual() {
  const [estado, action, pending] = useActionState(
    criarMatriculaAction,
    null as EstadoAdmin,
  );
  return (
    <form action={action} className="space-y-4">
      <h2 className="font-semibold">Adicionar uma matrícula</h2>
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
      <Campo label="Matrícula" name="matricula" required />
      <Campo label="Nome" name="nome" required />
      <Campo label="E-mail institucional" name="email" type="email" required />
      <Botao type="submit" disabled={pending}>
        {pending ? "Salvando..." : "Adicionar"}
      </Botao>
    </form>
  );
}

export function FormImportarCsv() {
  const [estado, action, pending] = useActionState(
    importarMatriculasAction,
    null as EstadoAdmin,
  );
  return (
    <form action={action} className="space-y-4">
      <h2 className="font-semibold">Importar lista</h2>
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-zinc-700">Planilha ODS ou CSV</span>
        <input
          type="file"
          name="arquivo"
          accept=".ods,.csv,text/csv,application/vnd.oasis.opendocument.spreadsheet"
          required
          className="block w-full text-sm"
        />
      </label>
      <p className="text-xs text-zinc-500">
        A primeira linha precisa ter matricula, email e nome. Planilha do LibreOffice (.ods) ou CSV.
      </p>
      <Botao type="submit" disabled={pending}>
        {pending ? "Importando..." : "Importar lista"}
      </Botao>
    </form>
  );
}

export function FormCardapio({
  dataInicial,
  descricaoInicial,
  somenteAmanha = false,
  rotuloData,
  reservasDoDia = 0,
}: {
  dataInicial?: string;
  descricaoInicial?: string;
  somenteAmanha?: boolean;
  rotuloData?: string;
  reservasDoDia?: number;
}) {
  const [estado, action, pending] = useActionState(
    salvarCardapioAction,
    null as EstadoAdmin,
  );
  const [pedirConfirmacao, setPedirConfirmacao] = useState(false);
  const retirou = Boolean(estado?.ok && estado.mensagem?.includes("Sem cardápio"));
  const temCardapio = Boolean(descricaoInicial) && !retirou;

  useEffect(() => {
    if (estado?.ok) setPedirConfirmacao(false);
  }, [estado]);

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    if (pedirConfirmacao) return;
    const submitter = (evento.nativeEvent as SubmitEvent).submitter;
    const clicouRetirar =
      submitter instanceof HTMLButtonElement && submitter.name === "retirar";
    const descricao = String(new FormData(evento.currentTarget).get("descricao") ?? "").trim();
    const vaiApagar =
      temCardapio && (clicouRetirar || (somenteAmanha && descricao.length === 0));
    if (!vaiApagar) return;
    evento.preventDefault();
    setPedirConfirmacao(true);
  }

  const textoReservas =
    reservasDoDia === 0
      ? "Ainda não há reservas nesse dia."
      : reservasDoDia === 1
        ? "A reserva já feita para esse dia será apagada."
        : `As ${reservasDoDia} reservas já feitas para esse dia serão apagadas.`;

  return (
    <form action={action} className="space-y-4" onSubmit={aoEnviar}>
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
      {somenteAmanha ? (
        <>
          <input type="hidden" name="data" value={dataInicial} />
          <p className="text-sm text-zinc-600">
            <span className="font-medium text-zinc-800">Amanhã</span>
            {rotuloData ? ` — ${rotuloData}` : ""}
          </p>
          <p className="text-xs text-zinc-500">
            Se não houver refeição, use “Deixar sem refeição amanhã”.
          </p>
        </>
      ) : (
        <Campo label="Dia da refeição" name="data" type="date" defaultValue={dataInicial} required />
      )}
      <AreaTexto
        key={retirou ? "sem-cardapio" : (descricaoInicial ?? "")}
        label="O que será servido"
        name="descricao"
        defaultValue={retirou ? "" : descricaoInicial}
        required={!somenteAmanha}
        placeholder={somenteAmanha ? "Descreva o prato de amanhã" : undefined}
      />
      {pedirConfirmacao ? (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-950">Deixar amanhã sem refeição?</p>
          <p className="text-sm text-amber-950">
            O cardápio desse dia sai do ar. {textoReservas}
          </p>
          <div className="flex flex-wrap gap-2">
            <Botao type="submit" name="retirar" value="1" variant="danger" disabled={pending}>
              {pending ? "Apagando..." : "Confirmar e apagar"}
            </Botao>
            <Botao
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setPedirConfirmacao(false)}
            >
              Cancelar
            </Botao>
          </div>
        </div>
      ) : (
        <>
          <Botao type="submit" disabled={pending}>
            {pending
              ? "Salvando..."
              : somenteAmanha
                ? "Publicar cardápio de amanhã"
                : "Salvar cardápio"}
          </Botao>
          {somenteAmanha && temCardapio ? (
            <Botao type="submit" name="retirar" value="1" variant="secondary" disabled={pending}>
              Deixar sem refeição amanhã
            </Botao>
          ) : null}
        </>
      )}
    </form>
  );
}

export function FormOperador() {
  const [estado, action, pending] = useActionState(
    criarOperadorAction,
    null as EstadoAdmin,
  );
  return (
    <form action={action} className="space-y-4">
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
      <Campo label="Nome" name="nome" required />
      <Campo label="E-mail institucional" name="email" type="email" required />
      <Campo label="Senha inicial" name="senha" type="password" required minLength={6} />
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-zinc-700">Papel</span>
        <select
          name="papel"
          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm"
          defaultValue="CANTINA"
        >
          <option value="CANTINA">Cantina</option>
          <option value="ADMIN">Administrador</option>
        </select>
      </label>
      <Botao type="submit" disabled={pending}>
        {pending ? "Criando..." : "Criar usuário"}
      </Botao>
    </form>
  );
}

export function FormDesbloquear({ matricula }: { matricula: string }) {
  const [estado, action, pending] = useActionState(
    desbloquearAlunoAction,
    null as EstadoAdmin,
  );
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="matricula" value={matricula} />
      <Botao type="submit" variant="secondary" disabled={pending}>
        {pending ? "Desbloqueando..." : "Desbloquear"}
      </Botao>
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
    </form>
  );
}
