# The Circle Card

[English](README.md)

![Due anelli LED con un arcobaleno, una cometa e una lancetta](images/the-circle.svg)

Card Lovelace per il componente ESPHome [The Circle](https://github.com/dvbit/the-circle). Mostra gli anelli dal vivo e permette di comporre i profili con primitive semplici, senza scrivere YAML.

## Cosa fa

- Disegna gli anelli come li disegna la scheda, livello per livello.
- Seleziona, attiva e rinomina i 10 profili.
- Modifica ogni livello: primitiva, parametri, fino a quattro colori, luminosità, entità e colori che cambiano con il valore.
- Modifica le regole di un profilo: cicalino, luce, radar e presenza.
- Mostra un'animazione di ogni primitiva dove la si sceglie. Se il dispositivo chiede meno movimento, mostra un'immagine fissa.
- Parla inglese, francese, italiano, spagnolo e tedesco, secondo la lingua di Home Assistant.

## Primitive

Un anello ha più livelli e l'ultimo copre gli altri. Combina le primitive per ottenere un orologio, una barra di avanzamento o un avviso.

| | | | |
|:-:|:-:|:-:|:-:|
| ![Punto](images/dot.svg)<br>**Punto**<br>Un punto a un angolo, fisso o dato da un'entità. Ideale per le lancette. | ![Arco](images/arc.svg)<br>**Arco**<br>Un arco acceso tra due angoli. Un'entità può dare la lunghezza. | ![Scia](images/trail.svg)<br>**Scia**<br>Una barra di avanzamento sull'anello, in tinta unita o sfumata. | ![Tinta unita](images/solid.svg)<br>**Tinta unita**<br>Tutto l'anello di un colore. Ideale come sfondo. |
| ![Sfumatura](images/gradient.svg)<br>**Sfumatura**<br>Una sfumatura da un colore all'altro lungo un arco. | ![Segmenti](images/segment.svg)<br>**Segmenti**<br>Fino a quattro parti proporzionali ai valori. | ![Respiro](images/pulse.svg)<br>**Respiro**<br>Tutto l'anello si accende e si spegne piano. | ![Rotazione](images/spin.svg)<br>**Rotazione**<br>Un punto che gira di continuo. |
| ![Arcobaleno](images/rainbow.svg)<br>**Arcobaleno**<br>Tutti i colori che girano sull'anello. | ![Lampeggio](images/strobe.svg)<br>**Lampeggio**<br>Tutto l'anello lampeggia. Ideale per gli allarmi. | ![Scintille](images/sparkle.svg)<br>**Scintille**<br>Punti casuali che si accendono e si spengono. | ![Cometa](images/comet.svg)<br>**Cometa**<br>Un punto che gira con una coda che sfuma. |
| ![Soglie](images/threshold.svg)<br>**Soglie**<br>Il colore dipende dal valore di un'entità: basso, medio o alto. | ![Cicalino](images/buzzer.svg)<br>**Cicalino**<br>Suona quando un'entità si accende. | ![Regola luce](images/lux_gate.svg)<br>**Regola luce**<br>Mostra il profilo solo se la stanza è abbastanza buia. | ![Regola radar](images/mmwave_gate.svg)<br>**Regola radar**<br>Mostra il profilo solo se c'è qualcuno vicino. |
| ![Regola presenza](images/ha_presence_gate.svg)<br>**Regola presenza**<br>Mostra il profilo solo se un'entità di Home Assistant segnala una presenza. |  |  |  |

## Requisiti

- Componente The Circle **2.1 o successivo**, con il sensore testuale `profiles_list` e le azioni `get_profiles` e `get_profile` (vedi "Esportazione JSON" nel suo README).
- Componente The Circle **3.0 o successivo** per avere 10 livelli per anello. Con uno precedente la card ne mostra 6.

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
| `profiles_entity` | Sì | Il sensore testuale `profiles_list`. La card rilegge i profili quando cambia |
| `device` | No | Nome del dispositivo ESPHome, usato per chiamare le sue azioni (predefinito `the_circle`) |

## Esempi

| Risultato | Livelli, dal primo all'ultimo |
|-----------|-------------------------------|
| Orologio | Punto legato all'angolo delle ore (da 0 a 360), Punto legato all'angolo dei minuti (da 0 a 360) |
| Avanzamento del forno | Scia legata all'avanzamento (da 0 a 100), con "Colore in base al valore" |
| Orologio su sfondo tenue | Arcobaleno a bassa luminosità, poi i due punti |
| Campanello | Un disegno qualsiasi, più la regola Cicalino legata al sensore del campanello |

Per fare il primo:

1. Scegli un profilo e un anello.
2. Clicca un livello vuoto e scegli **Punto**.
3. Scrivi `sensor.the_circle_clock_hour_angle`, da `0` a `360`, e clicca **Applica**.
4. Fai lo stesso sul livello successivo con l'angolo dei minuti.
5. Clicca **Salva sulla scheda** per conservare il profilo dopo un riavvio.

Se un'entità appena collegata resta a 0, ricarica l'integrazione ESPHome del dispositivo.

## Sviluppo

Le animazioni sono fatte con il codice di disegno della card:

```bash
node tools/make-animations.mjs
```

`tests/` controlla che questo codice disegni esattamente ciò che disegna il componente; vedi l'intestazione di `tests/compare.mjs`. La specifica (in inglese) è in [docs/SPEC.md](docs/SPEC.md).

## Licenza

MIT
