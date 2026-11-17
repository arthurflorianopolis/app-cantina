"use client";

import { useActionState, useState, useTransition } from "react";
import {
  confirmarPorMatriculaAction,
  incluirPessoaNovaAction,
  inclusaoManualAction,
  type EstadoCantina,
} from "@/actions/cantina";
import { NomeComSugestoes } from "@/components/cantina/busca-nome";
import { Aviso, Botao, Campo } from "@/components/ui";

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

const MOTIVOS = ["Esqueceu de reservar", "QR não leu", "Autorizado pela cantina", "Outro"] as const;

function Motivos({ motivo, onChange }: { motivo: string; onChange: (valor: string) => void }) {
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-zinc-700">Motivo</legend>
        {MOTIVOS.map((opcao) => (
          <label key={opcao} className="flex items-center gap-2 text-sm text-zinc-800">
            <input
              type="radio"
              name="motivoOpcao"
              value={opcao}
              checked={motivo === opcao}
              onChange={() => onChange(opcao)}
              required
            />
            {opcao}
          </label>
        ))}
      </fieldset>
      {motivo === "Outro" ? (
        <Campo label="Outro motivo" name="motivoOutro" required placeholder="Escreva o motivo" />
      ) : null}
    </>
  );
}

export function FormPessoaNova({ nomeInicial = "" }: { nomeInicial?: string }) {
  const [estado, action, pending] = useActionState(incluirPessoaNovaAction, null as EstadoCantina);
  const [motivo, setMotivo] = useState<string>(MOTIVOS[0]);
  const [vinculo, setVinculo] = useState<"ALUNO" | "SERVIDOR">("ALUNO");
  const [matriculaExistente, setMatriculaExistente] = useState("");

  return (
    <form action={action} className="space-y-4">
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? (
        <Aviso tipo={estado.vinculo === "SERVIDOR" ? "alerta" : "ok"}>{estado.mensagem}</Aviso>
      ) : null}
      <input type="hidden" name="matriculaExistente" value={matriculaExistente} />
      <NomeComSugestoes
        key={vinculo}
        nomeInicial={nomeInicial}
        vinculo={vinculo}
        onMatricula={setMatriculaExistente}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-zinc-700">Quem é</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="vinculo"
            value="ALUNO"
            checked={vinculo === "ALUNO"}
            onChange={() => {
              setVinculo("ALUNO");
              setMatriculaExistente("");
            }}
          />
          Aluno, almoço já pago
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="vinculo"
            value="SERVIDOR"
            checked={vinculo === "SERVIDOR"}
            onChange={() => {
              setVinculo("SERVIDOR");
              setMatriculaExistente("");
            }}
          />
          Servidor, paga agora
        </label>
      </fieldset>
      <Motivos motivo={motivo} onChange={setMotivo} />
      <Botao type="submit" disabled={pending}>
        {pending ? "Incluindo..." : "Incluir e confirmar agora"}
      </Botao>
    </form>
  );
}

export function FormInclusaoManual({ matriculaInicial }: { matriculaInicial: string }) {
  const [estado, action, pending] = useActionState(
    inclusaoManualAction,
    null as EstadoCantina,
  );
  const [motivo, setMotivo] = useState<string>(MOTIVOS[0]);

  return (
    <form action={action} className="space-y-4">
      {estado?.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {estado?.ok ? (
        <Aviso tipo={estado.vinculo === "SERVIDOR" ? "alerta" : "ok"}>{estado.mensagem}</Aviso>
      ) : null}
      <input type="hidden" name="matricula" value={matriculaInicial} />
      <Motivos motivo={motivo} onChange={setMotivo} />
      <Botao type="submit" disabled={pending}>
        {pending ? "Incluindo..." : "Incluir e confirmar agora"}
      </Botao>
    </form>
  );
}
