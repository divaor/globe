// Made by scripts/data/customs/build-past.mjs from scripts/data/customs/past/subjects.json: change it there.
import type { I18nText } from '../layers/types';
import type { Level, Subject } from './subjects';

export const PAST_THEME: { id: string; icon: string; name: I18nText } = { id: 'past', icon: '⏳', name: { en: 'What the past allowed', es: 'Lo que el pasado permitía' } };
/** Today's subjects nobody could tell of in the past. */
export const NOT_THEN = ['cannabis', 'gun', 'paper', 'tip'];
/** What only the past knew as usual somewhere. `home`: how today sees it. */
export const PAST_SUBJECTS: (Subject & { home: Level })[] = [
  { id: 'slavery', theme: 'past', icon: '⛓️', home: 'x', name: { en: 'Owning people', es: 'Tener esclavos' },
    what: { en: 'Buying, owning and selling other people as slaves.', es: 'Comprar, tener y vender a otras personas como esclavas.' } },
  { id: 'sacrifice', theme: 'past', icon: '🔥', home: 'x', name: { en: 'Human sacrifice', es: 'Sacrificios humanos' },
    what: { en: 'Killing people for the gods, or to go with a dead ruler.', es: 'Matar personas para los dioses, o para acompañar a un gobernante muerto.' } },
  { id: 'expose', theme: 'past', icon: '🧺', home: 'x', name: { en: 'Leaving a newborn to its fate', es: 'Abandonar a un recién nacido' },
    what: { en: 'Leaving an unwanted baby to die, or for a stranger to take.', es: 'Dejar morir a un bebé no deseado, o dejarlo para que se lo lleve un extraño.' } },
  { id: 'feud', theme: 'past', icon: '🗡️', home: 'x', name: { en: 'Taking revenge yourself', es: 'Vengarse por mano propia' },
    what: { en: 'Avenging the killing of a relative by killing someone in return.', es: 'Vengar la muerte de un familiar matando a alguien a cambio.' } },
  { id: 'torture', theme: 'past', icon: '⛓️‍💥', home: 'x', name: { en: 'Torture in court', es: 'Tortura en los juicios' },
    what: { en: 'Hurting an accused person or a witness to get the truth.', es: 'Hacer sufrir a un acusado o a un testigo para sacarle la verdad.' } },
  { id: 'rank', theme: 'past', icon: '👑', home: 'x', name: { en: 'A rank for life', es: 'Un rango de por vida' },
    what: { en: 'Being born noble, commoner or outcast by law, with hardly any way out.', es: 'Nacer noble, plebeyo o marginado por ley, casi sin manera de salir de ahí.' } },
  { id: 'execution', theme: 'past', icon: '🪓', home: 'f', name: { en: 'Watching an execution', es: 'Ir a ver una ejecución' },
    what: { en: 'Executions held in public, with a crowd watching.', es: 'Ejecuciones en público, con gente que va a mirar.' } },
  { id: 'bride', theme: 'past', icon: '🐄', home: 'f', name: { en: 'Paying for a marriage', es: 'Pagar por un matrimonio' },
    what: { en: 'The groom’s family paying for the bride, or hers sending goods with her.', es: 'Que la familia del novio pague por la novia, o que la de ella la envíe con bienes.' } },
];
