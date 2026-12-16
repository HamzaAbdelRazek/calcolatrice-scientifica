# Calcolatrice Scientifica

Una calcolatrice scientifica moderna con interfaccia elegante, zero dipendenze esterne e motore matematico personalizzato.

## Funzionalità principali

- **Motore matematico personalizzato** (`math-engine.js`) con parser a discesa ricorsiva:
  - Precedenza rigorosa degli operatori, parentesi annidate e chiusura automatica
  - Moltiplicazione implicita (`2π`, `3(4+5)`, `2sin(30)`, `e^-x^2`)
  - Trigonometria in **DEG / RAD / GRAD** con punti esatti (`sin(180°) = 0`, `cos(90°) = 0`, dominio di `tan(90°)`)
  - Funzioni inverse (`2nd`) e iperboliche (`HYP`)
  - Logaritmi (`ln`, `log`, `log₂`), potenze (`x²`, `x³`, `xʸ`, `eˣ`, `10ˣ`, `2ˣ`), radici (`√`, `∛`, `ʸ√x`)
  - Fattoriale e funzione Gamma (approssimazione di Lanczos), combinatoria (`nCr`, `nPr`), modulo (`mod`), percentuali intelligenti
  - Formattazione **NORM / SCI / ENG** con precisione a 13 cifre significative
- **Grafico interattivo $f(x)$** su `<canvas>` ad alta densità (HiDPI) con pan, zoom, mirino coordinate in tempo reale e selettore `RAD`/`DEG`
- **Cronologia persistente** (`localStorage`) con ricaricamento rapido di espressioni e risultati
- **Costanti matematiche e fisiche** pronte all'inserimento con un clic
- **Memoria** (`MC`, `MR`, `M+`, `M−`) e variabile `Ans`
- **Tema Scuro / Chiaro** commutabile e **supporto completo da tastiera**

## Utilizzo

Apri direttamente `index.html` in qualsiasi browser moderno — non è richiesto alcun processo di build o server.

## Struttura del progetto

- `index.html` — Layout dell'applicazione
- `styles.css` — Stili responsive e temi Scuro / Chiaro
- `math-engine.js` — Tokenizer, parser AST, valutatore e formattatore numerico
- `app.js` — Controller UI, cronologia, costanti e plotter 2D
