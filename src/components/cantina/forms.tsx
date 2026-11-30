"use client";

import { useActionState, useTransition } from "react";
import {
  confirmarPorMatriculaAction,
  liberarAlunoAction,
  type EstadoCantina,
} from "@/actions/cantina";
import { Aviso, Botao } from "@/components/ui";

export function BotaoConfirmar({ matricula }: { matricula: string }) {
  const [pending, start] = useTransition();

  return (
    <Botao
      disabled={pending}
      onClick={() => {
        start(async () => {
          const resposta = await confirmarPorMatriculaAction(matricula);
          if (resposta?.erro) {
            window.alert(resposta.erro);
            return;
          }
          window.location.reload();
        });
      }}
    >
      {pending ? "Confirmando..." : "Confirmar consumo"}
    </Botao>
  );
}

export function FormLiberar({ matricula }: { matricula: string }) {
  const [estado, action, pending] = useActionState(liberarAlunoAction, null as EstadoCantina);

  return (
    <form action={action} className="space-y-3">
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? <Aviso tipo="ok">{estado.mensagem}</Aviso> : null}
      <input type="hidden" name="matricula" value={matricula} />
      <p className="text-sm text-zinc-600">
        A cantina não faz a reserva. O aluno abre o aplicativo e reserva a refeição de hoje.
      </p>
      <Botao type="submit" disabled={pending}>
        {pending ? "Liberando..." : "Liberar para reservar hoje"}
      </Botao>
    </form>
  );
}
