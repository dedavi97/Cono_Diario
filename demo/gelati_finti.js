// Gelati inventati, sempre gli stessi, per test e prove. Mai dati veri qui.
import { creaGelato, dataOraLocale, ordinaRecenti } from '../js/modello.js';

const GUSTI = ['Pistacchio', 'Limone', 'Nocciola', 'Fior di latte', 'Fragola', 'Stracciatella', 'Caffè', 'Mango', 'Cioccolato fondente'];
const GELATERIE = ['Gelateria Uno', 'Gelateria Due', 'Il Cono Finto', ''];

export function gelatiFinti(adesso, quanti = 60) {
  let seme = 7;
  const caso = (n) => { seme = (seme * 1103515245 + 12345) % 2147483648; return Math.floor((seme / 2147483648) * n); };
  const gelati = [];
  for (let i = 0; i < quanti; i += 1) {
    const quando = new Date(adesso - (i * 9 + caso(8)) * 86400000 - caso(8) * 3600000);
    const formato = ['cono', 'cono', 'coppetta', 'coppetta', 'confezionato', 'altro'][caso(6)];
    const gusti = formato === 'confezionato' ? ['Stecco alla panna']
      : [...new Set(Array.from({ length: 1 + caso(3) }, () => GUSTI[Math.min(caso(9), caso(9))]))];
    gelati.push(creaGelato({
      formato, quando: dataOraLocale(quando), tipoAltro: ['Frappè', 'Granita'][caso(2)],
      gusti: gusti.map((nome) => ({ nome, voto: caso(5) ? 4 + caso(7) : null })),
      gelateria: formato === 'confezionato' ? '' : GELATERIE[caso(4)],
      prezzo: caso(6) ? `${2 + caso(3)},50` : '', votoCono: caso(2) ? 5 + caso(5) : null,
    }, { id: `finto-${i}`, adesso }).gelato);
  }
  return ordinaRecenti(gelati);
}
