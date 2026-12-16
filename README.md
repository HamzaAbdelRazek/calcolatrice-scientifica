# Calcolatrice Scientifica Pro

Una suite matematica e scientifica completa con GUI elegante, tema Scuro/Chiaro e **zero dipendenze esterne** (funziona completamente offline aprendo `index.html`).

## Moduli inclusi

### 1. Calcolatrice Scientifica & Grafico 2D
- Motore matematico personalizzato con parser a discesa ricorsiva (precedenza rigorosa, parentesi automatiche, moltiplicazione implicita `2π`, `3(4+5)`, `2sin(30)`, `e^-x^2`)
- Trigonometria in **DEG / RAD / GRAD** con punti esatti (`sin(180°) = 0`, `cos(90°) = 0`, controllo dominio `tan(90°)`)
- Funzioni inverse (`2nd`), iperboliche (`HYP`), logaritmi (`ln`, `log`, `log₂`), potenze, radici $n$-esime (`√`, `∛`, `ʸ√x`), fattoriale/Gamma (Lanczos), combinatoria (`nCr`, `nPr`), modulo (`mod`), percentuali intelligenti
- Notazioni **NORM / SCI / ENG**, memoria (`MC`/`MR`/`M+`/`M−`), `Ans`, cronologia persistente (`localStorage`), catalogo costanti matematiche e fisiche, supporto tastiera completo
- **Grafico interattivo $f(x)$** su `<canvas>` HiDPI con pan, zoom e mirino coordinate in tempo reale

### 2. Equazioni & Sistemi Lineari
- **Equazioni di 1°, 2° e 3° grado** ($ax^3 + bx^2 + cx + d = 0$):
  - Soluzioni reali e complesse coniugate (Cardano + formula trigonometrica di Viète per 3 radici reali distinte senza errori di arrotondamento)
  - Discriminante $\Delta$, vertice / punto di flesso, frazioni esatte e grafico del polinomio $P(x)$ con radici evidenziate
- **Sistemi lineari da 2, 3, 4 e 5 incognite**:
  - Eliminazione di Gauss-Jordan con pivoting parziale
  - Riconoscimento automatico di sistemi determinati, indeterminati ($\infty^k$ soluzioni in forma parametrica) e impossibili
  - Determinante $\det(A)$, rango e verifica residuo $\|Ax - b\|$

### 3. Algebra Matriciale (fino a 5×5)
- Matrici $A$ e $B$ configurabili ($2\times2$ fino a $5\times5$, anche rettangolari) con pulsanti rapidi (`I`, `Rnd`, `0`, scambio `A ⇄ B`, `Copia risultato → A`)
- Operazioni: $A + B$, $A - B$, $A \times B$, $k \cdot A$, $A^n$ (anche potenze negative tramite $A^{-1}$), trasposta $A^T$, determinante $\det(A)$, inversa $A^{-1}$, forma ridotta $\text{RREF}(A)$, rango, traccia e autovalori per $2\times2$

### 4. Convertitori & Bitwise
- **Basi numeriche (`DEC` · `BIN` · `HEX` · `OCT`)**: conversione simultanea in tempo reale con supporto `BigInt` per interi grandi, parti frazionarie, complemento a 2 (8/16/32/64 bit) e **Calcolatrice Bitwise** (`AND`, `OR`, `XOR`, `NOT`, `<<`, `>>`)
- **Trasformazione Angoli (`DEG` · `RAD` · `GRAD` · `DMS` · `Giri`)**: accetta espressioni come `pi/3`, mostra frazioni esatte di $\pi$, quadrante, valori `sin`/`cos`/`tan` e **Cerchio Goniometrico interattivo**
- **Unità fisiche**: Lunghezza, Massa, Temperatura, Velocità, Energia, Pressione e Dati digitali

### 5. Strumenti Matematici Avanzati
- **Analisi numerica**: derivata prima $f'(x_0)$ e seconda $f''(x_0)$ (estrapolazione di Richardson), integrale definito $\int_a^b f(x)\,dx$ (Simpson adattivo), ricerca zeri $f(x)=0$ su $[a,b]$, sommatoria $\sum$ e produttoria $\prod$
- **Numeri complessi ($\mathbb{C}$)**: operazioni in $a + bi$, potenze $z^n$, radice $\sqrt{z}$, coniugato $\bar{z}$, forma polare $r\angle\theta$, forma esponenziale $re^{i\theta}$ e **Piano di Argand-Gauss**
- **Statistica descrittiva & Regressione lineare**: media, mediana, moda, deviazione standard ($\sigma$, $s$), varianza, quartili ($Q_1, Q_3, \text{IQR}$) e retta di regressione $y = mx + q$ ($r$, $R^2$)
- **Teoria dei numeri**: scomposizione in fattori primi, test di primalità, elenco divisori, `MCD` e `mcm`

## Struttura del progetto

- `index.html` — Interfaccia multi-modulo
- `styles.css` — Design responsive con tema Scuro e Chiaro
- `math-engine.js` — Parser ed evaluator di espressioni matematiche
- `advanced-math.js` — Libreria per equazioni, sistemi, matrici, basi, angoli, unità, analisi, complessi, statistica e teoria dei numeri
- `app.js` — Controller della calcolatrice scientifica, cronologia e plotter 2D
- `advanced-ui.js` — Controller UI e visualizzazioni `<canvas>` per tutti i moduli avanzati
