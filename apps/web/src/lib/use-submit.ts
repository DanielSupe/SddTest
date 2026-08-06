import { useCallback, useState, type FormEvent } from 'react';

import { ApiError } from '../api/client.js';

/**
 * El ciclo de un formulario: enviando, error, listo.
 *
 * Los mensajes de la API ya están escritos para leerse, así que se muestran tal cual. Lo que no
 * se hace nunca es inventar un motivo cuando no lo hay: si el fallo no viene de la API, se dice
 * en genérico en lugar de aventurar qué ha pasado.
 */
export function useSubmit(action: () => Promise<void>): {
  submitting: boolean;
  error: string | null;
  submit: (event: FormEvent) => void;
} {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      setSubmitting(true);
      setError(null);

      action()
        .catch((cause: unknown) => {
          setError(cause instanceof ApiError ? cause.message : 'Ha ocurrido un error inesperado.');
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
    [action],
  );

  return { submitting, error, submit };
}
