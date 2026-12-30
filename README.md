# The Circle Card

[Italiano](README.it.md)

![Two LED rings showing a rainbow, a comet and a clock hand](images/the-circle.svg)

Lovelace card for the [The Circle](https://github.com/dvbit/the-circle) ESPHome component. It shows the rings live and lets you build their profiles from simple primitives, without writing YAML.

## What it does

- Draws the rings as the board draws them, layer by layer.
- Selects, activates and renames the 10 profiles.
- Edits every layer: primitive, parameters, up to four colours, brightness, entity, and colours that change with the value.
- Edits the rules of a profile: buzzer, light, radar and presence.
- Shows an animation of each primitive where you choose it. If your device asks for reduced motion, it shows a still picture.
- Speaks English, French, Italian, Spanish and German, following the language of Home Assistant.

## Primitives

A ring has several layers and the last one covers the others. Combine primitives to build a clock, a progress bar or an alert.

| | | | |
|:-:|:-:|:-:|:-:|
| ![Dot](images/dot.svg)<br>**Dot**<br>A point at an angle, fixed or set by an entity. Good for clock hands. | ![Arc](images/arc.svg)<br>**Arc**<br>A lit arc between two angles. An entity can set its length. | ![Trail](images/trail.svg)<br>**Trail**<br>A progress bar around the ring, in one colour or shaded. | ![Solid](images/solid.svg)<br>**Solid**<br>The whole ring in one colour. Good as a background. |
| ![Gradient](images/gradient.svg)<br>**Gradient**<br>A shade from one colour to another along an arc. | ![Segments](images/segment.svg)<br>**Segments**<br>Up to four parts in proportion to their values. | ![Pulse](images/pulse.svg)<br>**Pulse**<br>The whole ring fades in and out. | ![Spin](images/spin.svg)<br>**Spin**<br>A point that keeps going round. |
| ![Rainbow](images/rainbow.svg)<br>**Rainbow**<br>All the colours, turning around the ring. | ![Strobe](images/strobe.svg)<br>**Strobe**<br>The whole ring flashes. Good for alarms. | ![Sparkle](images/sparkle.svg)<br>**Sparkle**<br>Random points that light up and go out. | ![Comet](images/comet.svg)<br>**Comet**<br>A point that goes round with a fading tail. |
| ![Threshold](images/threshold.svg)<br>**Threshold**<br>The colour depends on the value of an entity: low, middle or high. | ![Buzzer](images/buzzer.svg)<br>**Buzzer**<br>Plays a sound when an entity turns on. | ![Light rule](images/lux_gate.svg)<br>**Light rule**<br>Shows the profile only when the room is dark enough. | ![Radar rule](images/mmwave_gate.svg)<br>**Radar rule**<br>Shows the profile only when someone is near. |
| ![Presence rule](images/ha_presence_gate.svg)<br>**Presence rule**<br>Shows the profile only while a Home Assistant entity says someone is there. | ![When](images/when.svg)<br>**When**<br>Shows the next layers only while a condition is true, or for some seconds. Good for a doorbell over the clock. | ![Mask](images/mask.svg)<br>**Mask**<br>Keeps an arc of the layers below and turns off the rest. An entity can set its length. | ![Rotate](images/rotate.svg)<br>**Rotate**<br>Turns all the layers below, by a fixed angle or without stopping. |
| ![Ticks](images/ticks.svg)<br>**Ticks**<br>Evenly spaced marks, like a clock face. If the second colour is black, larger marks use the first. | ![Repeat](images/repeat.svg)<br>**Repeat**<br>Repeats the layers below around the ring. One comet becomes three. | ![Wave](images/wave.svg)<br>**Wave**<br>Makes all the layers below breathe, blink or follow the value of an entity. | ![Countdown](images/countdown.svg)<br>**Countdown**<br>A ring that empties over a set time. The entity starts it when it turns on and cancels it when it turns off. |
| ![Series](images/series.svg)<br>**Series**<br>Sectors coloured from a list of numbers in one entity, such as the energy prices of the day. |  |  |  |

## Requirements

- The Circle component **2.1 or later**, with the `profiles_list` text sensor and the actions `get_profiles` and `get_profile` (see "JSON Export" in its README).
- The Circle component **3.0 or later** for 10 layers per ring. With an earlier one the card shows 6.
- The Circle component **3.1 or later** for When, Mask, Rotate and Ticks. With an earlier one the card does not offer them.
- The Circle component **3.2 or later** for Repeat, Wave, Countdown and Series.

## Installation

### HACS

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/dvbit/the-circle-card` with type **Dashboard**.
3. Install **The Circle Card** and reload the browser.

### Manual

1. Copy `the-circle-card.js` to `/config/www/`.
2. Add it as a dashboard resource:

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
| `profiles_entity` | Yes | The `profiles_list` text sensor. The card reads the profiles again when it changes. Its ID can include the area, such as `sensor.kitchen_the_circle_profiles_list` |
| `device` | No | Name of the ESPHome device, used to call its actions (default `the_circle`) |

## Examples

| Result | Layers, first to last |
|--------|-----------------------|
| Clock | Dot bound to the hour angle (0 to 360), Dot bound to the minute angle (0 to 360) |
| Oven progress | Trail bound to the progress (0 to 100), with "Colour by value" |
| Clock over a soft background | Rainbow at low brightness, then the two dots |
| Finger-shadow clock | Dot bound to the hour angle, Dot bound to the minute angle, Rotate by 180° |
| Doorbell over the clock | Ticks, the dots of the clock, When bound to the doorbell (any change, 10 seconds, 1 layer), Strobe |
| Rainbow oven progress | Rainbow, Mask bound to the progress (0 to 100) |
| Three chasing comets | Comet, Repeat with 3 copies |
| Kitchen timer | Ticks, Countdown bound to a helper |
| Energy prices of the day | Series bound to a sensor with 24 values, Dot bound to the hour (0 to 24) |
| Doorbell sound | Any drawing, plus the Buzzer rule bound to the doorbell sensor |

To make the first one:

1. Choose a profile and a ring.
2. Click an empty layer and choose **Dot**.
3. Enter `sensor.the_circle_clock_hour_angle`, from `0` to `360`, and click **Apply**.
4. Do the same on the next layer with the minute angle.
5. Click **Save to the board** to keep the profile after a restart.

If a newly bound entity stays at 0, reload the ESPHome integration of the device.

In the preview, When shows its layers as on the board, and always while you edit it or one of them. An alert that started before you opened the card is not shown. Countdown uses the time at which Home Assistant saw its entity turn on; while you edit it and it is not running, the preview shows it partly empty.

## Development

The animations are made with the drawing code of the card:

```bash
node tools/make-animations.mjs
```

`tests/` checks that this code draws exactly what the component draws; see the header of `tests/compare.mjs`. The specification is in [docs/SPEC.md](docs/SPEC.md).

## License

MIT
