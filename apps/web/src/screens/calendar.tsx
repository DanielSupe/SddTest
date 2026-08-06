import { type ReactNode } from 'react';

import { ComingSoon } from './screen-header.js';

export function CalendarScreen(): ReactNode {
  return (
    <ComingSoon eyebrow="Aún no conectado" title="Aquí verás el calendario">
      El mismo para todas las personas invitadas. El servidor ya habla con él —lo comprueba al
      arrancar—, pero todavía no hay nada que mostrar en pantalla.
    </ComingSoon>
  );
}
