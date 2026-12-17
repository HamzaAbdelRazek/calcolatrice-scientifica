# Calcolatrice Scientifica Pro — Suite Completa per Analisi 1, 2, 3 e 4

Una suite matematica, ingegneristica e universitaria completa con GUI elegante, tema Scuro/Chiaro e **zero dipendenze esterne** (funziona completamente offline aprendo `index.html`).

## Moduli inclusi

### 1. Calcolatrice Scientifica & Grafico 2D
- Motore matematico personalizzato con parser a discesa ricorsiva (precedenza rigorosa, parentesi automatiche, moltiplicazione implicita `2π`, `3(4+5)`, `2sin(30)`, `e^-x^2`)
- Trigonometria in **DEG / RAD / GRAD** con punti esatti (`sin(180°) = 0`, `cos(90°) = 0`, controllo dominio `tan(90°)`)
- Funzioni inverse (`2nd`), iperboliche (`HYP`), logaritmi (`ln`, `log`, `log₂`), potenze, radici $n$-esime (`√`, `∛`, `ʸ√x`), fattoriale/Gamma (Lanczos), combinatoria (`nCr`, `nPr`), modulo (`mod`), percentuali intelligenti
- Notazioni **NORM / SCI / ENG**, memoria (`MC`/`MR`/`M+`/`M−`), `Ans`, cronologia persistente (`localStorage`), costanti matematiche e fisiche, supporto tastiera e **Grafico interattivo $f(x)$** su `<canvas>` HiDPI

### 2. Equazioni & Sistemi Lineari
- **Equazioni di 1°, 2° e 3° grado** ($ax^3 + bx^2 + cx + d = 0$): radici reali e complesse coniugate (Cardano + Viète), discriminante $\Delta$, vertice / flesso, frazioni esatte e grafico $P(x)$ con radici evidenziate
- **Sistemi lineari da 2, 3, 4 e 5 incognite**: Gauss-Jordan con pivoting parziale, riconoscimento sistemi determinati / indeterminati ($\infty^k$ in forma parametrica) / impossibili, $\det(A)$, rango e residuo $\|Ax - b\|$

### 3. Algebra Matriciale (fino a 5×5)
- Matrici $A$ e $B$ configurabili ($2\times2$ fino a $5\times5$, anche rettangolari) con `I`, `Rnd`, `0`, scambio `A ⇄ B` e *Copia risultato → A*
- Operazioni: $A + B$, $A - B$, $A \times B$, $k \cdot A$, $A^n$ (anche potenze negative), $A^T$, $\det(A)$, $A^{-1}$, $\text{RREF}(A)$, rango, traccia e autovalori $2\times2$

### 4. Convertitori & Bitwise
- **Basi numeriche (`DEC` · `BIN` · `HEX` · `OCT`)**: conversione simultanea con `BigInt`, parti frazionarie, complemento a 2 (8/16/32/64 bit) e **Calcolatrice Bitwise** (`AND`, `OR`, `XOR`, `NOT`, `<<`, `>>`)
- **Trasformazione Angoli (`DEG` · `RAD` · `GRAD` · `DMS` · `Giri`)**: accetta espressioni come `pi/3`, frazioni esatte di $\pi$, `sin`/`cos`/`tan` e **Cerchio Goniometrico interattivo**
- **Unità fisiche**: Lunghezza, Massa, Temperatura, Velocità, Energia, Pressione e Dati digitali

### 5. Analisi Matematica 1, 2, 3 e 4 (Risolutori Interattivi)
- **Analisi 1**:
  - **Derivazione Simbolica $d/dx$**: calcola analiticamente $f'(x)$ e $f''(x)$ con semplificazione algebrica, regole applicate e valutazione in $x_0$
  - **Calcolatore Limiti**: limite sinistro $x_0^-$, destro $x_0^+$, bilatero e all'infinito ($\pm\infty$)
  - **Polinomio di Taylor / McLaurin $T_n(x)$** fino al 6° ordine
  - **Integrali definiti** $\int_a^b f(x)\,dx$ (Simpson adattivo), ricerca zeri $f(x)=0$, sommatorie $\sum$ e produttorie $\prod$
