import { type ReactNode } from 'react';

import { ComingSoon } from './screen-header.js';

export function ChatScreen(): ReactNode {
  return (
    <ComingSoon eyebrow="Aún no conectado" title="Aquí irá la conversación">
      Podrás pedir en tus palabras que se cree, se mueva o se cancele algo en el calendario
      compartido. De momento solo está lista la puerta: quién entra y con qué permisos.
    </ComingSoon>
  );
}
