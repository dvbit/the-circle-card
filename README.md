# The Circle Card

Custom Lovelace card for [The Circle](https://github.com/dvbit/the-circle) ESPHome LED ring component.

## Features

- **Live SVG preview** of 3 concentric LED rings with real-time animation
- **Profile management** — select, rename, activate (10 profiles)
- **Visual layer editor** — 13 primitive types with parameter sliders, color picker, entity binding
- **Control layer editor** — buzzer, lux gate, mmWave gate, HA presence gate
- **Direct ESPHome service calls** — no intermediate entities
- **Save to flash** from the card UI

## Installation

### HACS (recommended)
1. Add this repository as a custom repository in HACS (Frontend)
2. Install "The Circle Card"
3. Add the resource in your Lovelace configuration

### Manual
1. Download `the-circle-card.js` to `/config/www/`
2. Add resource in Lovelace:
   ```yaml
   resources:
     - url: /local/the-circle-card.js
       type: module
   ```

## Configuration

```yaml
type: custom:the-circle-card
profiles_entity: sensor.the_circle_profiles_list
device: the_circle
```

| Key | Required | Description |
|-----|----------|-------------|
| `profiles_entity` | Yes | Entity ID of the profiles list text sensor (signals changes) |
| `device` | No | ESPHome device name for service calls (default: `the_circle`) |

## Prerequisites

Requires [The Circle](https://github.com/dvbit/the-circle) ESPHome component **v2.1+** with the `profiles_list` text sensor and the two read actions `get_profiles` and `get_profile` (see its README, "JSON Export"):

```yaml
text_sensor:
  - platform: the_circle
    the_circle_id: circle
    profiles_list:
      name: "Profiles List"
```

## Versione italiana

La card legge i profili con le azioni `get_profiles` e `get_profile` del componente v2.1+; `profiles_entity` serve solo a segnalare i cambiamenti. `config_entity` non serve più e viene ignorata.

## Usage

1. **Select a profile** from the tab bar at the top
2. **Choose a strip** (Inner Aura / Outer Aura / Inner Glow)
3. **Click a layer** to edit it
4. **Set primitive type**, adjust parameters, pick color, bind entity
5. **Click Apply** to send the configuration to the device
6. **Click Save to Flash** to persist across reboots
7. The **SVG preview** shows a live simulation of the current profile

## Screenshot

The card displays 3 concentric rings matching the physical LED strips, with live rendering of all configured primitives including animated effects (pulse, spin, rainbow, comet).

## License

MIT
