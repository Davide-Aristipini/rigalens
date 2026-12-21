import type { Report, Sample, Translator } from './types';

export const samples: Sample[] = [
  {
    id: 'total', name: 'checkout.ts', language: 'TypeScript',
    code: `type Item = { price: number; qty: number };

export function calculateTotal(items: Item[]) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.qty;
  }
  return total;
}`,
  },
  {
    id: 'average', name: 'metrics.py', language: 'Python',
    code: `def average(values):
    total = sum(values)
    return total / len(values)`,
  },
  {
    id: 'sort', name: 'leaderboard.js', language: 'JavaScript',
    code: `export function topScores(scores) {
  return scores.sort().slice(0, 3);
}`,
  },
];

export function demoReport(sample: Sample, t: Translator): Report {
  const base = {
    id: `demo-${sample.id}`, provider: 'demo', task: 'review', language: sample.language,
    model: sample.name, created_at: `2026-01-01T10:0${samples.length - samples.indexOf(sample)}:00Z`,
  };
  switch (sample.id) {
    case 'total':
      return {
        ...base,
        summary: t('The loop is easy to follow. Check the quantity and handle monetary values in cents.',
          'Il ciclo è chiaro. Controlla la quantità e gestisci gli importi in centesimi.'),
        suggestions: [
          {
            title: t('Validate item quantities', 'Convalida le quantità'),
            detail: t('A negative quantity can lower the order total. Reject non-positive or fractional quantities before adding each item.',
              'Una quantità negativa può ridurre il totale. Rifiuta le quantità non positive o frazionarie prima di aggiungere ogni articolo.'),
            before: '    total += item.price * item.qty;',
            after: `    if (!Number.isSafeInteger(item.qty) || item.qty <= 0) {
      throw new RangeError("Invalid quantity");
    }
    total += item.price * item.qty;`,
          },
          {
            title: t('Use integer cents for prices', 'Usa centesimi interi per i prezzi'),
            detail: t('Floating-point prices can accumulate rounding errors. Have callers pass integer cents and return the total in cents. Check that the total stays in the safe integer range.',
              'I decimali possono accumulare errori di arrotondamento. Usa centesimi interi in ingresso e in uscita. Verifica che il totale resti nel limite degli interi sicuri.'),
            before: 'type Item = { price: number; qty: number };\n    total += item.price * item.qty;',
            after: 'type Item = { priceCents: number; qty: number };\n    total += item.priceCents * item.qty;',
          },
        ],
      };
    case 'average':
      return {
        ...base,
        summary: t('Define how the function handles missing observations.', 'Definisci il comportamento in assenza di osservazioni.'),
        suggestions: [{
          title: t('Handle an empty list', 'Gestisci una lista vuota'),
          detail: t('With no observations the divisor is zero. Raise a clear exception so the caller can distinguish missing data from a real average of zero.',
            'Senza osservazioni il divisore è zero. Con un’eccezione chiara il chiamante distingue i dati mancanti da una media pari a zero.'),
          before: sample.code,
          after: `def average(values):
    if not values:
        raise ValueError("No observations")
    return sum(values) / len(values)`,
        }],
      };
    default:
      return {
        ...base,
        summary: t('Sort numbers in descending order and preserve the original list.', 'Ordina i numeri in ordine decrescente e conserva la lista originale.'),
        suggestions: [{
          title: t('Compare scores numerically', 'Confronta i punteggi numericamente'),
          detail: t('Default sorting compares strings: 10 comes before 2. Copy the array before sorting so other views keep their ordering.',
            'L’ordinamento predefinito confronta stringhe: 10 precede 2. Copia l’array prima di ordinarlo per preservare l’ordine nelle altre viste.'),
          before: '  return scores.sort().slice(0, 3);',
          after: '  return [...scores].sort((a, b) => b - a).slice(0, 3);',
        }],
      };
  }
}