- **Analisi 2**:
  - **Calcolo multivariato $f(x, y)$**: derivate parziali simboliche e numeriche, gradiente $\nabla f$, matrice Hessiana $H$, $\det(H)$, Laplaciano $\Delta f$, classificazione punti stazionari (minimo, massimo, sella) e **Integrale Doppio** $\iint f(x, y)\,dx\,dy$
  - **Equazioni Differenziali (EDO)**: soluzione analitica generale + problema di Cauchy per $ay'' + by' + cy = 0$ e integratore **Runge-Kutta 4° ordine (RK4)** per $y' = f(x, y)$ con grafico interattivo
- **Analisi 3 & 4**:
  - **Serie di Fourier su $[-L, L]$**: coefficienti $a_0, a_n, b_n$ e grafico comparativo $f(x)$ vs $S_N(x)$
  - **Trasformata di Laplace numerica** $\mathcal{L}\{f(t)\}(s) = \int_0^\infty f(t)e^{-st}\,dt$

### 6. Formulario Completo Ricercabile (Analisi 1 · 2 · 3 · 4)
Oltre **120 formule** ricercabili istantaneamente con copia in un clic:
- Regole di derivazione e tabella completa delle derivate fondamentali
- Tecniche di integrazione (parti, sostituzione, parametriche) e tabella completa degli integrali notevoli
- Limiti notevoli, gerarchia degli infiniti, sviluppi di Taylor-McLaurin e criteri delle serie
- Operatori differenziali ($\nabla, \nabla\cdot, \nabla\times, \Delta$), cambi di coordinate, teoremi di **Green, Stokes e Gauss**, EDO
- Analisi complessa (Eulero, Cauchy-Riemann, **Teorema dei Residui**), **Serie e Trasformata di Fourier**, **Tabella Trasformate di Laplace**, **EDP canoniche**, **Spazi di Hilbert/Banach**, **Distribuzioni ($\delta$ di Dirac)** e **Funzioni $\Gamma$ e $B$**

### 7. Numeri Complessi, Statistica & Teoria dei Numeri
- **Numeri complessi ($\mathbb{C}$)** con forma cartesiana/polare/esponenziale e **Piano di Argand-Gauss**
- **Statistica descrittiva** (media, mediana, moda, $\sigma$, $s$, varianza, quartili, IQR) & **Regressione lineare** ($y = mx + q$, $r$, $R^2$)
- **Teoria dei numeri**: fattorizzazione in numeri primi, primalità, elenco divisori, `MCD` e `mcm`

## Struttura del progetto

- `index.html` — Interfaccia multi-modulo responsive (ottimizzata per PC, tablet e mobile)
- `styles.css` — Design adattivo fluido (`max-width: 1460px`) con tema Scuro e Chiaro
- `chart-kit.js` — Motore grafico HiDPI condiviso (`ResizeObserver`, griglie cartesiane con tick e legende, crosshair interattivo)
- `math-engine.js` — Parser AST ed evaluator multivariabile (`x, y, z, t, k`)
- `advanced-math.js` — Equazioni, sistemi, matrici, basi, angoli, unità, complessi, statistica e teoria dei numeri
- `analisi-engine.js` — Derivazione simbolica, limiti, Taylor, multivariata, EDO, Fourier, Laplace e catalogo Formulario
- `app.js` — Controller della calcolatrice scientifica, cronologia e plotter 2D
- `advanced-ui.js` — Controller UI per Equazioni ($P(x)$ interattivo), Sistemi, Matrici, Convertitori (Cerchio Goniometrico interattivo), Complessi (Piano di Argand-Gauss) e Statistica
- `analisi-ui.js` — Controller UI per Analisi 1–4 (EDO con campo di direzioni, Serie di Fourier interattiva) e Formulario ricercabile
