// The original snippets and prepared reviews come from the same fixtures as the app.
// The expanded edits below make the assumptions and edge cases explicit.
export const examples = {
  total: {
    line: 6,
    fixed: `type Item = { priceCents: number; qty: number };

export function calculateTotal(items: Item[]) {
  let total = 0;
  for (const { priceCents, qty } of items) {
    if (!Number.isSafeInteger(qty) || qty <= 0) {
      throw new RangeError("Invalid quantity");
    }
    if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
      throw new RangeError("Invalid price");
    }
    total += priceCents * qty;
    if (!Number.isSafeInteger(total)) {
      throw new RangeError("Total out of range");
    }
  }
  return total;
}`,
    en: {
      slug: 'typescript-cart-total-integer-cents',
      label: 'Cart totals in cents', title: 'TypeScript code review: calculate cart totals in cents',
      heading: 'Review a TypeScript shopping cart total',
      description: 'Fix rounding errors in a TypeScript checkout function. Validate quantities, switch to integer cents and test the safe range for order totals.',
      intro: 'A checkout function can have the right TypeScript types and still accept half a ticket or a negative order quantity. This example assumes whole units and prices in a currency with two decimal places.',
      why: 'With floating-point prices, 0.1 plus 0.2 can yield 0.30000000000000004. Rounding just the display leaves the internal number unchanged. Carry integer cents from the source of the price to the final display.',
      tradeoff: 'This change affects the callers. Rename the field and change the input at the same time. A caller that sends 19 instead of 1900 would charge nineteen cents. If your store sells goods by weight, define an appropriate unit first.',
      cases: [
        ['[{ priceCents: 199, qty: 3 }]', '597 cents'],
        ['[{ priceCents: 50, qty: -1 }]', 'RangeError: invalid quantity'],
        ['[{ priceCents: 100, qty: 0.5 }]', 'RangeError: invalid quantity'],
        ['[]', '0 cents'],
      ],
      next: 'Add a boundary test with Number.MAX_SAFE_INTEGER and two units. Confirm that the function rejects an order that would lose integer precision.',
    },
    it: {
      slug: 'typescript-totale-carrello-centesimi',
      label: 'Totale del carrello in centesimi', title: 'TypeScript: calcolare il totale del carrello in centesimi',
      heading: 'Code review di un carrello in TypeScript',
      description: 'Evita gli errori di arrotondamento nel carrello. Convalida le quantità e calcola il totale in centesimi interi con controlli e casi di prova.',
      intro: 'Una funzione con tipi TypeScript corretti può accettare mezzo biglietto o una quantità negativa. In questo esempio vendiamo pezzi interi e usiamo una valuta con due cifre decimali.',
      why: 'Con i numeri in virgola mobile, la somma di 0.1 e 0.2 può dare 0.30000000000000004. Arrotondare il numero sullo schermo lascia invariato il valore interno. Usa centesimi interi dalla sorgente del prezzo fino alla visualizzazione finale.',
      tradeoff: 'Questa modifica riguarda anche chi chiama la funzione. Rinomina il campo e aggiorna insieme i dati in ingresso. Se invii 19 al posto di 1900, il prezzo diventa diciannove centesimi. Per prodotti venduti a peso scegli prima un’unità adeguata.',
      cases: [
        ['[{ priceCents: 199, qty: 3 }]', '597 centesimi'],
        ['[{ priceCents: 50, qty: -1 }]', 'RangeError: quantità non valida'],
        ['[{ priceCents: 100, qty: 0.5 }]', 'RangeError: quantità non valida'],
        ['[]', '0 centesimi'],
      ],
      next: 'Aggiungi una prova con Number.MAX_SAFE_INTEGER e due pezzi. Controlla che il calcolo si interrompa prima di restituire un intero impreciso.',
    },
  },
  average: {
    line: 3,
    fixed: `def average(values):
    if not values:
        raise ValueError("No observations")
    return sum(values) / len(values)`,
    en: {
      slug: 'python-average-empty-list',
      label: 'An empty list in Python', title: 'Python code review: average of an empty list',
      heading: 'How should a Python average handle an empty list?',
      description: 'Prevent a ZeroDivisionError when calculating the average of a Python list. Compare a clear ValueError with returning None and test a real zero.',
      intro: 'A dashboard receives a list of readings every minute. A missing batch and a batch that averages to zero need different labels. The difference starts in a three-line Python function.',
      why: 'For an empty list, sum returns 0 and len returns 0. The division raises ZeroDivisionError. A guard at the start can tell the caller exactly which assumption failed: there were no observations.',
      tradeoff: 'Use ValueError when an empty list breaks the contract. If a missing batch is normal, return None and have the caller display “No data”. Keep the return type and every caller consistent. This example expects a list, not a generator.',
      cases: [
        ['average([2, 4, 6])', '4.0'],
        ['average([-1, 1])', '0.0 (a valid reading)'],
        ['average([5])', '5.0'],
        ['average([])', 'ValueError: No observations'],
      ],
      next: 'Test the caller too. For a missing batch it should show a gap or an explicit label. For a real zero it should draw a point at zero.',
    },
    it: {
      slug: 'python-media-lista-vuota',
      label: 'Una lista vuota in Python', title: 'Python: calcolare la media di una lista vuota',
      heading: 'Come gestire una lista vuota nel calcolo della media in Python?',
      description: 'Evita ZeroDivisionError nel calcolo della media di una lista Python. Confronta ValueError e None e verifica il comportamento quando la media è zero.',
      intro: 'Una dashboard riceve una lista di misurazioni ogni minuto. Dati mancanti e dati con media pari a zero richiedono etichette diverse. La distinzione comincia in una funzione Python di tre righe.',
      why: 'Con una lista vuota, sum restituisce 0 e len restituisce 0. La divisione genera ZeroDivisionError. Un controllo all’inizio della funzione permette di comunicare il motivo preciso: non ci sono osservazioni.',
      tradeoff: 'Usa ValueError se una lista vuota viola il contratto della funzione. Se è normale ricevere un intervallo senza dati, puoi restituire None e mostrare “Dati mancanti”. Adegua il tipo di ritorno e tutti i chiamanti. Qui l’ingresso previsto è una lista.',
      cases: [
        ['average([2, 4, 6])', '4.0'],
        ['average([-1, 1])', '0.0 (misurazione valida)'],
        ['average([5])', '5.0'],
        ['average([])', 'ValueError: No observations'],
      ],
      next: 'Verifica anche la dashboard. Per un intervallo senza misurazioni dovrebbe mostrare una pausa o un’etichetta esplicita. Per una media nulla dovrebbe disegnare un punto sullo zero.',
    },
  },
  sort: {
    line: 2,
    fixed: `export function topScores(scores) {
  return [...scores].sort((a, b) => b - a).slice(0, 3);
}`,
    en: {
      slug: 'javascript-sort-numbers-without-mutation',
      label: 'Numeric sorting in JavaScript', title: 'JavaScript: sort numbers without changing the array',
      heading: 'Sort JavaScript scores without changing the original array',
      description: 'See why Array.sort() places 10 before 2. Compare numeric scores in descending order and preserve the original JavaScript array for other views.',
      intro: 'A leaderboard needs the top three scores. A second view shows the scores in the order they arrived. A single call to sort() can give both views the wrong result.',
      why: 'Without a comparator, JavaScript compares string representations. For [2, 10, 7, 45], that gives [10, 2, 45, 7]. The method also changes the array in place, so the second view loses the original order.',
      tradeoff: 'The spread creates a shallow copy. Subtracting a from b orders finite numbers from high to low. If your runtime supports toSorted(), scores.toSorted((a, b) => b - a) also creates a new array. Decide how to treat missing or non-numeric inputs before sorting.',
      cases: [
        ['topScores([2, 10, 7, 45])', '[45, 10, 7]'],
        ['topScores([7, 7, 2, 1])', '[7, 7, 2]'],
        ['topScores([4])', '[4]'],
        ['topScores([])', '[]'],
      ],
      next: 'Keep a copy of the input in the test. After calling topScores, compare the input against that copy as well as checking the three returned scores.',
    },
    it: {
      slug: 'javascript-ordinare-numeri-senza-modificare-array',
      label: 'Ordinamento numerico in JavaScript', title: 'JavaScript: ordinare numeri senza modificare l’array',
      heading: 'Ordinare i punteggi in JavaScript conservando l’array originale',
      description: 'Scopri perché Array.sort() mette 10 prima di 2. Ordina i numeri in senso decrescente senza alterare l’array JavaScript condiviso con altre viste.',
      intro: 'Una classifica mostra i tre punteggi migliori. Un’altra vista mostra i punteggi nell’ordine di arrivo. Una sola chiamata a sort() può produrre risultati sbagliati in entrambe le viste.',
      why: 'Senza una funzione di confronto, JavaScript confronta i valori come stringhe. Con [2, 10, 7, 45] il risultato è [10, 2, 45, 7]. Inoltre sort() modifica direttamente l’array, quindi l’altra vista perde l’ordine iniziale.',
      tradeoff: 'L’operatore spread crea una copia superficiale. Sottrarre a da b ordina i numeri finiti dal più grande al più piccolo. Se disponibile, anche scores.toSorted((a, b) => b - a) crea un nuovo array. Decidi prima come trattare dati mancanti o non numerici.',
      cases: [
        ['topScores([2, 10, 7, 45])', '[45, 10, 7]'],
        ['topScores([7, 7, 2, 1])', '[7, 7, 2]'],
        ['topScores([4])', '[4]'],
        ['topScores([])', '[]'],
      ],
      next: 'Nel test conserva una copia dell’array iniziale. Dopo la chiamata a topScores verifica i tre punteggi restituiti e confronta l’array di ingresso con la copia.',
    },
  },
};
