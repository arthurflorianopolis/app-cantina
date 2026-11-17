"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { atenderSemQrAction, sugerirPessoasAction } from "@/actions/cantina";
import type { PessoaBusca } from "@/lib/busca-pessoa";

function rotuloVinculo(vinculo: PessoaBusca["vinculo"]) {
  return vinculo === "SERVIDOR" ? "Servidor" : "Aluno";
}

function ListaSugestoes({
  pessoas,
  onEscolher,
}: {
  pessoas: PessoaBusca[];
  onEscolher: (pessoa: PessoaBusca) => void;
}) {
  if (pessoas.length === 0) return null;
  return (
    <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-zinc-200 bg-white shadow-lg">
      {pessoas.map((pessoa) => (
        <li key={pessoa.matricula}>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-zinc-50"
            onMouseDown={(evento) => evento.preventDefault()}
            onClick={() => onEscolher(pessoa)}
          >
            <span className="font-medium text-zinc-900">{pessoa.nome}</span>
            <span className="shrink-0 text-zinc-500">
              {rotuloVinculo(pessoa.vinculo)} · {pessoa.matricula}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function BuscaSemQr({ inicial = "" }: { inicial?: string }) {
  const router = useRouter();
  const [termo, setTermo] = useState(inicial);
  const [sugestoes, setSugestoes] = useState<PessoaBusca[]>([]);
  const [aberta, setAberta] = useState(false);
  const [pending, start] = useTransition();
  const timer = useRef<number>(0);

  function consultar(valor: string) {
    window.clearTimeout(timer.current);
    const busca = valor.trim();
    if (busca.length < 2) {
      setSugestoes([]);
      setAberta(false);
      return;
    }
    timer.current = window.setTimeout(() => {
      start(async () => {
        const lista = await sugerirPessoasAction(busca);
        setSugestoes(lista);
        setAberta(true);
      });
    }, 200);
  }

  function escolher(pessoa: PessoaBusca) {
    setTermo(pessoa.nome);
    setAberta(false);
    start(async () => {
      const resposta = await atenderSemQrAction(pessoa.matricula);
      if (resposta?.erro) {
        window.alert(resposta.erro);
        return;
      }
      router.push(`/cantina/buscar?matricula=${encodeURIComponent(pessoa.matricula)}`);
      router.refresh();
    });
  }

  return (
    <form method="get" action="/cantina/buscar" className="relative mb-6 flex gap-2">
      <div className="relative w-full">
        <input
          name="q"
          value={termo}
          autoComplete="off"
          placeholder="Nome ou matrícula"
          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm"
          onChange={(evento) => {
            setTermo(evento.target.value);
            consultar(evento.target.value);
          }}
          onFocus={() => {
            if (sugestoes.length > 0) setAberta(true);
          }}
          onBlur={() => setAberta(false)}
        />
        {aberta ? <ListaSugestoes pessoas={sugestoes} onEscolher={escolher} /> : null}
      </div>
      <button
        className="rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        disabled={pending}
      >
        {pending ? "Buscando..." : "Procurar"}
      </button>
    </form>
  );
}

export function AtenderPessoa({
  matricula,
  children,
}: {
  matricula: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className="rounded-xl bg-ifsc px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
      onClick={() => {
        start(async () => {
          const resposta = await atenderSemQrAction(matricula);
          if (resposta?.erro) {
            window.alert(resposta.erro);
            return;
          }
          router.push(`/cantina/buscar?matricula=${encodeURIComponent(matricula)}`);
          router.refresh();
        });
      }}
    >
      {pending ? "Atendendo..." : children}
    </button>
  );
}

export function NomeComSugestoes({
  nomeInicial = "",
  vinculo,
  onMatricula,
}: {
  nomeInicial?: string;
  vinculo: "ALUNO" | "SERVIDOR";
  onMatricula: (matricula: string) => void;
}) {
  const [nome, setNome] = useState(nomeInicial);
  const [sugestoes, setSugestoes] = useState<PessoaBusca[]>([]);
  const [aberta, setAberta] = useState(false);
  const [, start] = useTransition();
  const timer = useRef<number>(0);
  const nomeEscolhido = useRef("");

  function consultar(valor: string) {
    window.clearTimeout(timer.current);
    if (vinculo === "SERVIDOR" && valor.trim().length < 2) {
      setSugestoes([]);
      setAberta(false);
      return;
    }
    if (valor.trim().length < 2) {
      setSugestoes([]);
      setAberta(false);
      return;
    }
    timer.current = window.setTimeout(() => {
      start(async () => {
        const lista = await sugerirPessoasAction(valor, vinculo);
        setSugestoes(lista);
        setAberta(lista.length > 0);
      });
    }, 200);
  }

  return (
    <label className="relative block space-y-1.5">
      <span className="text-sm font-medium text-zinc-700">Nome</span>
      <input
        name="nome"
        required
        autoComplete="off"
        value={nome}
        className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm outline-none ring-ifsc focus:ring-2"
        onChange={(evento) => {
          const valor = evento.target.value;
          setNome(valor);
          if (valor.trim() !== nomeEscolhido.current) onMatricula("");
          consultar(valor);
        }}
        onFocus={() => {
          if (sugestoes.length > 0) setAberta(true);
        }}
        onBlur={() => setAberta(false)}
      />
      {aberta ? (
        <ListaSugestoes
          pessoas={sugestoes}
          onEscolher={(pessoa) => {
            nomeEscolhido.current = pessoa.nome;
            setNome(pessoa.nome);
            onMatricula(pessoa.matricula);
            setAberta(false);
          }}
        />
      ) : null}
    </label>
  );
}
