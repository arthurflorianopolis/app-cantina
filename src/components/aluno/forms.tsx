"use client";

import { useActionState } from "react";
import {
  cancelarReservaAction,
  reservarHojeAction,
  type EstadoReserva,
} from "@/actions/reserva";
import { Aviso, Botao } from "@/components/ui";

export function FormReservar({ data, servidor = false }: { data: string; servidor?: boolean }) {
  async function reservarWrapper(
    _prev: EstadoReserva,
    formData: FormData,
  ): Promise<EstadoReserva> {
    return reservarHojeAction(data, formData);
  }
  const [estado, action, pending] = useActionState(reservarWrapper, null as EstadoReserva);
  return (
    <form action={action} className="space-y-3">
      {estado && "erro" in estado ? <Aviso>{estado.erro}</Aviso> : null}
      {servidor ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-zinc-700">Quantas carnes?</legend>
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <input type="radio" name="carnes" value="1" required />
            Uma carne
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <input type="radio" name="carnes" value="2" required />
            Duas carnes
          </label>
        </fieldset>
      ) : null}
      <Botao type="submit" className="w-full" disabled={pending}>
        {pending ? "Reservando..." : "Reservar e gerar QR"}
      </Botao>
    </form>
  );
}

export function FormCancelar({ data }: { data: string }) {
  async function cancelarWrapper(
    _prev: EstadoReserva,
    _formData: FormData,
  ): Promise<EstadoReserva> {
    return cancelarReservaAction(data);
  }
  const [estado, action, pending] = useActionState(cancelarWrapper, null as EstadoReserva);
  return (
    <form action={action} className="space-y-3">
      {estado && "erro" in estado ? <Aviso>{estado.erro}</Aviso> : null}
      <Botao type="submit" variant="danger" className="w-full" disabled={pending}>
        {pending ? "Cancelando..." : "Cancelar reserva"}
      </Botao>
    </form>
  );
}
