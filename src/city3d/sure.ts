// "How sure are we?" in words (Phase 5, step 2, docs/pompeii-3d-plan.md): the four colours of the view of that name
// (materials.ts), and what is known of each kind of building, for its card (viewer.ts).
import { L } from '../app/i18n';

/** The four, from the surest: their names and what they mean. */
export const sureClasses = (): [string, string][] => [
  [L('Survives today', 'Se conserva hoy'), L('It still stands in the ruins, or lies where it was found.', 'Sigue en pie en las ruinas, o está donde se encontró.')],
  [L('Excavated and recorded', 'Excavado y documentado'), L('Its place and its outline come from the excavations; what is missing is completed.', 'Su lugar y su contorno vienen de las excavaciones; lo que falta está completado.')],
  [L('Like other buildings of the time', 'Como otros edificios de la época'), L('Worked out from buildings of the same kind that are better preserved.', 'Deducido de edificios del mismo tipo mejor conservados.')],
  [L('Imagined', 'Imaginado'), L('Nobody knows. It is made up, so that the town is whole.', 'Nadie lo sabe. Es inventado, para que la ciudad esté completa.')],
];

/** What the drawing of a mapped building rests on, by its kind; none for a kind that has nothing of its own to say. */
export function evidence(kind: string): string {
  switch (kind) {
    case 'forum': return L('The square’s outline and the places of many columns are from the excavations. How the colonnades looked higher up is reconstructed.', 'El contorno de la plaza y el lugar de muchas columnas vienen de las excavaciones. Cómo eran los pórticos más arriba está reconstruido.');
    case 'basilica': return L('Its columns stand where they were found. How high the hall was and how it was roofed is reconstructed.', 'Sus columnas están donde se encontraron. Qué altura tenía la sala y cómo era su techo está reconstruido.');
    case 'temple': return L('Its outline is from the excavations. The columns, the walls and the roof follow other temples of the time.', 'Su contorno viene de las excavaciones. Las columnas, los muros y el tejado siguen a otros templos de la época.');
    case 'theatre': return L('Its place is from the excavations, and part of the steps still stands. The stage and the upper rows are reconstructed.', 'Su lugar viene de las excavaciones, y parte de las gradas sigue en pie. El escenario y las filas altas están reconstruidos.');
    case 'amphitheatre': return L('The building still stands, and its outline and arena are mapped. The rows of seats are drawn more evenly than they were.', 'El edificio sigue en pie, y su contorno y su arena están en los mapas. Las filas de asientos están dibujadas más regulares de lo que eran.');
    case 'baths': return L('Its outline is from the excavations. The rooms, the vaults and the roofs are drawn in simple forms.', 'Su contorno viene de las excavaciones. Las salas, las bóvedas y los tejados están dibujados en formas simples.');
    case 'palaestra': case 'palaestra-large': case 'quadriporticus': return L('The court is from the excavations. The colonnade round it follows other courts of the town.', 'El patio viene de las excavaciones. El pórtico que lo rodea sigue a otros patios de la ciudad.');
    case 'shop': case 'bar': case 'bakery': case 'fullery': return L('Its outline is from the excavations. What stands on the counter and hangs before the door is imagined.', 'Su contorno viene de las excavaciones. Lo que hay en el mostrador y ante la puerta es imaginado.');
    default: return '';
  }
}
