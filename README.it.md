# The Circle Card

[English](README.md)

![Due anelli LED con un arcobaleno, una cometa e una lancetta](images/the-circle.svg)

Card Lovelace per il componente ESPHome [The Circle](https://github.com/dvbit/the-circle). Mostra gli anelli dal vivo e permette di comporre i profili con primitive semplici, senza scrivere YAML.

## Cosa fa

- Disegna gli anelli come li disegna la scheda, livello per livello.
- Seleziona, attiva e rinomina i 10 profili.
- Modifica ogni livello: primitiva, parametri, fino a quattro colori, luminosità, entità e colori che cambiano con il valore.
- Modifica le regole di un profilo: cicalino, luce, radar, presenza e attivazione.
- Mostra un'animazione di ogni primitiva dove la si sceglie. Se il dispositivo chiede meno movimento, mostra un'immagine fissa.
- Parla inglese, francese, italiano, spagnolo e tedesco, secondo la lingua di Home Assistant.

[Schermate](#schermate) · [Installazione](#installazione) · [Configurazione](#configurazione) · [Come funziona](#come-funziona) · [Creare un profilo](#creare-un-profilo) · [Primitive](#primitive) · [Profili combinati](#profili-combinati)

## Schermate

| La card: anelli dal vivo, profili, livelli e regole | La scelta di una primitiva |
|:---:|:---:|
| ![La card: anelli dal vivo, profili, livelli e regole](images/screenshots/card-it.png) | ![La scelta di una primitiva](images/screenshots/primitives-it.png) |

| Modifica di un livello: un conto alla rovescia di nove minuti | Modifica di una regola: il campanello mostra il suo profilo per 30 secondi |
|:---:|:---:|
| ![Modifica di un livello: un conto alla rovescia di nove minuti](images/screenshots/layer-it.png) | ![Modifica di una regola: il campanello mostra il suo profilo per 30 secondi](images/screenshots/rule-it.png) |

## Requisiti

- Componente The Circle **2.1 o successivo**, con il sensore testuale `profiles_list` e le azioni `get_profiles` e `get_profile` (vedi "Esportazione JSON" nel suo README).
- Componente The Circle **3.0 o successivo** per avere 10 livelli per anello. Con uno precedente la card ne mostra 6.
- Componente The Circle **3.1 o successivo** per Quando, Maschera, Ruota e Tacche. Con uno precedente la card non le propone.
- Componente The Circle **3.2 o successivo** per Ripeti, Onda, Conto alla rovescia e Serie.
- Componente The Circle **3.3 o successivo** per la regola Attiva profilo, **3.4 o successivo** per scegliere che cosa la fa partire. Con uno precedente la card non li propone.

## Installazione

### HACS

1. In HACS apri il menu e scegli **Archivi digitali personalizzati** (Custom repositories).
2. Aggiungi `https://github.com/dvbit/the-circle-card` con tipo **Dashboard**.
3. Installa **The Circle Card** e ricarica il browser.

### Manuale

1. Copia `the-circle-card.js` in `/config/www/`.
2. Aggiungilo come risorsa della plancia:

```yaml
resources:
  - url: /local/the-circle-card.js
    type: module
```

## Configurazione

```yaml
type: custom:the-circle-card
profiles_entity: sensor.the_circle_profiles_list
device: the_circle
```

| Chiave | Obbligatoria | Descrizione |
|--------|--------------|-------------|
| `profiles_entity` | Sì | Il sensore testuale `profiles_list`. La card rilegge i profili quando cambia. Il suo ID può contenere l'area, per esempio `sensor.cucina_the_circle_profiles_list` |
| `device` | No | Nome del dispositivo ESPHome, usato per chiamare le sue azioni (predefinito `the_circle`) |

## Come funziona

### Profili, anelli e livelli

Un **profilo** è un'immagine completa per tutti gli anelli. Sono 10 e se ne vede uno alla volta. Ogni profilo ha:

- per ogni **anello** (Inner Aura, Outer Aura e il facoltativo Inner Glow), fino a 10 **livelli**;
- fino a cinque **regole**, che valgono per tutto il profilo: un suono, tre condizioni per mostrarlo e un sensore che lo richiama.

Un livello contiene una **primitiva**: un disegno semplice, come un punto o una barra, oppure una modifica ad altri livelli, come una rotazione. Ha i suoi parametri, colori e luminosità, e può seguire un'entità di Home Assistant.

```
Profilo "Orologio"
├── Inner Aura
│   ├── livello 1   Tacche   il quadrante
│   ├── livello 2   Punto    ore,    legato all'angolo delle ore
│   └── livello 3   Punto    minuti, legato all'angolo dei minuti
├── Outer Aura
│   └── livello 1   Scia     avanzamento del forno, legato a un sensore
└── Regole          solo sotto i 200 lux
```

### L'ordine di disegno

Ogni anello viene ridisegnato molte volte al secondo. Parte spento, poi i suoi livelli vengono disegnati uno dopo l'altro, dal primo all'ultimo. **Ogni livello copre quello che c'è già.** I colori non si mescolano: dove due livelli accendono lo stesso LED, vince l'ultimo. I LED che un livello non tocca restano come sotto.

| ![1. Tinta unita](images/step-build-1.svg) | ![+ 2. Tacche](images/step-build-2.svg) | ![+ 3. Punto, ore](images/step-build-3.svg) | ![+ 4. Punto, minuti](images/step-build-4.svg) |
|:-:|:-:|:-:|:-:|
| 1. Tinta unita | + 2. Tacche | + 3. Punto, ore | + 4. Punto, minuti |

Metti quindi prima gli sfondi e per ultimo ciò che conta di più. Con il livello Tinta unita alla fine, coprirebbe tutto l'orologio:

| ![Tacche, Punto, Punto, Tinta unita](images/step-build-5.svg) |
|:-:|
| Tacche, Punto, Punto, Tinta unita |

### Primitive che agiscono su altri livelli

Cinque primitive non disegnano nulla da sole:

- **Maschera**, **Ruota**, **Ripeti** e **Onda** modificano tutto ciò che sta **sotto** di loro sullo stesso anello, com'è in quel momento. Quello che viene dopo resta com'è.
- **Quando** decide se disegnare i livelli **successivi**.

La posizione di questi livelli cambia quindi il risultato:

| ![Arcobaleno, Tacche](images/step-order-1.svg) | ![Arcobaleno, Maschera, Tacche: le tacche restano tutte](images/step-order-2.svg) | ![Arcobaleno, Tacche, Maschera: nasconde anche le tacche](images/step-order-3.svg) |
|:-:|:-:|:-:|
| Arcobaleno, Tacche | Arcobaleno, **Maschera**, Tacche: le tacche restano tutte | Arcobaleno, Tacche, **Maschera**: nasconde anche le tacche |

Un anello non agisce mai su un altro. Per mostrare qualcosa per un po' sopra un orologio, metti Quando e i suoi livelli dopo l'orologio.

### Angoli ed entità

Gli angoli partono da ore 12 in senso orario: 90° è ore 3, 180° è ore 6.

Se colleghi un livello a un'entità, il suo valore diventa un angolo. Scegli tu un **intervallo**: il primo valore è 0° e il secondo 360°. Con l'intervallo da 0 a 6000, una potenza di 1500 W riempie un quarto dell'anello. I valori fuori intervallo si fermano agli estremi.

| Primitiva | Cosa imposta l'entità |
|---|---|
| Punto | la posizione |
| Arco, Scia, Sfumatura | la lunghezza, dall'angolo iniziale |
| Maschera | la lunghezza dell'arco |
| Ruota | una rotazione in più, da 0° a 360° |
| Onda, modo 2 | la luminosità |
| Soglie | il colore, e la posizione o la lunghezza |
| Segmenti | il primo valore, così com'è |
| Quando, Conto alla rovescia, Serie | vedi le loro sezioni: non usano l'intervallo |
| Tinta unita, Respiro, Rotazione, Lampeggio, Scintille, Cometa | solo il colore, con il colore in base al valore |

Gli stati a parole valgono come numeri: `on`, `home`, `open`, `locked`, `heat` e `armed_away` sono 1; `opening`, `closing` e `armed_home` sono 0,5; `triggered` e `cool` sono 2; `auto` è 3; ogni altra parola è 0. Se l'entità non è disponibile, i primi 13 tipi usano l'inizio dell'intervallo, quelli successivi non disegnano o non fanno nulla.

Se un'entità appena collegata resta a 0, ricarica una volta l'integrazione ESPHome del dispositivo: Home Assistant invia le entità nuove alla scheda solo quando si collega.

### Colore in base al valore

Un livello collegato a un'entità può prendere il colore dal valore. Due limiti creano tre zone: sotto il primo, tra i due, e dal secondo in su. Usano il valore reale, non l'angolo. Per esempio i limiti 2000 e 4500 rendono una barra di potenza verde fino a 2000 W, gialla fino a 4500 W e rossa oltre.

Sostituisce il primo colore del livello e funziona con Punto, Arco, Scia, Tinta unita, Sfumatura, Segmenti, Respiro, Rotazione, Lampeggio, Scintille, Cometa e Conto alla rovescia. Soglie e Serie lo usano sempre.

### Regole

Le regole appartengono al profilo, non a un anello. Quelle di luce, radar e presenza devono essere tutte vere, altrimenti tutti gli anelli restano spenti. La regola del cicalino suona soltanto, e solo per il profilo mostrato.

La regola di attivazione è diversa: vale per tutti i profili, anche per quelli non in mostra. Quando il suo sensore la attiva, il suo profilo prende il posto di quello sugli anelli, e poi glielo restituisce.

## Creare un profilo

Per esempio, la lancetta delle ore di un orologio:

1. Scegli un profilo e un anello.
2. Clicca un livello vuoto e scegli **Punto**.
3. Scrivi `sensor.the_circle_clock_hour_angle`, da `0` a `360`, e clicca **Applica**.
4. Fai lo stesso sul livello successivo con l'angolo dei minuti, `sensor.the_circle_clock_min_angle`.
5. Clicca **Salva sulla scheda** per conservare il profilo dopo un riavvio.

Questi due sensori sono in `ha_package_the_circle.yaml` del [componente](https://github.com/dvbit/the-circle). Il suo README ha anche tutti gli esempi in YAML, pronti da eseguire.

Nell'anteprima Quando mostra i suoi livelli come sulla scheda, e sempre mentre modifichi lui o uno di loro. Un avviso iniziato prima di aprire la card non si vede. Il conto alla rovescia usa il momento in cui Home Assistant ha visto accendersi l'entità; mentre lo modifichi e non è in corso, l'anteprima lo mostra in parte vuoto.

## Primitive

Le primitive per i livelli sono 21, più 5 regole. Clicca un nome per le impostazioni e gli esempi.

**Forme**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Punto](images/dot.svg)<br>**[Punto](#punto)** | ![Arco](images/arc.svg)<br>**[Arco](#arco)** | ![Scia](images/trail.svg)<br>**[Scia](#scia)** | ![Tinta unita](images/solid.svg)<br>**[Tinta unita](#tinta-unita)** |
| ![Sfumatura](images/gradient.svg)<br>**[Sfumatura](#sfumatura)** | ![Segmenti](images/segment.svg)<br>**[Segmenti](#segmenti)** | ![Tacche](images/ticks.svg)<br>**[Tacche](#tacche)** |  |

**Movimento**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Respiro](images/pulse.svg)<br>**[Respiro](#respiro)** | ![Rotazione](images/spin.svg)<br>**[Rotazione](#rotazione)** | ![Arcobaleno](images/rainbow.svg)<br>**[Arcobaleno](#arcobaleno)** | ![Lampeggio](images/strobe.svg)<br>**[Lampeggio](#lampeggio)** |
| ![Scintille](images/sparkle.svg)<br>**[Scintille](#scintille)** | ![Cometa](images/comet.svg)<br>**[Cometa](#cometa)** |  |  |

**Dati e tempo**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Soglie](images/threshold.svg)<br>**[Soglie](#soglie)** | ![Conto alla rovescia](images/countdown.svg)<br>**[Conto alla rovescia](#conto-alla-rovescia)** | ![Serie](images/series.svg)<br>**[Serie](#serie)** |  |

**Modificare altri livelli**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Quando](images/when.svg)<br>**[Quando](#quando)** | ![Maschera](images/mask.svg)<br>**[Maschera](#maschera)** | ![Ruota](images/rotate.svg)<br>**[Ruota](#ruota)** | ![Ripeti](images/repeat.svg)<br>**[Ripeti](#ripeti)** |
| ![Onda](images/wave.svg)<br>**[Onda](#onda)** |  |  |  |

Negli esempi il livello 1 è il primo dell'anello. Vanno bene su qualsiasi anello. Sostituisci le entità con le tue. "Colore in base al valore" elenca colore basso, primo limite, colore medio, secondo limite e colore alto.

### Forme

#### Punto

Un punto a un angolo, fisso o dato da un'entità. Serve per lancette e indicatori.

| Impostazione | Significato | Valori |
|---|---|---|
| Angolo° | Posizione. Non usato con un'entità | 0–360 |
| LED per lato | LED in più per lato | 0–20 |

Esempio: **Lancetta delle ore**

![Lancetta delle ore](images/example-dot-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Punto** | LED per lato: **3**<br>Colore: `#ff0000`<br>Entità: `sensor.the_circle_clock_hour_angle` da **0** a **360** |

Esempio: **Direzione del sole, con il nord a ore 12**

![Direzione del sole, con il nord a ore 12](images/example-dot-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Punto** | LED per lato: **5**<br>Colore: `#ffc800`<br>Entità: `sensor.sun_solar_azimuth` da **0** a **360** |

Questo sensore dell'integrazione Sole all'inizio è disattivato: abilitalo nelle impostazioni della sua entità.

#### Arco

Una parte accesa dell'anello tra due angoli. Può passare da ore 12. Al valore minimo resta acceso un LED.

| Impostazione | Significato | Valori |
|---|---|---|
| Inizio° | Angolo iniziale | 0–360 |
| Fine° | Angolo finale. Con un'entità: inizio + valore | 0–360 |

Esempio: **Orario di lavoro sul quadrante, dalle 9 alle 17**

![Orario di lavoro sul quadrante, dalle 9 alle 17](images/example-arc-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arco** | Inizio°: **270**<br>Fine°: **150**<br>Colore: `#003c78` |

Esempio: **Batteria del telefono, da ore 6**

![Batteria del telefono, da ore 6](images/example-arc-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arco** | Inizio°: **180**<br>Colore: `#00c8ff`<br>Entità: `sensor.phone_battery_level` da **0** a **100** |

#### Scia

Una barra di avanzamento, in tinta unita o sfumata. Al valore minimo è spenta.

| Impostazione | Significato | Valori |
|---|---|---|
| Inizio° | Angolo iniziale | 0–360 |
| Fine° | Angolo finale. Con un'entità: inizio + valore | 0–360 |
| Riempimento | Scegli | Un colore, Sfumato |

Esempio: **Avanzamento della lavastoviglie**

![Avanzamento della lavastoviglie](images/example-trail-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia** | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#0080ff`<br>Entità: `sensor.dishwasher_progress` da **0** a **100** |

Esempio: **Avanzamento del forno, sfumato dal verde al rosso**

![Avanzamento del forno, sfumato dal verde al rosso](images/example-trail-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia** | Inizio°: **0**<br>Riempimento: **Sfumato**<br>Colore: `#00ff00`, `#ff0000`<br>Entità: `sensor.oven_progress` da **0** a **100** |

#### Tinta unita

Tutto l'anello di un colore. Usala come sfondo, oppure collegala a un'entità e fai seguire al colore il valore.

Esempio: **Luce notturna tenue**

![Luce notturna tenue](images/example-solid-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tinta unita** | Colore: `#ff8c28`<br>Luminosità: **60** |

Esempio: **Porta d'ingresso: rossa se aperta, verde se chiusa a chiave**

![Porta d'ingresso: rossa se aperta, verde se chiusa a chiave](images/example-solid-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tinta unita** | Colore: `#ffffff`<br>Entità: `lock.front_door` da **0** a **1**<br>Colore in base al valore: `#ff0000` **0.5** `#00ff00` **2** `#00ff00` |

#### Sfumatura

Una sfumatura dal primo al secondo colore lungo un arco.

| Impostazione | Significato | Valori |
|---|---|---|
| Inizio° | Angolo iniziale | 0–360 |
| Fine° | Angolo finale. Con un'entità: inizio + valore | 0–360 |

Esempio: **Tramonto sulla metà alta**

![Tramonto sulla metà alta](images/example-gradient-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura** | Inizio°: **270**<br>Fine°: **90**<br>Colore: `#ff3c00`, `#7800a0` |

Esempio: **Livello della cisterna, dal blu al bianco**

![Livello della cisterna, dal blu al bianco](images/example-gradient-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura** | Inizio°: **0**<br>Colore: `#0028ff`, `#c8e6ff`<br>Entità: `sensor.water_tank_level` da **0** a **100** |

#### Segmenti

Fino a quattro parti, ognuna in proporzione al suo valore e con il suo colore.

| Impostazione | Significato | Valori |
|---|---|---|
| Valore 1 | Grandezza della parte 1. Non usato con un'entità | 0–1000 |
| Valore 2 | Grandezza della parte 2 | 0–1000 |
| Valore 3 | Grandezza della parte 3 | 0–1000 |
| Valore 4 | Grandezza della parte 4 | 0–1000 |

Un'entità può dare solo il primo valore: gli altri tre sono fissi.

Esempio: **Come si divide una giornata: sonno, lavoro, casa, tempo libero**

![Come si divide una giornata: sonno, lavoro, casa, tempo libero](images/example-segment-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Segmenti** | Valore 1: **8**<br>Valore 2: **8**<br>Valore 3: **3**<br>Valore 4: **5**<br>Colore: `#3c3cc8`, `#ff7800`, `#00b478`, `#ffdc00` |

#### Tacche

Tacche a distanza uguale, da ore 12.

| Impostazione | Significato | Valori |
|---|---|---|
| Tacche | Quante | 1–60 |
| Una tacca grande ogni | Una tacca grande ogni tante, 0 = nessuna | 0–60 |
| Tacche normali: LED in più per lato | LED in più per lato | 0–10 |
| Tacche grandi: LED in più per lato | LED in più per lato | 0–10 |

Il primo colore è delle tacche normali, il secondo di quelle grandi. Se il secondo è nero, usano entrambe il primo.

Esempio: **Quadrante con i quarti gialli**

![Quadrante con i quarti gialli](images/example-ticks-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche** | Tacche: **12**<br>Una tacca grande ogni: **3**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **1**<br>Colore: `#3c3c50`, `#ffc800` |

Esempio: **Una tacca al minuto, grande ogni cinque**

![Una tacca al minuto, grande ogni cinque](images/example-ticks-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche** | Tacche: **60**<br>Una tacca grande ogni: **5**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **1**<br>Colore: `#1e1e2d`, `#9696be` |

### Movimento

#### Respiro

Tutto l'anello si accende e si spegne piano.

| Impostazione | Significato | Valori |
|---|---|---|
| Cicli al minuto | Cicli al minuto | 1–120 |
| Luminosità minima | Luminosità minima | 0–1 |
| Luminosità massima | Luminosità massima | 0–1 |

Esempio: **Respiro bianco lento**

![Respiro bianco lento](images/example-pulse-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Respiro** | Cicli al minuto: **10**<br>Luminosità minima: **0.05**<br>Luminosità massima: **1**<br>Colore: `#ffffff`<br>Luminosità: **180** |

Esempio: **Respiro nel colore del livello di CO₂**

![Respiro nel colore del livello di CO₂](images/example-pulse-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Respiro** | Cicli al minuto: **20**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1**<br>Colore: `#ffffff`<br>Entità: `sensor.living_room_co2` da **400** a **2000**<br>Colore in base al valore: `#00ff00` **800** `#ffff00` **1200** `#ff0000` |

#### Rotazione

Un punto che gira di continuo.

| Impostazione | Significato | Valori |
|---|---|---|
| LED per lato | LED in più per lato | 0–20 |
| Giri al minuto | Giri al minuto | 1–60 |
| Verso | Scegli | Orario, Antiorario |

Esempio: **Segno di attesa**

![Segno di attesa](images/example-spin-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Rotazione** | LED per lato: **2**<br>Giri al minuto: **20**<br>Verso: **Orario**<br>Colore: `#ffaa00` |

Esempio: **Un giro al minuto**

![Un giro al minuto](images/example-spin-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Rotazione** | LED per lato: **0**<br>Giri al minuto: **1**<br>Verso: **Orario**<br>Colore: `#005aff` |

Impiega un minuto, ma non indica i secondi reali.

#### Arcobaleno

Tutti i colori sull'anello, in rotazione.

| Impostazione | Significato | Valori |
|---|---|---|
| Giri al minuto | Giri al minuto | 1–30 |

Esempio: **Arcobaleno lento e tenue**

![Arcobaleno lento e tenue](images/example-rainbow-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arcobaleno** | Giri al minuto: **3**<br>Luminosità: **80** |

#### Lampeggio

Tutto l'anello lampeggia. Quando è spento si vedono i livelli sotto.

| Impostazione | Significato | Valori |
|---|---|---|
| Lampeggi al secondo | Lampeggi al secondo | 0.5–20 |
| Quota di tempo acceso | Quota di tempo in cui è acceso | 0.1–0.9 |

I lampeggi veloci possono provocare crisi in chi soffre di epilessia fotosensibile: resta sotto i 3 al secondo dove può vederli qualcun altro.

Esempio: **Avviso**

![Avviso](images/example-strobe-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Lampeggio** | Lampeggi al secondo: **2**<br>Quota di tempo acceso: **0.5**<br>Colore: `#ff0000` |

Esempio: **Faro: un lampo breve ogni due secondi**

![Faro: un lampo breve ogni due secondi](images/example-strobe-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Lampeggio** | Lampeggi al secondo: **0.5**<br>Quota di tempo acceso: **0.1**<br>Colore: `#ffffff` |

#### Scintille

LED casuali che si accendono e si spengono.

| Impostazione | Significato | Valori |
|---|---|---|
| Quota di LED accesi | Quota di LED accesi | 0.01–0.5 |
| Cambi al secondo | Cambi al secondo | 1–30 |

Esempio: **Luccichio caldo**

![Luccichio caldo](images/example-sparkle-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scintille** | Quota di LED accesi: **0.05**<br>Cambi al secondo: **5**<br>Colore: `#ffbe5a` |

Esempio: **Neve**

![Neve](images/example-sparkle-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scintille** | Quota di LED accesi: **0.15**<br>Cambi al secondo: **2**<br>Colore: `#bedcff`<br>Luminosità: **150** |

#### Cometa

Un punto che gira con una coda che sfuma.

| Impostazione | Significato | Valori |
|---|---|---|
| Giri al minuto | Giri al minuto | 1–30 |
| Coda | Lunghezza in LED | 5–60 |
| Verso | Scegli | Orario, Antiorario |

Esempio: **Lavoro in corso**

![Lavoro in corso](images/example-comet-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Cometa** | Giri al minuto: **10**<br>Coda: **40**<br>Verso: **Orario**<br>Colore: `#00ffc8` |

Esempio: **Antioraria, coda corta**

![Antioraria, coda corta](images/example-comet-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Cometa** | Giri al minuto: **20**<br>Coda: **15**<br>Verso: **Antiorario**<br>Colore: `#b43cff` |

### Dati e tempo

#### Soglie

Il colore dipende dal valore di un'entità: basso, medio o alto. Limiti e colori sono quelli del [colore in base al valore](#colore-in-base-al-valore), qui sempre attivo.

| Impostazione | Significato | Valori |
|---|---|---|
| Mostra come | Scegli | Tutto l'anello, Scia, Punto |
| LED per lato | LED in più per lato | 0–10 |

L'entità è obbligatoria. Per una barra è meglio Scia con il colore in base al valore: al massimo dell'intervallo la barra di Soglie mostra un solo LED.

Esempio: **Qualità dell'aria a colpo d'occhio**

![Qualità dell'aria a colpo d'occhio](images/example-threshold-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Soglie** | Mostra come: **Tutto l'anello**<br>LED per lato: **0**<br>Entità: `sensor.living_room_co2` da **400** a **2000**<br>Colore in base al valore: `#00ff00` **800** `#ffff00` **1200** `#ff0000`<br>Luminosità: **150** |

Esempio: **Umidità come indicatore colorato**

![Umidità come indicatore colorato](images/example-threshold-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Soglie** | Mostra come: **Punto**<br>LED per lato: **4**<br>Entità: `sensor.living_room_humidity` da **0** a **100**<br>Colore in base al valore: `#ff7800` **40** `#00ff00` **60** `#005aff` |

#### Conto alla rovescia

Un anello che si svuota in un tempo dato. Lo misura la scheda.

| Impostazione | Significato | Valori |
|---|---|---|
| Secondi | Durata | 1–86400 |
| Inizio° | Angolo iniziale | 0–360 |
| Verso | Scegli | Orario, Antiorario |

L'entità è obbligatoria: quando si accende avvia il conto, quando si spegne lo annulla. Con un timer di Home Assistant lo stato `active` vale acceso, ma la durata resta quella indicata qui.

Continua se cambia il profilo o se l'entità diventa non disponibile. Un riavvio della scheda lo annulla. Con i limiti il colore segue la percentuale rimasta.

Esempio: **Tè, 4 minuti**

![Tè, 4 minuti](images/example-countdown-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Conto alla rovescia** | Secondi: **240**<br>Inizio°: **0**<br>Verso: **Orario**<br>Colore: `#00c878`<br>Entità: `input_boolean.tea_timer` |

Esempio: **Timer del bucato che diventa giallo, poi rosso**

![Timer del bucato che diventa giallo, poi rosso](images/example-countdown-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Conto alla rovescia** | Secondi: **3600**<br>Inizio°: **0**<br>Verso: **Orario**<br>Colore: `#00ff00`<br>Entità: `timer.laundry`<br>Colore in base alla percentuale rimasta: `#ff0000` **10** `#ffff00` **30** `#00ff00` |

#### Serie

Settori uguali, colorati da un elenco di numeri in un'entità, come `0.12,0.15,0.31`.

| Impostazione | Significato | Valori |
|---|---|---|
| Settori | 0 = quanti i valori | 0–48 |
| Inizio° | Angolo iniziale | 0–360 |

L'entità è obbligatoria. Limiti e colori sono quelli del [colore in base al valore](#colore-in-base-al-valore), qui sempre attivo.

Home Assistant limita uno stato a 255 caratteri: con 24 prezzi usa al massimo 3 decimali. Un valore mancante o illeggibile lascia il settore come disegnato sotto.

Esempio: **Prezzi dell'energia della giornata, ora per ora**

![Prezzi dell'energia della giornata, ora per ora](images/example-series-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Serie** | Settori: **24**<br>Inizio°: **0**<br>Entità: `sensor.energy_prices_today`<br>Colore in base al valore: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000` |

Esempio: **Pioggia nella prossima ora, ogni 5 minuti**

![Pioggia nella prossima ora, ogni 5 minuti](images/example-series-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Serie** | Settori: **12**<br>Inizio°: **0**<br>Entità: `sensor.rain_next_hour`<br>Colore in base al valore: `#141428` **0.1** `#0078ff` **2** `#a000ff` |

### Modificare altri livelli

#### Quando

Mostra i livelli successivi solo finché una condizione è vera, o per un certo tempo da quando lo diventa.

| Impostazione | Significato | Valori |
|---|---|---|
| Livelli successivi controllati | Quanti dei livelli successivi controlla, contando i vuoti | 1–9 |
| Condizione | Scegli | Acceso, Spento, Sopra, Sotto, Ogni cambiamento (campanello, evento) |
| Limite | Per sopra e sotto | qualsiasi |
| Secondi | 0 = finché la condizione è vera | 0–86400 |

L'entità è obbligatoria. "Ogni cambiamento" serve per i campanelli e le altre entità evento; dura 10 secondi se non indichi un tempo.

Con un tempo impostato i livelli restano per tutta la durata, e un nuovo evento la fa ripartire. Il primo valore dopo un riavvio non la avvia mai.

Esempio: **Lampeggia per 10 secondi quando suonano**

![Lampeggia per 10 secondi quando suonano](images/example-when-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Quando**<br><em>ogni cambiamento, 10 secondi, 1 livello</em> | Livelli successivi controllati: **1**<br>Condizione: **Ogni cambiamento (campanello, evento)**<br>Secondi: **10**<br>Entità: `event.doorbell` |
| 2 | **Lampeggio**<br><em>ciò che mostra</em> | Lampeggi al secondo: **2**<br>Quota di tempo acceso: **0.5**<br>Colore: `#ff0000` |

Esempio: **Anello rosso finché il freezer è sopra i -15 °C**

![Anello rosso finché il freezer è sopra i -15 °C](images/example-when-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Quando** | Livelli successivi controllati: **1**<br>Condizione: **Sopra**<br>Limite: **-15**<br>Secondi: **0**<br>Entità: `sensor.freezer_temperature` |
| 2 | **Respiro** | Cicli al minuto: **30**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1**<br>Colore: `#ff0000` |

#### Maschera

Tiene un arco di ciò che sta sotto e spegne il resto, o il contrario.

| Impostazione | Significato | Valori |
|---|---|---|
| Inizio° | Angolo iniziale | 0–360 |
| Fine° | Angolo finale. Non usato con un'entità: il valore dà la lunghezza | 0–360 |
| Arco | Scegli | Tieni l'arco, spegni il resto, Spegni l'arco, tieni il resto |

Esempio: **Barra di avanzamento arcobaleno**

![Barra di avanzamento arcobaleno](images/example-mask-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arcobaleno** | Giri al minuto: **5** |
| 2 | **Maschera** | Inizio°: **0**<br>Arco: **Tieni l'arco, spegni il resto**<br>Entità: `sensor.oven_progress` da **0** a **100** |

Esempio: **Escludi la parte bassa dell'anello**

![Escludi la parte bassa dell'anello](images/example-mask-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tinta unita** | Colore: `#0078ff` |
| 2 | **Maschera** | Inizio°: **150**<br>Fine°: **210**<br>Arco: **Spegni l'arco, tieni il resto** |

#### Ruota

Ruota tutto ciò che sta sotto: di un angolo fisso, di continuo, o secondo il valore di un'entità.

| Impostazione | Significato | Valori |
|---|---|---|
| Angolo° | Rotazione fissa | -360–360 |
| Giri al minuto | Giri al minuto, negativo è antiorario | -60–60 |

Con un'entità il valore aggiunge da 0° (al minimo) a 360° (al massimo).

Esempio: **Orologio a ombra**

![Orologio a ombra](images/example-rotate-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Punto** | LED per lato: **5**<br>Colore: `#ffffff`<br>Entità: `sensor.the_circle_clock_hour_angle` da **0** a **360** |
| 2 | **Punto** | LED per lato: **3**<br>Colore: `#ffffff`<br>Entità: `sensor.the_circle_clock_min_angle` da **0** a **360** |
| 3 | **Ruota** | Angolo°: **180**<br>Giri al minuto: **0** |

La luce sta dalla parte opposta dell'ora: un dito al centro proietta l'ombra sull'ora giusta.

Esempio: **Sfumatura in movimento**

![Sfumatura in movimento](images/example-rotate-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura** | Inizio°: **0**<br>Fine°: **300**<br>Colore: `#00143c`, `#00c8ff` |
| 2 | **Ruota** | Angolo°: **0**<br>Giri al minuto: **10** |

#### Ripeti

Ripete ciò che sta sotto lungo l'anello.

| Impostazione | Significato | Valori |
|---|---|---|
| Copie | Quante in tutto | 2–12 |
| Cosa ripetere | Scegli | Tutto il disegno, ruotato, Il primo spicchio, Il primo spicchio, a specchio |

Gli spicchi partono da ore 12. Nel modo 0, dove le copie si incontrano, vince l'originale.

Esempio: **Tre comete che si inseguono**

![Tre comete che si inseguono](images/example-repeat-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Cometa** | Giri al minuto: **10**<br>Coda: **40**<br>Verso: **Orario**<br>Colore: `#00ffc8` |
| 2 | **Ripeti** | Copie: **3**<br>Cosa ripetere: **Tutto il disegno, ruotato** |

Esempio: **Volume che cresce sui due lati, dall'alto in basso**

![Volume che cresce sui due lati, dall'alto in basso](images/example-repeat-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>0–100 % riempie metà anello</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#b43cff`<br>Entità: `sensor.living_room_volume` da **0** a **200** |
| 2 | **Ripeti** | Copie: **2**<br>Cosa ripetere: **Il primo spicchio, a specchio** |

#### Onda

Cambia la luminosità di tutto ciò che sta sotto.

| Impostazione | Significato | Valori |
|---|---|---|
| Modo | Scegli | Respira, Lampeggia, Segui l'entità |
| Cicli al minuto | Cicli al minuto, per i modi 0 e 1 | 1–300 |
| Luminosità minima | Luminosità minima | 0–1 |
| Luminosità massima | Luminosità massima | 0–1 |

Il modo 2 richiede un'entità. Finché non è disponibile, la luminosità resta al minimo.

Esempio: **Una sfumatura che respira**

![Una sfumatura che respira](images/example-wave-1.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura** | Inizio°: **0**<br>Fine°: **360**<br>Colore: `#ff3c00`, `#7800ff` |
| 2 | **Onda** | Modo: **Respira**<br>Cicli al minuto: **20**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1** |

Esempio: **Più tenue in una stanza buia**

![Più tenue in una stanza buia](images/example-wave-2.svg)

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche** | Tacche: **12**<br>Una tacca grande ogni: **3**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **1**<br>Colore: `#ffffff` |
| 2 | **Onda** | Modo: **Segui l'entità**<br>Luminosità minima: **0.1**<br>Luminosità massima: **1**<br>Entità: `sensor.living_room_illuminance` da **0** a **200** |

### Regole di un profilo

#### Cicalino

![Cicalino](images/buzzer.svg)

Suona quando un'entità si accende, mentre il suo profilo è attivo.

I suoni differono per il ritmo, non per la nota.

Esempio: **Suono quando il forno ha finito**

**Regole del profilo**

- Cicalino. Suono **Campanello**, entità `binary_sensor.oven_finished`

#### Regola luce

![Regola luce](images/lux_gate.svg)

Mostra il profilo solo se la stanza è abbastanza buia, secondo il sensore di luce della scheda.

Esempio: **Solo sotto i 300 lux**

**Regole del profilo**

- Regola luce. Mostra sotto (lux): **300**

#### Regola radar

![Regola radar](images/mmwave_gate.svg)

Mostra il profilo solo se il radar della scheda vede qualcuno vicino.

Esempio: **Solo con qualcuno entro 2 metri**

**Regole del profilo**

- Regola radar. Entro (cm): **200**

#### Regola presenza

![Regola presenza](images/ha_presence_gate.svg)

Mostra il profilo solo finché un'entità di Home Assistant è accesa o in casa.

Esempio: **Solo se il soggiorno è occupato**

**Regole del profilo**

- Regola presenza. Entità: `binary_sensor.living_room_occupancy`

#### Attiva profilo

![Attiva profilo](images/activate_profile.svg)

Mostra il suo profilo quando un'entità si accende, si spegne o cambia, qualunque sia il profilo in mostra in quel momento. L'entità può essere un sensore binario, un interruttore, una luce o un aiutante: basta che abbia gli stati acceso e spento.

**Parte quando il sensore** decide che cosa fa partire la regola: il sensore si accende, si spegne, o cambia in un verso qualsiasi.

**Ritorno** decide quando torna il profilo precedente: dopo i secondi che imposti, o quando il sensore cambia di nuovo. Nel secondo caso non c'è un tempo da impostare. Con 0 secondi il profilo resta. Una regola che parte a ogni cambio ha solo i secondi.

- Se il sensore fa ripartire la regola prima della fine, il tempo riparte da capo.
- Se sono in corso due regole, si vede l'ultima partita. Quando finisce torna l'altra, se è ancora in corso.
- Se scegli tu un profilo, o lo fa un'automazione, quello resta e le regole in corso si annullano. Ripartono la prossima volta che il loro sensore le attiva.
- Lo stato che il sensore ha già quando la scheda si riavvia, o quando crei la regola, non la fa partire. Un sensore non disponibile non cambia nulla.
- La prima volta che usi un sensore, ricarica una volta l'integrazione ESPHome del dispositivo: fino ad allora la scheda non lo riceve e la regola non parte.
- Le altre regole del profilo valgono ancora: se quella della luce non è soddisfatta, gli anelli restano spenti.
- Se salvi i profili mentre una regola è in corso, dopo un riavvio torna il profilo precedente.

La regola richiede il firmware 3.3 e la card 2.3. Per farla partire quando il sensore si spegne o cambia servono il firmware 3.4 e la card 2.4; le regole già create partono ancora quando si accende.

Esempio: **Mostra il profilo per 30 secondi quando suonano**

**Regole del profilo**

- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Dopo un tempo**, secondi: **30**, entità: `binary_sensor.doorbell_ringing`

Esempio: **Mostra il profilo finché la TV è accesa**

**Regole del profilo**

- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Quando il sensore cambia di nuovo**, entità: `binary_sensor.tv_on`

Esempio: **La sera passa a questo profilo e restaci**

**Regole del profilo**

- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Dopo un tempo**, secondi: **0**, entità: `binary_sensor.evening`

Esempio: **Su un profilo vuoto: anelli spenti finché la lampada è spenta**

**Regole del profilo**

- Attiva profilo. Parte quando il sensore: **si spegne**. Ritorno: **Quando il sensore cambia di nuovo**, entità: `switch.lamp`

Esempio: **Mostra il profilo per 10 secondi ogni volta che la porta si apre o si chiude**

**Regole del profilo**

- Attiva profilo. Parte quando il sensore: **cambia**. Secondi: **10**, entità: `binary_sensor.front_door`

## Profili combinati

Profili completi, fatti con più primitive. Segui le tabelle dal livello 1, poi clicca **Salva sulla scheda**. Nelle immagini il cerchio esterno è l'Inner Aura, come nell'anteprima della card, e il tempo scorre più veloce del reale.

| | | |
|:-:|:-:|:-:|
| [Orologio della sera](#orologio-della-sera) | [Energia adesso](#energia-adesso) | [Prezzi dell'energia](#prezzi-dellenergia) |
| [Timer pomodoro](#timer-pomodoro) | [Chi è in casa](#chi-è-in-casa) | [Timer della pasta](#timer-della-pasta) |
| [Vento](#vento) | [Temperatura in casa e fuori](#temperatura-in-casa-e-fuori) | [Allarme intrusione delle telecamere](#allarme-intrusione-delle-telecamere) |
| [Qualità dell'aria](#qualità-dellaria) | [Forno e lavatrice](#forno-e-lavatrice) | [Campanello](#campanello) |

### Orologio della sera

![Orologio della sera](images/profile-clock.svg)

Un orologio che si accende solo al buio e se c'è qualcuno vicino.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche**<br><em>quadrante</em> | Tacche: **12**<br>Una tacca grande ogni: **3**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **1**<br>Colore: `#3c3c50`, `#9696be` |
| 2 | **Punto**<br><em>ore</em> | LED per lato: **3**<br>Colore: `#ff5000`<br>Entità: `sensor.the_circle_clock_hour_angle` da **0** a **360** |
| 3 | **Punto**<br><em>minuti</em> | LED per lato: **1**<br>Colore: `#ffffff`<br>Entità: `sensor.the_circle_clock_min_angle` da **0** a **360** |

**Regole del profilo**

- Regola luce. Mostra sotto (lux): **200**
- Regola radar. Entro (cm): **300**

Le lancette vengono dopo il quadrante, quindi ne coprono le tacche. I due sensori degli angoli sono in `ha_package_the_circle.yaml`.

### Energia adesso

![Energia adesso](images/profile-energy.svg)

La potenza usata dalla casa su un anello e quella solare sull'altro, entrambe da 0 a 6 kW. Le scintille dicono che stai immettendo in rete.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>casa, W</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#00ff00`<br>Entità: `sensor.house_power` da **0** a **6000**<br>Colore in base al valore: `#00ff00` **2000** `#ffff00` **4500** `#ff0000` |
| 2 | **Tacche**<br><em>una tacca per ogni kW</em> | Tacche: **6**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **1**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff`<br>Luminosità: **120** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>solare, W</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#ff9600`<br>Entità: `sensor.solar_power` da **0** a **6000** |
| 2 | **Quando**<br><em>immissione sopra 100 W</em> | Livelli successivi controllati: **1**<br>Condizione: **Sopra**<br>Limite: **100**<br>Secondi: **0**<br>Entità: `sensor.grid_export_power` |
| 3 | **Scintille** | Quota di LED accesi: **0.12**<br>Cambi al secondo: **6**<br>Colore: `#00ff50` |
| 4 | **Tacche** | Tacche: **6**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff`<br>Luminosità: **120** |

Se la barra arancione è più lunga dell'altra, il sole copre la casa.

### Prezzi dell'energia

![Prezzi dell'energia](images/profile-prices.svg)

I 24 prezzi della giornata a settori, con un indicatore sull'ora attuale. L'altro anello ha il colore del prezzo attuale.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Serie**<br><em>prezzo di ogni ora</em> | Settori: **24**<br>Inizio°: **0**<br>Entità: `sensor.energy_prices_today`<br>Colore in base al valore: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000`<br>Luminosità: **150** |
| 2 | **Punto**<br><em>bordo nero, per far risaltare l'indicatore</em> | LED per lato: **4**<br>Colore: `#000000`<br>Entità: `sensor.hour_of_day` da **0** a **24** |
| 3 | **Punto**<br><em>ora attuale</em> | LED per lato: **2**<br>Colore: `#ffffff`<br>Entità: `sensor.hour_of_day` da **0** a **24** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Soglie**<br><em>prezzo attuale</em> | Mostra come: **Tutto l'anello**<br>LED per lato: **0**<br>Entità: `sensor.energy_price_now` da **0** a **0.5**<br>Colore in base al valore: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000`<br>Luminosità: **120** |

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
template:
  - sensor:
      # Un elenco come 0.121,0.115,... : metti la tua entità e il tuo attributo
      - name: Energy prices today
        state: >
          {{ state_attr('sensor.my_prices', 'prices') | map('round', 3) | join(',') }}
        availability: >
          {{ state_attr('sensor.my_prices', 'prices') is not none }}
      - name: Hour of day
        state: "{{ now().hour + now().minute / 60 }}"
```

</details>

### Timer pomodoro

![Timer pomodoro](images/profile-pomodoro.svg)

25 minuti di lavoro in rosso, poi 5 di pausa in verde. L'altro anello conta i turni finiti, fino a quattro.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Conto alla rovescia**<br><em>lavoro, 25 minuti</em> | Secondi: **1500**<br>Inizio°: **0**<br>Verso: **Orario**<br>Colore: `#ff1e00`<br>Entità: `input_boolean.pomodoro_focus` |
| 2 | **Conto alla rovescia**<br><em>pausa, 5 minuti</em> | Secondi: **300**<br>Inizio°: **0**<br>Verso: **Orario**<br>Colore: `#00dc50`<br>Entità: `input_boolean.pomodoro_break` |
| 3 | **Tacche**<br><em>cinque parti uguali: 5 minuti di lavoro o 1 di pausa</em> | Tacche: **5**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **1**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff`<br>Luminosità: **120** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche**<br><em>quattro tacche larghe</em> | Tacche: **4**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **10**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ff7800` |
| 2 | **Ruota**<br><em>al centro di ogni quarto</em> | Angolo°: **45**<br>Giri al minuto: **0** |
| 3 | **Maschera**<br><em>mostra solo i turni finiti</em> | Inizio°: **0**<br>Arco: **Tieni l'arco, spegni il resto**<br>Entità: `counter.pomodoro` da **0** a **4** |

**Regole del profilo**

- Cicalino. Suono **Campanello**, entità `input_boolean.pomodoro_break`

Per partire accendi `input_boolean.pomodoro_focus`. Le automazioni passano dal lavoro alla pausa e viceversa, e si fermano dopo quattro turni.

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
input_boolean:
  pomodoro_focus:
    name: Pomodoro focus
  pomodoro_break:
    name: Pomodoro break

counter:
  pomodoro:
    name: Pomodoro rounds
    minimum: 0
    maximum: 4

automation:
  - alias: Pomodoro - from work to break
    id: pomodoro_focus_over
    triggers:
      - trigger: state
        entity_id: input_boolean.pomodoro_focus
        to: "on"
        for:
          minutes: 25
    actions:
      - action: input_boolean.turn_off
        target:
          entity_id: input_boolean.pomodoro_focus
      - action: counter.increment
        target:
          entity_id: counter.pomodoro
      - action: input_boolean.turn_on
        target:
          entity_id: input_boolean.pomodoro_break
  - alias: Pomodoro - from break to work
    id: pomodoro_break_over
    triggers:
      - trigger: state
        entity_id: input_boolean.pomodoro_break
        to: "on"
        for:
          minutes: 5
    actions:
      - action: input_boolean.turn_off
        target:
          entity_id: input_boolean.pomodoro_break
      - if:
          - condition: numeric_state
            entity_id: counter.pomodoro
            below: 4
        then:
          - action: input_boolean.turn_on
            target:
              entity_id: input_boolean.pomodoro_focus
        else:
          - action: counter.reset
            target:
              entity_id: counter.pomodoro
```

</details>

### Chi è in casa

![Chi è in casa](images/profile-presence.svg)

Ogni persona ha un quarto dell'anello, colorato quando è in casa e grigio quando è fuori. L'altro anello respira finché c'è qualcuno in soggiorno.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arco**<br><em>un quarto grigio…</em> | Inizio°: **5**<br>Fine°: **85**<br>Colore: `#23232d` |
| 2 | **Ripeti**<br><em>…ripetuto quattro volte</em> | Copie: **4**<br>Cosa ripetere: **Il primo spicchio** |
| 3 | **Quando**<br><em>Anna è in casa</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `person.anna` |
| 4 | **Arco** | Inizio°: **5**<br>Fine°: **85**<br>Colore: `#ff7800` |
| 5 | **Quando**<br><em>Ben è in casa</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `person.ben` |
| 6 | **Arco** | Inizio°: **95**<br>Fine°: **175**<br>Colore: `#0078ff` |
| 7 | **Quando**<br><em>Carla è in casa</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `person.carla` |
| 8 | **Arco** | Inizio°: **185**<br>Fine°: **265**<br>Colore: `#ff0078` |
| 9 | **Quando**<br><em>Dan è in casa</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `person.dan` |
| 10 | **Arco** | Inizio°: **275**<br>Fine°: **355**<br>Colore: `#00dc5a` |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Quando**<br><em>soggiorno occupato</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `binary_sensor.living_room_occupancy` |
| 2 | **Respiro** | Cicli al minuto: **10**<br>Luminosità minima: **0.15**<br>Luminosità massima: **0.7**<br>Colore: `#5a78ff` |

Usa tutti i 10 livelli dell'anello. Per tre persone usa i terzi: archi di 110° e Ripeti con 3 copie.

### Timer della pasta

![Timer della pasta](images/profile-pasta.svg)

Nove minuti, una tacca ciascuno. L'anello è verde, poi giallo, e rosso nell'ultimo minuto. Quando la pasta è pronta l'altro anello lampeggia e il cicalino suona.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Conto alla rovescia**<br><em>9 minuti, colore in base alla percentuale rimasta</em> | Secondi: **540**<br>Inizio°: **0**<br>Verso: **Orario**<br>Colore: `#00ff00`<br>Entità: `input_boolean.pasta_timer`<br>Colore in base alla percentuale rimasta: `#ff0000` **11.2** `#ffff00` **34** `#00ff00` |
| 2 | **Tacche**<br><em>una tacca al minuto</em> | Tacche: **9**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **1**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff`<br>Luminosità: **120** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Quando**<br><em>pronta: mostra 2 livelli</em> | Livelli successivi controllati: **2**<br>Condizione: **Acceso**<br>Secondi: **0**<br>Entità: `input_boolean.pasta_ready` |
| 2 | **Tinta unita** | Colore: `#ff5000` |
| 3 | **Onda**<br><em>lampeggia</em> | Modo: **Lampeggia**<br>Cicli al minuto: **60**<br>Luminosità minima: **0.1**<br>Luminosità massima: **1** |

**Regole del profilo**

- Cicalino. Suono **Allarme**, entità `input_boolean.pasta_ready`
- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Quando il sensore cambia di nuovo**, entità: `binary_sensor.pasta_in_progress`

Accendi `input_boolean.pasta_timer`: il profilo compare da solo, e quello precedente torna dopo il segnale. Per un altro formato cambia i secondi, il numero di tacche e i minuti dell'automazione. Per avere l'ultimo minuto in rosso, metti il primo limite appena sopra 100 diviso i minuti.

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
input_boolean:
  pasta_timer:
    name: Pasta timer
  pasta_ready:
    name: Pasta ready

template:
  - binary_sensor:
      # Acceso dall'avvio del timer alla fine del segnale
      - name: Pasta in progress
        state: >
          {{ is_state('input_boolean.pasta_timer', 'on')
             or is_state('input_boolean.pasta_ready', 'on') }}

automation:
  - alias: Pasta - ready
    id: pasta_ready
    triggers:
      - trigger: state
        entity_id: input_boolean.pasta_timer
        to: "on"
        for:
          minutes: 9
    actions:
      # Prima il segnale, poi il timer: il profilo non deve sparire nel mezzo
      - action: input_boolean.turn_on
        target:
          entity_id: input_boolean.pasta_ready
      - action: input_boolean.turn_off
        target:
          entity_id: input_boolean.pasta_timer
      - delay:
          minutes: 1
      - action: input_boolean.turn_off
        target:
          entity_id: input_boolean.pasta_ready
```

</details>

### Vento

![Vento](images/profile-wind.svg)

Una bussola con un indicatore sulla provenienza del vento. L'altro anello mostra la velocità da 0 a 100 km/h, un punto bianco per le raffiche, e lampeggia quando superano 60.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche**<br><em>punti cardinali</em> | Tacche: **8**<br>Una tacca grande ogni: **2**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **2**<br>Colore: `#3c3c50`, `#9696be` |
| 2 | **Punto**<br><em>nord</em> | Angolo°: **0**<br>LED per lato: **2**<br>Colore: `#ff0000` |
| 3 | **Punto**<br><em>da dove viene</em> | LED per lato: **9**<br>Colore: `#00dcff`<br>Entità: `sensor.wind_bearing` da **0** a **360** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>velocità, km/h</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#00ff00`<br>Entità: `sensor.wind_speed` da **0** a **100**<br>Colore in base al valore: `#00ff00` **30** `#ffff00` **60** `#ff0000` |
| 2 | **Punto**<br><em>raffiche</em> | LED per lato: **1**<br>Colore: `#ffffff`<br>Entità: `sensor.wind_gust_speed` da **0** a **100** |
| 3 | **Quando**<br><em>raffiche sopra 60 km/h</em> | Livelli successivi controllati: **1**<br>Condizione: **Sopra**<br>Limite: **60**<br>Secondi: **0**<br>Entità: `sensor.wind_gust_speed` |
| 4 | **Onda**<br><em>lampeggia</em> | Modo: **Lampeggia**<br>Cicli al minuto: **60**<br>Luminosità minima: **0.3**<br>Luminosità massima: **1** |

Per mostrare invece dove va il vento, aggiungi Ruota di 180° dopo l'indicatore e disegna tacche e nord dopo di esso.

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
template:
  - sensor:
      # Metti la tua entità meteo al posto di weather.home
      - name: Wind bearing
        unit_of_measurement: "°"
        state: "{{ state_attr('weather.home', 'wind_bearing') }}"
        availability: "{{ state_attr('weather.home', 'wind_bearing') is number }}"
      - name: Wind speed
        unit_of_measurement: km/h
        state: "{{ state_attr('weather.home', 'wind_speed') }}"
        availability: "{{ state_attr('weather.home', 'wind_speed') is number }}"
      - name: Wind gust speed
        unit_of_measurement: km/h
        state: "{{ state_attr('weather.home', 'wind_gust_speed') }}"
        availability: "{{ state_attr('weather.home', 'wind_gust_speed') is number }}"
```

</details>

### Temperatura in casa e fuori

![Temperatura in casa e fuori](images/profile-temperature.svg)

Due termometri con la stessa scala, da -10 a 40 °C, per confrontarli a colpo d'occhio. Un punto verde segna l'obiettivo del termostato, e l'anello esterno scintilla sotto zero.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura**<br><em>tutta la scala</em> | Inizio°: **0**<br>Fine°: **360**<br>Colore: `#003cff`, `#ff1e00` |
| 2 | **Maschera**<br><em>fino alla temperatura in casa</em> | Inizio°: **0**<br>Arco: **Tieni l'arco, spegni il resto**<br>Entità: `sensor.living_room_temperature` da **-10** a **40** |
| 3 | **Tacche**<br><em>ogni 10 °C</em> | Tacche: **5**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff` |
| 4 | **Punto**<br><em>obiettivo</em> | LED per lato: **2**<br>Colore: `#00ff00`<br>Entità: `sensor.thermostat_target` da **-10** a **40** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Sfumatura** | Inizio°: **0**<br>Fine°: **360**<br>Colore: `#003cff`, `#ff1e00` |
| 2 | **Maschera**<br><em>fino alla temperatura esterna</em> | Inizio°: **0**<br>Arco: **Tieni l'arco, spegni il resto**<br>Entità: `sensor.outside_temperature` da **-10** a **40** |
| 3 | **Tacche** | Tacche: **5**<br>Una tacca grande ogni: **0**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **0**<br>Colore: `#ffffff` |
| 4 | **Quando**<br><em>sotto 0 °C</em> | Livelli successivi controllati: **1**<br>Condizione: **Sotto**<br>Limite: **0**<br>Secondi: **0**<br>Entità: `sensor.outside_temperature` |
| 5 | **Scintille** | Quota di LED accesi: **0.12**<br>Cambi al secondo: **4**<br>Colore: `#bedcff` |

Maschera agisce solo sui livelli sotto, quindi le tacche e il punto, disegnati dopo, sono sempre completi.

### Allarme intrusione delle telecamere

![Allarme intrusione delle telecamere](images/profile-camera.svg)

Di solito è un orologio tenue. Se una telecamera vede una persona con l'allarme inserito, due metà rossa e blu girano per 30 secondi e il cicalino suona. L'altro anello dice da che lato della casa.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Tacche**<br><em>quadrante</em> | Tacche: **12**<br>Una tacca grande ogni: **3**<br>Tacche normali: LED in più per lato: **0**<br>Tacche grandi: LED in più per lato: **1**<br>Colore: `#3c3c50`, `#9696be` |
| 2 | **Punto**<br><em>ore</em> | LED per lato: **3**<br>Colore: `#ff5000`<br>Entità: `sensor.the_circle_clock_hour_angle` da **0** a **360** |
| 3 | **Punto**<br><em>minuti</em> | LED per lato: **1**<br>Colore: `#ffffff`<br>Entità: `sensor.the_circle_clock_min_angle` da **0** a **360** |
| 4 | **Quando**<br><em>allarme: mostra 3 livelli per 30 secondi</em> | Livelli successivi controllati: **3**<br>Condizione: **Acceso**<br>Secondi: **30**<br>Entità: `binary_sensor.intrusion` |
| 5 | **Arco** | Inizio°: **0**<br>Fine°: **180**<br>Colore: `#ff0000` |
| 6 | **Arco** | Inizio°: **180**<br>Fine°: **360**<br>Colore: `#0028ff` |
| 7 | **Ruota**<br><em>fa girare le due metà</em> | Angolo°: **0**<br>Giri al minuto: **30** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Quando**<br><em>telecamera dell'ingresso, 30 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **30**<br>Entità: `binary_sensor.front_door_person` |
| 2 | **Arco** | Inizio°: **315**<br>Fine°: **45**<br>Colore: `#ff0000` |
| 3 | **Quando**<br><em>telecamera del vialetto, 30 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **30**<br>Entità: `binary_sensor.driveway_person` |
| 4 | **Arco** | Inizio°: **45**<br>Fine°: **135**<br>Colore: `#ff0000` |
| 5 | **Quando**<br><em>telecamera del giardino, 30 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **30**<br>Entità: `binary_sensor.garden_person` |
| 6 | **Arco** | Inizio°: **135**<br>Fine°: **225**<br>Colore: `#ff0000` |
| 7 | **Quando**<br><em>telecamera del garage, 30 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **30**<br>Entità: `binary_sensor.garage_person` |
| 8 | **Arco** | Inizio°: **225**<br>Fine°: **315**<br>Colore: `#ff0000` |
| 9 | **Onda**<br><em>lampeggia</em> | Modo: **Lampeggia**<br>Cicli al minuto: **60**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1** |

**Regole del profilo**

- Cicalino. Suono **Allarme**, entità `binary_sensor.intrusion`
- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Dopo un tempo**, secondi: **30**, entità: `binary_sensor.intrusion`

Se è in mostra un altro profilo, questo prende il suo posto per i 30 secondi. Disponi i quattro archi come le telecamere intorno alla casa. Segnalano una persona anche ad allarme spento. Gli anelli sono un segnale visivo, non un impianto di sicurezza.

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
template:
  - binary_sensor:
      - name: Intrusion
        device_class: safety
        state: >
          {{ states('alarm_control_panel.home') in ['armed_away', 'armed_night', 'triggered']
             and (is_state('binary_sensor.front_door_person', 'on')
                  or is_state('binary_sensor.driveway_person', 'on')
                  or is_state('binary_sensor.garden_person', 'on')
                  or is_state('binary_sensor.garage_person', 'on')) }}
```

</details>

### Qualità dell'aria

![Qualità dell'aria](images/profile-air.svg)

La CO₂ da 400 a 2000 ppm su un anello, che respira quando è ora di aprire la finestra. L'umidità come indicatore sull'altro, sopra una zona verde di comfort dal 40 al 60 %.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>CO₂, ppm</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#00ff00`<br>Entità: `sensor.living_room_co2` da **400** a **2000**<br>Colore in base al valore: `#00ff00` **800** `#ffff00` **1200** `#ff0000` |
| 2 | **Quando**<br><em>sopra 1200 ppm</em> | Livelli successivi controllati: **1**<br>Condizione: **Sopra**<br>Limite: **1200**<br>Secondi: **0**<br>Entità: `sensor.living_room_co2` |
| 3 | **Onda**<br><em>respira</em> | Modo: **Respira**<br>Cicli al minuto: **20**<br>Luminosità minima: **0.25**<br>Luminosità massima: **1** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arco**<br><em>zona di comfort, 40–60 %</em> | Inizio°: **144**<br>Fine°: **216**<br>Colore: `#004619` |
| 2 | **Punto**<br><em>umidità</em> | LED per lato: **3**<br>Colore: `#0096ff`<br>Entità: `sensor.living_room_humidity` da **0** a **100** |

### Forno e lavatrice

![Forno e lavatrice](images/profile-appliances.svg)

Un anello per ogni elettrodomestico. Quando uno finisce, il suo anello respira in verde per un minuto; il forno suona anche.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>forno</em> | Inizio°: **0**<br>Riempimento: **Sfumato**<br>Colore: `#ffc800`, `#ff1e00`<br>Entità: `sensor.oven_progress` da **0** a **100** |
| 2 | **Quando**<br><em>finito, 60 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **60**<br>Entità: `binary_sensor.oven_finished` |
| 3 | **Respiro** | Cicli al minuto: **20**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1**<br>Colore: `#00ff00` |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Scia**<br><em>lavatrice</em> | Inizio°: **0**<br>Riempimento: **Un colore**<br>Colore: `#006eff`<br>Entità: `sensor.washing_machine_progress` da **0** a **100** |
| 2 | **Quando**<br><em>finita, 60 secondi</em> | Livelli successivi controllati: **1**<br>Condizione: **Acceso**<br>Secondi: **60**<br>Entità: `binary_sensor.washing_machine_finished` |
| 3 | **Respiro** | Cicli al minuto: **20**<br>Luminosità minima: **0.2**<br>Luminosità massima: **1**<br>Colore: `#00ff00` |

**Regole del profilo**

- Cicalino. Suono **Riuscito**, entità `binary_sensor.oven_finished`

### Campanello

![Campanello](images/profile-doorbell.svg)

Quando suonano, due archi blu girano e il cicalino suona. Dopo 30 secondi torna il profilo precedente.

**Inner Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Arco**<br><em>un arco…</em> | Inizio°: **0**<br>Fine°: **60**<br>Colore: `#0078ff` |
| 2 | **Ripeti**<br><em>…e la sua copia di fronte</em> | Copie: **2**<br>Cosa ripetere: **Tutto il disegno, ruotato** |
| 3 | **Ruota**<br><em>li fa girare</em> | Angolo°: **0**<br>Giri al minuto: **20** |

**Outer Aura**

| Livello | Primitiva | Impostazioni |
|:-:|---|---|
| 1 | **Respiro** | Cicli al minuto: **60**<br>Luminosità minima: **0.1**<br>Luminosità massima: **1**<br>Colore: `#ffffff` |

**Regole del profilo**

- Cicalino. Suono **Campanello**, entità `binary_sensor.doorbell_ringing`
- Attiva profilo. Parte quando il sensore: **si accende**. Ritorno: **Dopo un tempo**, secondi: **30**, entità: `binary_sensor.doorbell_ringing`

La regola richiede un sensore binario. Se il tuo campanello è un'entità evento, questo si accende per cinque secondi a ogni suonata. Gli anelli mostrano comunque il profilo per 30 secondi.

<details>
<summary>Aiutanti, sensori e automazioni per Home Assistant</summary>

```yaml
template:
  - triggers:
      - trigger: state
        entity_id: event.doorbell
        not_from:
          - unavailable
          - unknown
        not_to:
          - unavailable
          - unknown
    binary_sensor:
      - name: Doorbell ringing
        state: "{{ true }}"
        auto_off:
          seconds: 5
```

</details>

### Mostrare un profilo solo quando serve

La regola [Attiva profilo](#attiva-profilo) lo fa senza automazioni, come nel timer della pasta, nelle telecamere e nel campanello.

Per una condizione che non è un sensore binario, crea un [sensore binario template](https://www.home-assistant.io/integrations/template/). Questo è acceso la sera:

```yaml
template:
  - binary_sensor:
      - name: Evening
        state: "{{ now().hour >= 20 }}"
```

## Sviluppo

Le immagini sono fatte con il codice di disegno della card:

```bash
node tools/make-animations.mjs
node tools/make-screenshots.mjs   # richiede Playwright
```

Gli esempi sono in `tools/profiles.json`. `tests/` controlla che questo codice disegni esattamente ciò che disegna il componente; vedi l'intestazione di `tests/compare.mjs`. La specifica (in inglese) è in [docs/SPEC.md](docs/SPEC.md).

## Licenza

MIT
