# The Circle Card

[Italiano](README.it.md)

![Two LED rings showing a rainbow, a comet and a clock hand](images/the-circle.svg)

Lovelace card for the [The Circle](https://github.com/dvbit/the-circle) ESPHome component. It shows the rings live and lets you build their profiles from simple primitives, without writing YAML.

## What it does

- Draws the rings as the board draws them, layer by layer.
- Selects, activates and renames the 10 profiles.
- Edits every layer: primitive, parameters, up to four colours, brightness, entity, and colours that change with the value.
- Edits the rules of a profile: buzzer, light, radar, presence and activation.
- Shows an animation of each primitive where you choose it. If your device asks for reduced motion, it shows a still picture.
- Speaks English, French, Italian, Spanish and German, following the language of Home Assistant.

[Screenshots](#screenshots) · [Installation](#installation) · [Configuration](#configuration) · [How it works](#how-it-works) · [Making a profile](#making-a-profile) · [Primitives](#primitives) · [Combined profiles](#combined-profiles)

## Screenshots

| The card: live rings, profiles, layers and rules | Choosing a primitive |
|:---:|:---:|
| ![The card: live rings, profiles, layers and rules](images/screenshots/card-en.png) | ![Choosing a primitive](images/screenshots/primitives-en.png) |

| Editing a layer: a nine-minute countdown | Editing a rule: the doorbell shows its profile for 30 seconds |
|:---:|:---:|
| ![Editing a layer: a nine-minute countdown](images/screenshots/layer-en.png) | ![Editing a rule: the doorbell shows its profile for 30 seconds](images/screenshots/rule-en.png) |

## Requirements

- The Circle component **2.1 or later**, with the `profiles_list` text sensor and the actions `get_profiles` and `get_profile` (see "JSON Export" in its README).
- The Circle component **3.0 or later** for 10 layers per ring. With an earlier one the card shows 6.
- The Circle component **3.1 or later** for When, Mask, Rotate and Ticks. With an earlier one the card does not offer them.
- The Circle component **3.2 or later** for Repeat, Wave, Countdown and Series.
- The Circle component **3.3 or later** for the rule Activate profile, **3.4 or later** to choose what starts it. With an earlier one the card does not offer them.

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

## How it works

### Profiles, rings and layers

A **profile** is a complete picture for all the rings. There are 10 and one is shown at a time. Each profile has:

- for each **ring** (Inner Aura, Outer Aura and the optional Inner Glow), up to 10 **layers**;
- up to five **rules**, which apply to the whole profile: a sound, three conditions to show it, and a sensor that calls it up.

A layer holds one **primitive**: a simple drawing, such as a dot or a bar, or a change to other layers, such as a rotation. It has its own parameters, colours and brightness, and can follow an entity of Home Assistant.

```
Profile "Clock"
├── Inner Aura
│   ├── layer 1   Ticks   the clock face
│   ├── layer 2   Dot     hours,   bound to the hour angle
│   └── layer 3   Dot     minutes, bound to the minute angle
├── Outer Aura
│   └── layer 1   Trail   oven progress, bound to a sensor
└── Rules         only below 200 lux
```

### The drawing order

Every ring is drawn again many times a second. It starts dark, then its layers are drawn one after the other, from the first to the last. **Each layer covers what is already there.** Colours do not blend: where two layers light the same LED, the last one wins. The LEDs that a layer does not touch keep what is below.

| ![1. Solid](images/step-build-1.svg) | ![+ 2. Ticks](images/step-build-2.svg) | ![+ 3. Dot, hours](images/step-build-3.svg) | ![+ 4. Dot, minutes](images/step-build-4.svg) |
|:-:|:-:|:-:|:-:|
| 1. Solid | + 2. Ticks | + 3. Dot, hours | + 4. Dot, minutes |

So put backgrounds first and what matters most last. With the Solid layer at the end, it would cover the whole clock:

| ![Ticks, Dot, Dot, Solid](images/step-build-5.svg) |
|:-:|
| Ticks, Dot, Dot, Solid |

### Primitives that act on other layers

Five primitives draw nothing themselves:

- **Mask**, **Rotate**, **Repeat** and **Wave** change everything **below** them on the same ring, as it is at that point. What comes after stays as it is.
- **When** decides whether the **next** layers are drawn.

The place of these layers therefore changes the result:

| ![Rainbow, Ticks](images/step-order-1.svg) | ![Rainbow, Mask, Ticks: all the marks stay](images/step-order-2.svg) | ![Rainbow, Ticks, Mask: it also hides marks](images/step-order-3.svg) |
|:-:|:-:|:-:|
| Rainbow, Ticks | Rainbow, **Mask**, Ticks: all the marks stay | Rainbow, Ticks, **Mask**: it also hides marks |

A ring never acts on another one. To show something for a while over a clock, put When and its layers after the clock.

### Angles and entities

Angles start at 12 o'clock and go clockwise: 90° is 3 o'clock, 180° is 6 o'clock.

If you bind a layer to an entity, its value becomes an angle. You choose a **range**: its first value is 0° and its second is 360°. With the range 0 to 6000, a power of 1500 W fills a quarter of the ring. Values outside the range stop at its ends.

| Primitive | What the entity sets |
|---|---|
| Dot | the position |
| Arc, Trail, Gradient | the length, from the start angle |
| Mask | the length of the arc |
| Rotate | an extra turn, from 0° to 360° |
| Wave, mode 2 | the brightness |
| Threshold | the colour, and the position or length |
| Segments | the first value, as it is |
| When, Countdown, Series | see their sections: they do not use the range |
| Solid, Pulse, Spin, Strobe, Sparkle, Comet | only the colour, with colour by value |

States that are words count as numbers: `on`, `home`, `open`, `locked`, `heat` and `armed_away` are 1; `opening`, `closing` and `armed_home` are 0.5; `triggered` and `cool` are 2; `auto` is 3; any other word is 0. If the entity is unavailable, the first 13 types use the start of the range, and the later ones draw nothing or do nothing.

If an entity you have just bound stays at 0, reload the ESPHome integration of the device once: Home Assistant sends new entities to the board only when it connects.

### Colour by value

A layer bound to an entity can take its colour from the value. Two limits make three zones: below the first, between the two, and from the second up. They use the real value, not the angle. For example, limits 2000 and 4500 make a power bar green up to 2000 W, yellow up to 4500 W and red above.

It replaces the first colour of the layer, and works with Dot, Arc, Trail, Solid, Gradient, Segments, Pulse, Spin, Strobe, Sparkle, Comet and Countdown. Threshold and Series always use it.

### Rules

Rules belong to the profile, not to a ring. The light, radar and presence rules must all be true, otherwise every ring stays dark. The buzzer rule only plays a sound and only for the profile that is shown.

The activation rule is different: it works for every profile, also those not shown. When its sensor triggers it, its profile takes the place of the one on the rings, and then gives it back.

## Making a profile

For example, the hour hand of a clock:

1. Choose a profile and a ring.
2. Click an empty layer and choose **Dot**.
3. Enter `sensor.the_circle_clock_hour_angle`, from `0` to `360`, and click **Apply**.
4. Do the same on the next layer with the minute angle, `sensor.the_circle_clock_min_angle`.
5. Click **Save to the board** to keep the profile after a restart.

These two sensors are in `ha_package_the_circle.yaml` of [the component](https://github.com/dvbit/the-circle). Its README also has every example as YAML, ready to run.

In the preview, When shows its layers as on the board, and always while you edit it or one of them. An alert that started before you opened the card is not shown. Countdown uses the time at which Home Assistant saw its entity turn on; while you edit it and it is not running, the preview shows it partly empty.

## Primitives

There are 21 primitives for the layers and 5 rules. Click a name for its settings and examples.

**Shapes**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Dot](images/dot.svg)<br>**[Dot](#dot)** | ![Arc](images/arc.svg)<br>**[Arc](#arc)** | ![Trail](images/trail.svg)<br>**[Trail](#trail)** | ![Solid](images/solid.svg)<br>**[Solid](#solid)** |
| ![Gradient](images/gradient.svg)<br>**[Gradient](#gradient)** | ![Segments](images/segment.svg)<br>**[Segments](#segments)** | ![Ticks](images/ticks.svg)<br>**[Ticks](#ticks)** |  |

**Movement**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Pulse](images/pulse.svg)<br>**[Pulse](#pulse)** | ![Spin](images/spin.svg)<br>**[Spin](#spin)** | ![Rainbow](images/rainbow.svg)<br>**[Rainbow](#rainbow)** | ![Strobe](images/strobe.svg)<br>**[Strobe](#strobe)** |
| ![Sparkle](images/sparkle.svg)<br>**[Sparkle](#sparkle)** | ![Comet](images/comet.svg)<br>**[Comet](#comet)** |  |  |

**Data and time**

| | | | |
|:-:|:-:|:-:|:-:|
| ![Threshold](images/threshold.svg)<br>**[Threshold](#threshold)** | ![Countdown](images/countdown.svg)<br>**[Countdown](#countdown)** | ![Series](images/series.svg)<br>**[Series](#series)** |  |

**Changing other layers**

| | | | |
|:-:|:-:|:-:|:-:|
| ![When](images/when.svg)<br>**[When](#when)** | ![Mask](images/mask.svg)<br>**[Mask](#mask)** | ![Rotate](images/rotate.svg)<br>**[Rotate](#rotate)** | ![Repeat](images/repeat.svg)<br>**[Repeat](#repeat)** |
| ![Wave](images/wave.svg)<br>**[Wave](#wave)** |  |  |  |

In the examples, layer 1 is the first of the ring. They work on any ring. Replace the entities with yours. "Colour by value" lists the low colour, the first limit, the middle colour, the second limit and the high colour.

### Shapes

#### Dot

A point at an angle, fixed or set by an entity. Use it for clock hands and pointers.

| Setting | Meaning | Values |
|---|---|---|
| Angle° | Position. Not used with an entity | 0–360 |
| LEDs on each side | Extra LEDs on each side | 0–20 |

Example: **Hour hand**

![Hour hand](images/example-dot-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Dot** | LEDs on each side: **3**<br>Colour: `#ff0000`<br>Entity: `sensor.the_circle_clock_hour_angle` from **0** to **360** |

Example: **Direction of the sun, with north at 12 o'clock**

![Direction of the sun, with north at 12 o'clock](images/example-dot-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Dot** | LEDs on each side: **5**<br>Colour: `#ffc800`<br>Entity: `sensor.sun_solar_azimuth` from **0** to **360** |

This sensor of the Sun integration is off at first: enable it in the settings of its entity.

#### Arc

A lit part of the ring between two angles. It can cross 12 o'clock. At the minimum value one LED stays on.

| Setting | Meaning | Values |
|---|---|---|
| Start° | Start angle | 0–360 |
| End° | End angle. With an entity: start + value | 0–360 |

Example: **Working hours on a clock face, from 9 to 5**

![Working hours on a clock face, from 9 to 5](images/example-arc-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Arc** | Start°: **270**<br>End°: **150**<br>Colour: `#003c78` |

Example: **Phone battery, from 6 o'clock**

![Phone battery, from 6 o'clock](images/example-arc-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Arc** | Start°: **180**<br>Colour: `#00c8ff`<br>Entity: `sensor.phone_battery_level` from **0** to **100** |

#### Trail

A progress bar, in one colour or shaded. At the minimum value it is off.

| Setting | Meaning | Values |
|---|---|---|
| Start° | Start angle | 0–360 |
| End° | End angle. With an entity: start + value | 0–360 |
| Fill | Choose one | One colour, Shaded |

Example: **Dishwasher progress**

![Dishwasher progress](images/example-trail-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail** | Start°: **0**<br>Fill: **One colour**<br>Colour: `#0080ff`<br>Entity: `sensor.dishwasher_progress` from **0** to **100** |

Example: **Oven progress, shaded from green to red**

![Oven progress, shaded from green to red](images/example-trail-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail** | Start°: **0**<br>Fill: **Shaded**<br>Colour: `#00ff00`, `#ff0000`<br>Entity: `sensor.oven_progress` from **0** to **100** |

#### Solid

The whole ring in one colour. Use it as a background, or bind it and let the colour follow the value.

Example: **Soft night light**

![Soft night light](images/example-solid-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Solid** | Colour: `#ff8c28`<br>Brightness: **60** |

Example: **Front door: red if unlocked, green if locked**

![Front door: red if unlocked, green if locked](images/example-solid-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Solid** | Colour: `#ffffff`<br>Entity: `lock.front_door` from **0** to **1**<br>Colour by value: `#ff0000` **0.5** `#00ff00` **2** `#00ff00` |

#### Gradient

A shade from the first to the second colour along an arc.

| Setting | Meaning | Values |
|---|---|---|
| Start° | Start angle | 0–360 |
| End° | End angle. With an entity: start + value | 0–360 |

Example: **Sunset on the upper half**

![Sunset on the upper half](images/example-gradient-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient** | Start°: **270**<br>End°: **90**<br>Colour: `#ff3c00`, `#7800a0` |

Example: **Water tank level, from blue to white**

![Water tank level, from blue to white](images/example-gradient-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient** | Start°: **0**<br>Colour: `#0028ff`, `#c8e6ff`<br>Entity: `sensor.water_tank_level` from **0** to **100** |

#### Segments

Up to four parts, each in proportion to its value and with its own colour.

| Setting | Meaning | Values |
|---|---|---|
| Value 1 | Size of part 1. Not used with an entity | 0–1000 |
| Value 2 | Size of part 2 | 0–1000 |
| Value 3 | Size of part 3 | 0–1000 |
| Value 4 | Size of part 4 | 0–1000 |

An entity can set only the first value: the other three are fixed.

Example: **How a day is divided: sleep, work, home, free time**

![How a day is divided: sleep, work, home, free time](images/example-segment-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Segments** | Value 1: **8**<br>Value 2: **8**<br>Value 3: **3**<br>Value 4: **5**<br>Colour: `#3c3cc8`, `#ff7800`, `#00b478`, `#ffdc00` |

#### Ticks

Evenly spaced marks, starting at 12 o'clock.

| Setting | Meaning | Values |
|---|---|---|
| Marks | How many | 1–60 |
| A larger mark every | A larger mark every so many, 0 = none | 0–60 |
| Normal marks: extra LEDs on each side | Extra LEDs on each side | 0–10 |
| Larger marks: extra LEDs on each side | Extra LEDs on each side | 0–10 |

The first colour is for normal marks, the second for larger ones. If the second is black, both use the first.

Example: **Clock face with yellow quarters**

![Clock face with yellow quarters](images/example-ticks-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks** | Marks: **12**<br>A larger mark every: **3**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **1**<br>Colour: `#3c3c50`, `#ffc800` |

Example: **One mark a minute, larger every five**

![One mark a minute, larger every five](images/example-ticks-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks** | Marks: **60**<br>A larger mark every: **5**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **1**<br>Colour: `#1e1e2d`, `#9696be` |

### Movement

#### Pulse

The whole ring fades in and out.

| Setting | Meaning | Values |
|---|---|---|
| Cycles per minute | Cycles per minute | 1–120 |
| Lowest brightness | Lowest brightness | 0–1 |
| Highest brightness | Highest brightness | 0–1 |

Example: **Slow white breathing**

![Slow white breathing](images/example-pulse-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Pulse** | Cycles per minute: **10**<br>Lowest brightness: **0.05**<br>Highest brightness: **1**<br>Colour: `#ffffff`<br>Brightness: **180** |

Example: **Breathing in the colour of the CO₂ level**

![Breathing in the colour of the CO₂ level](images/example-pulse-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Pulse** | Cycles per minute: **20**<br>Lowest brightness: **0.2**<br>Highest brightness: **1**<br>Colour: `#ffffff`<br>Entity: `sensor.living_room_co2` from **400** to **2000**<br>Colour by value: `#00ff00` **800** `#ffff00` **1200** `#ff0000` |

#### Spin

A point that keeps going round.

| Setting | Meaning | Values |
|---|---|---|
| LEDs on each side | Extra LEDs on each side | 0–20 |
| Turns per minute | Turns per minute | 1–60 |
| Direction | Choose one | Clockwise, Anticlockwise |

Example: **Waiting sign**

![Waiting sign](images/example-spin-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Spin** | LEDs on each side: **2**<br>Turns per minute: **20**<br>Direction: **Clockwise**<br>Colour: `#ffaa00` |

Example: **One turn a minute**

![One turn a minute](images/example-spin-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Spin** | LEDs on each side: **0**<br>Turns per minute: **1**<br>Direction: **Clockwise**<br>Colour: `#005aff` |

It takes a minute, but it does not point at the real seconds.

#### Rainbow

All the colours around the ring, turning.

| Setting | Meaning | Values |
|---|---|---|
| Turns per minute | Turns per minute | 1–30 |

Example: **Slow and soft rainbow**

![Slow and soft rainbow](images/example-rainbow-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Rainbow** | Turns per minute: **3**<br>Brightness: **80** |

#### Strobe

The whole ring flashes. While it is off, the layers below show.

| Setting | Meaning | Values |
|---|---|---|
| Flashes per second | Flashes per second | 0.5–20 |
| Share of time on | Share of the time it is on | 0.1–0.9 |

Fast flashing can trigger seizures in people with photosensitive epilepsy: stay below 3 flashes per second where others can see it.

Example: **Alert**

![Alert](images/example-strobe-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Strobe** | Flashes per second: **2**<br>Share of time on: **0.5**<br>Colour: `#ff0000` |

Example: **Beacon: a short flash every two seconds**

![Beacon: a short flash every two seconds](images/example-strobe-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Strobe** | Flashes per second: **0.5**<br>Share of time on: **0.1**<br>Colour: `#ffffff` |

#### Sparkle

Random LEDs that light up and go out.

| Setting | Meaning | Values |
|---|---|---|
| Share of LEDs lit | Share of the LEDs lit | 0.01–0.5 |
| Changes per second | Changes per second | 1–30 |

Example: **Warm twinkle**

![Warm twinkle](images/example-sparkle-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Sparkle** | Share of LEDs lit: **0.05**<br>Changes per second: **5**<br>Colour: `#ffbe5a` |

Example: **Snow**

![Snow](images/example-sparkle-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Sparkle** | Share of LEDs lit: **0.15**<br>Changes per second: **2**<br>Colour: `#bedcff`<br>Brightness: **150** |

#### Comet

A point that goes round with a fading tail.

| Setting | Meaning | Values |
|---|---|---|
| Turns per minute | Turns per minute | 1–30 |
| Tail | Length in LEDs | 5–60 |
| Direction | Choose one | Clockwise, Anticlockwise |

Example: **Working…**

![Working…](images/example-comet-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Comet** | Turns per minute: **10**<br>Tail: **40**<br>Direction: **Clockwise**<br>Colour: `#00ffc8` |

Example: **Anticlockwise, short tail**

![Anticlockwise, short tail](images/example-comet-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Comet** | Turns per minute: **20**<br>Tail: **15**<br>Direction: **Anticlockwise**<br>Colour: `#b43cff` |

### Data and time

#### Threshold

The colour depends on the value of an entity: low, middle or high. Limits and colours are those of [colour by value](#colour-by-value), always on here.

| Setting | Meaning | Values |
|---|---|---|
| Show as | Choose one | Whole ring, Trail, Dot |
| LEDs on each side | Extra LEDs on each side | 0–10 |

The entity is required. For a bar, prefer Trail with colour by value: at the top of the range, the bar of Threshold shows a single LED.

Example: **Air quality at a glance**

![Air quality at a glance](images/example-threshold-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Threshold** | Show as: **Whole ring**<br>LEDs on each side: **0**<br>Entity: `sensor.living_room_co2` from **400** to **2000**<br>Colour by value: `#00ff00` **800** `#ffff00` **1200** `#ff0000`<br>Brightness: **150** |

Example: **Humidity as a coloured pointer**

![Humidity as a coloured pointer](images/example-threshold-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Threshold** | Show as: **Dot**<br>LEDs on each side: **4**<br>Entity: `sensor.living_room_humidity` from **0** to **100**<br>Colour by value: `#ff7800` **40** `#00ff00` **60** `#005aff` |

#### Countdown

A ring that empties over a set time. The board measures it.

| Setting | Meaning | Values |
|---|---|---|
| Seconds | Length | 1–86400 |
| Start° | Start angle | 0–360 |
| Direction | Choose one | Clockwise, Anticlockwise |

The entity is required: turning on starts the countdown and turning off cancels it. With a Home Assistant timer, `active` counts as on, but the length is still the one set here.

It goes on if the profile changes or the entity becomes unavailable. A restart of the board cancels it. With limits, the colour follows the percentage left.

Example: **Tea, 4 minutes**

![Tea, 4 minutes](images/example-countdown-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Countdown** | Seconds: **240**<br>Start°: **0**<br>Direction: **Clockwise**<br>Colour: `#00c878`<br>Entity: `input_boolean.tea_timer` |

Example: **Laundry timer that turns yellow, then red**

![Laundry timer that turns yellow, then red](images/example-countdown-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Countdown** | Seconds: **3600**<br>Start°: **0**<br>Direction: **Clockwise**<br>Colour: `#00ff00`<br>Entity: `timer.laundry`<br>Colour by percentage left: `#ff0000` **10** `#ffff00` **30** `#00ff00` |

#### Series

Equal sectors, coloured from a list of numbers in one entity, such as `0.12,0.15,0.31`.

| Setting | Meaning | Values |
|---|---|---|
| Sectors | 0 = as many as the values | 0–48 |
| Start° | Start angle | 0–360 |

The entity is required. Limits and colours are those of [colour by value](#colour-by-value), always on here.

Home Assistant limits a state to 255 characters: with 24 prices, use up to 3 decimals. A missing or unreadable value leaves its sector as drawn below.

Example: **Energy prices of the day, hour by hour**

![Energy prices of the day, hour by hour](images/example-series-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Series** | Sectors: **24**<br>Start°: **0**<br>Entity: `sensor.energy_prices_today`<br>Colour by value: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000` |

Example: **Rain in the next hour, every 5 minutes**

![Rain in the next hour, every 5 minutes](images/example-series-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Series** | Sectors: **12**<br>Start°: **0**<br>Entity: `sensor.rain_next_hour`<br>Colour by value: `#141428` **0.1** `#0078ff` **2** `#a000ff` |

### Changing other layers

#### When

Shows the next layers only while a condition is true, or for a set time after it becomes true.

| Setting | Meaning | Values |
|---|---|---|
| Next layers controlled | How many of the next layers it controls, counting empty ones | 1–9 |
| Condition | Choose one | On, Off, Above, Below, Any change (doorbell, event) |
| Limit | For above and below | any |
| Seconds | 0 = as long as the condition is true | 0–86400 |

The entity is required. "Any change" is for doorbells and other event entities; it lasts 10 seconds if no time is given.

With a time set, the layers stay for the whole time, and a new trigger restarts it. The first value after a restart never starts it.

Example: **Flash for 10 seconds when someone rings**

![Flash for 10 seconds when someone rings](images/example-when-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **When**<br><em>any change, 10 seconds, 1 layer</em> | Next layers controlled: **1**<br>Condition: **Any change (doorbell, event)**<br>Seconds: **10**<br>Entity: `event.doorbell` |
| 2 | **Strobe**<br><em>what it shows</em> | Flashes per second: **2**<br>Share of time on: **0.5**<br>Colour: `#ff0000` |

Example: **Red ring while the freezer is above -15 °C**

![Red ring while the freezer is above -15 °C](images/example-when-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **When** | Next layers controlled: **1**<br>Condition: **Above**<br>Limit: **-15**<br>Seconds: **0**<br>Entity: `sensor.freezer_temperature` |
| 2 | **Pulse** | Cycles per minute: **30**<br>Lowest brightness: **0.2**<br>Highest brightness: **1**<br>Colour: `#ff0000` |

#### Mask

Keeps an arc of what is below and turns off the rest, or the opposite.

| Setting | Meaning | Values |
|---|---|---|
| Start° | Start angle | 0–360 |
| End° | End angle. Not used with an entity: the value sets the length | 0–360 |
| Arc | Choose one | Keep it, turn off the rest, Turn it off, keep the rest |

Example: **Rainbow progress bar**

![Rainbow progress bar](images/example-mask-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Rainbow** | Turns per minute: **5** |
| 2 | **Mask** | Start°: **0**<br>Arc: **Keep it, turn off the rest**<br>Entity: `sensor.oven_progress` from **0** to **100** |

Example: **Leave out the lowest part of the ring**

![Leave out the lowest part of the ring](images/example-mask-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Solid** | Colour: `#0078ff` |
| 2 | **Mask** | Start°: **150**<br>End°: **210**<br>Arc: **Turn it off, keep the rest** |

#### Rotate

Turns everything below it, by a fixed angle, without stopping, or by the value of an entity.

| Setting | Meaning | Values |
|---|---|---|
| Angle° | Fixed turn | -360–360 |
| Turns per minute | Turns per minute, negative is anticlockwise | -60–60 |

With an entity, the value adds 0° (at the minimum) to 360° (at the maximum).

Example: **Finger-shadow clock**

![Finger-shadow clock](images/example-rotate-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Dot** | LEDs on each side: **5**<br>Colour: `#ffffff`<br>Entity: `sensor.the_circle_clock_hour_angle` from **0** to **360** |
| 2 | **Dot** | LEDs on each side: **3**<br>Colour: `#ffffff`<br>Entity: `sensor.the_circle_clock_min_angle` from **0** to **360** |
| 3 | **Rotate** | Angle°: **180**<br>Turns per minute: **0** |

The light is opposite to the time, so a finger in the centre casts its shadow on the right hour.

Example: **Moving shade**

![Moving shade](images/example-rotate-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient** | Start°: **0**<br>End°: **300**<br>Colour: `#00143c`, `#00c8ff` |
| 2 | **Rotate** | Angle°: **0**<br>Turns per minute: **10** |

#### Repeat

Repeats what is below around the ring.

| Setting | Meaning | Values |
|---|---|---|
| Copies | How many in all | 2–12 |
| What to repeat | Choose one | The whole drawing, turned, The first slice, The first slice, mirrored |

Slices start at 12 o'clock. In mode 0, where the copies meet, the original wins.

Example: **Three comets that chase each other**

![Three comets that chase each other](images/example-repeat-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Comet** | Turns per minute: **10**<br>Tail: **40**<br>Direction: **Clockwise**<br>Colour: `#00ffc8` |
| 2 | **Repeat** | Copies: **3**<br>What to repeat: **The whole drawing, turned** |

Example: **Volume that grows on both sides, from the top to the bottom**

![Volume that grows on both sides, from the top to the bottom](images/example-repeat-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>0–100 % fills half of the ring</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#b43cff`<br>Entity: `sensor.living_room_volume` from **0** to **200** |
| 2 | **Repeat** | Copies: **2**<br>What to repeat: **The first slice, mirrored** |

#### Wave

Changes the brightness of everything below it.

| Setting | Meaning | Values |
|---|---|---|
| Mode | Choose one | Breathe, Blink, Follow the entity |
| Cycles per minute | Cycles per minute, for modes 0 and 1 | 1–300 |
| Lowest brightness | Lowest brightness | 0–1 |
| Highest brightness | Highest brightness | 0–1 |

Mode 2 needs an entity. While it is unavailable, the brightness stays at the minimum.

Example: **A breathing shade**

![A breathing shade](images/example-wave-1.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient** | Start°: **0**<br>End°: **360**<br>Colour: `#ff3c00`, `#7800ff` |
| 2 | **Wave** | Mode: **Breathe**<br>Cycles per minute: **20**<br>Lowest brightness: **0.2**<br>Highest brightness: **1** |

Example: **Dimmer in a dark room**

![Dimmer in a dark room](images/example-wave-2.svg)

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks** | Marks: **12**<br>A larger mark every: **3**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **1**<br>Colour: `#ffffff` |
| 2 | **Wave** | Mode: **Follow the entity**<br>Lowest brightness: **0.1**<br>Highest brightness: **1**<br>Entity: `sensor.living_room_illuminance` from **0** to **200** |

### Rules of a profile

#### Buzzer

![Buzzer](images/buzzer.svg)

Plays a sound when an entity turns on, while its profile is active.

The sounds differ in rhythm, not in pitch.

Example: **Chime when the oven is done**

**Rules for the profile**

- Buzzer. Sound **Chime**, entity `binary_sensor.oven_finished`

#### Light rule

![Light rule](images/lux_gate.svg)

Shows the profile only when the room is dark enough, read by the light sensor of the board.

Example: **Only below 300 lux**

**Rules for the profile**

- Light rule. Show below (lux): **300**

#### Radar rule

![Radar rule](images/mmwave_gate.svg)

Shows the profile only when the radar of the board sees someone near.

Example: **Only with someone within 2 metres**

**Rules for the profile**

- Radar rule. Within (cm): **200**

#### Presence rule

![Presence rule](images/ha_presence_gate.svg)

Shows the profile only while an entity of Home Assistant is on or home.

Example: **Only when the living room is occupied**

**Rules for the profile**

- Presence rule. Entity: `binary_sensor.living_room_occupancy`

#### Activate profile

![Activate profile](images/activate_profile.svg)

Shows its profile when an entity turns on, turns off or changes, whatever profile is shown at that moment. The entity can be a binary sensor, a switch, a light or a helper: anything whose states are on and off.

**Starts when the sensor** decides what starts the rule: the sensor turns on, turns off, or changes either way.

**Go back** decides when the previous profile returns: after the seconds you set, or when the sensor changes again. In the second case there is no time to set. With 0 seconds the profile stays. A rule that starts at every change has only the seconds.

- If the sensor starts the rule again before the end, the time restarts.
- If two rules are in progress, the last one started is shown. When it ends, the other one comes back, if it is still in progress.
- If you choose a profile yourself, or an automation does, it stays, and the rules in progress are cancelled. They start again the next time their sensor triggers them.
- The state the sensor already has when the board restarts, or when you create the rule, does not start it. An unavailable sensor changes nothing.
- The first time you use a sensor, reload the ESPHome integration of the device once: until then the board does not receive it, and the rule does not start.
- The other rules of the profile still count: if its light rule is not met, the rings stay dark.
- Saving the profiles while a rule is in progress keeps the previous one as the profile to show after a restart.

The rule needs firmware 3.3 and card 2.3. Starting it when the sensor turns off or changes needs firmware 3.4 and card 2.4; rules made before keep starting when it turns on.

Example: **Show the profile for 30 seconds when someone rings**

**Rules for the profile**

- Activate profile. Starts when the sensor: **turns on**. Go back: **After a time**, seconds: **30**, entity: `binary_sensor.doorbell_ringing`

Example: **Show the profile as long as the TV is on**

**Rules for the profile**

- Activate profile. Starts when the sensor: **turns on**. Go back: **When the sensor changes again**, entity: `binary_sensor.tv_on`

Example: **In the evening, switch to this profile and stay there**

**Rules for the profile**

- Activate profile. Starts when the sensor: **turns on**. Go back: **After a time**, seconds: **0**, entity: `binary_sensor.evening`

Example: **On an empty profile: rings dark while the lamp is off**

**Rules for the profile**

- Activate profile. Starts when the sensor: **turns off**. Go back: **When the sensor changes again**, entity: `switch.lamp`

Example: **Show the profile for 10 seconds every time the door opens or closes**

**Rules for the profile**

- Activate profile. Starts when the sensor: **changes**. Seconds: **10**, entity: `binary_sensor.front_door`

## Combined profiles

Complete profiles made of several primitives. Follow the tables from layer 1, then click **Save to the board**. In the pictures the outer circle is the Inner Aura, as in the preview of the card, and time runs faster than in real life.

| | | |
|:-:|:-:|:-:|
| [Evening clock](#evening-clock) | [Energy now](#energy-now) | [Energy prices](#energy-prices) |
| [Pomodoro timer](#pomodoro-timer) | [Who is home](#who-is-home) | [Pasta timer](#pasta-timer) |
| [Wind](#wind) | [House and outside temperature](#house-and-outside-temperature) | [Camera intrusion alarm](#camera-intrusion-alarm) |
| [Air quality](#air-quality) | [Oven and washing machine](#oven-and-washing-machine) | [Doorbell](#doorbell) |

### Evening clock

![Evening clock](images/profile-clock.svg)

A clock that lights up only in the dark and when someone is near.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks**<br><em>clock face</em> | Marks: **12**<br>A larger mark every: **3**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **1**<br>Colour: `#3c3c50`, `#9696be` |
| 2 | **Dot**<br><em>hours</em> | LEDs on each side: **3**<br>Colour: `#ff5000`<br>Entity: `sensor.the_circle_clock_hour_angle` from **0** to **360** |
| 3 | **Dot**<br><em>minutes</em> | LEDs on each side: **1**<br>Colour: `#ffffff`<br>Entity: `sensor.the_circle_clock_min_angle` from **0** to **360** |

**Rules for the profile**

- Light rule. Show below (lux): **200**
- Radar rule. Within (cm): **300**

The hands come after the face, so they cover its marks. The two angle sensors are in `ha_package_the_circle.yaml`.

### Energy now

![Energy now](images/profile-energy.svg)

Power used by the house on one ring, solar power on the other, both from 0 to 6 kW. Sparkles show that you are exporting.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>house, W</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#00ff00`<br>Entity: `sensor.house_power` from **0** to **6000**<br>Colour by value: `#00ff00` **2000** `#ffff00` **4500** `#ff0000` |
| 2 | **Ticks**<br><em>one mark for each kW</em> | Marks: **6**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **1**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff`<br>Brightness: **120** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>solar, W</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#ff9600`<br>Entity: `sensor.solar_power` from **0** to **6000** |
| 2 | **When**<br><em>exporting more than 100 W</em> | Next layers controlled: **1**<br>Condition: **Above**<br>Limit: **100**<br>Seconds: **0**<br>Entity: `sensor.grid_export_power` |
| 3 | **Sparkle** | Share of LEDs lit: **0.12**<br>Changes per second: **6**<br>Colour: `#00ff50` |
| 4 | **Ticks** | Marks: **6**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff`<br>Brightness: **120** |

If the orange bar is longer than the other one, the sun covers the house.

### Energy prices

![Energy prices](images/profile-prices.svg)

The 24 prices of the day as sectors, with a pointer on the present hour. The other ring has the colour of the present price.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Series**<br><em>price of each hour</em> | Sectors: **24**<br>Start°: **0**<br>Entity: `sensor.energy_prices_today`<br>Colour by value: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000`<br>Brightness: **150** |
| 2 | **Dot**<br><em>black edge, so that the pointer stands out</em> | LEDs on each side: **4**<br>Colour: `#000000`<br>Entity: `sensor.hour_of_day` from **0** to **24** |
| 3 | **Dot**<br><em>present hour</em> | LEDs on each side: **2**<br>Colour: `#ffffff`<br>Entity: `sensor.hour_of_day` from **0** to **24** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Threshold**<br><em>present price</em> | Show as: **Whole ring**<br>LEDs on each side: **0**<br>Entity: `sensor.energy_price_now` from **0** to **0.5**<br>Colour by value: `#00ff00` **0.15** `#ffff00` **0.25** `#ff0000`<br>Brightness: **120** |

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

```yaml
template:
  - sensor:
      # A list such as 0.121,0.115,... : replace the entity and the attribute with yours
      - name: Energy prices today
        state: >
          {{ state_attr('sensor.my_prices', 'prices') | map('round', 3) | join(',') }}
        availability: >
          {{ state_attr('sensor.my_prices', 'prices') is not none }}
      - name: Hour of day
        state: "{{ now().hour + now().minute / 60 }}"
```

</details>

### Pomodoro timer

![Pomodoro timer](images/profile-pomodoro.svg)

25 minutes of work in red, then 5 minutes of break in green. The other ring counts the finished rounds, up to four.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Countdown**<br><em>work, 25 minutes</em> | Seconds: **1500**<br>Start°: **0**<br>Direction: **Clockwise**<br>Colour: `#ff1e00`<br>Entity: `input_boolean.pomodoro_focus` |
| 2 | **Countdown**<br><em>break, 5 minutes</em> | Seconds: **300**<br>Start°: **0**<br>Direction: **Clockwise**<br>Colour: `#00dc50`<br>Entity: `input_boolean.pomodoro_break` |
| 3 | **Ticks**<br><em>five equal parts: 5 minutes of work or 1 of break</em> | Marks: **5**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **1**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff`<br>Brightness: **120** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks**<br><em>four wide marks</em> | Marks: **4**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **10**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ff7800` |
| 2 | **Rotate**<br><em>to the middle of each quarter</em> | Angle°: **45**<br>Turns per minute: **0** |
| 3 | **Mask**<br><em>shows only the finished ones</em> | Start°: **0**<br>Arc: **Keep it, turn off the rest**<br>Entity: `counter.pomodoro` from **0** to **4** |

**Rules for the profile**

- Buzzer. Sound **Chime**, entity `input_boolean.pomodoro_break`

To start, turn on `input_boolean.pomodoro_focus`. The automations go from work to break and back, and stop after four rounds.

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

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

### Who is home

![Who is home](images/profile-presence.svg)

Each person has a quarter of the ring, coloured while they are home and grey while they are out. The other ring breathes while someone is in the living room.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Arc**<br><em>a grey quarter…</em> | Start°: **5**<br>End°: **85**<br>Colour: `#23232d` |
| 2 | **Repeat**<br><em>…repeated four times</em> | Copies: **4**<br>What to repeat: **The first slice** |
| 3 | **When**<br><em>Anna is home</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `person.anna` |
| 4 | **Arc** | Start°: **5**<br>End°: **85**<br>Colour: `#ff7800` |
| 5 | **When**<br><em>Ben is home</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `person.ben` |
| 6 | **Arc** | Start°: **95**<br>End°: **175**<br>Colour: `#0078ff` |
| 7 | **When**<br><em>Carla is home</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `person.carla` |
| 8 | **Arc** | Start°: **185**<br>End°: **265**<br>Colour: `#ff0078` |
| 9 | **When**<br><em>Dan is home</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `person.dan` |
| 10 | **Arc** | Start°: **275**<br>End°: **355**<br>Colour: `#00dc5a` |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **When**<br><em>living room occupied</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `binary_sensor.living_room_occupancy` |
| 2 | **Pulse** | Cycles per minute: **10**<br>Lowest brightness: **0.15**<br>Highest brightness: **0.7**<br>Colour: `#5a78ff` |

This uses all 10 layers of the ring. For three people, use thirds: arcs of 110° and Repeat with 3 copies.

### Pasta timer

![Pasta timer](images/profile-pasta.svg)

Nine minutes, one mark each. The ring is green, then yellow, and red in the last minute. When the pasta is ready, the other ring blinks and the buzzer sounds.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Countdown**<br><em>9 minutes, colour by percentage left</em> | Seconds: **540**<br>Start°: **0**<br>Direction: **Clockwise**<br>Colour: `#00ff00`<br>Entity: `input_boolean.pasta_timer`<br>Colour by percentage left: `#ff0000` **11.2** `#ffff00` **34** `#00ff00` |
| 2 | **Ticks**<br><em>one mark a minute</em> | Marks: **9**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **1**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff`<br>Brightness: **120** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **When**<br><em>ready: shows 2 layers</em> | Next layers controlled: **2**<br>Condition: **On**<br>Seconds: **0**<br>Entity: `input_boolean.pasta_ready` |
| 2 | **Solid** | Colour: `#ff5000` |
| 3 | **Wave**<br><em>blinks</em> | Mode: **Blink**<br>Cycles per minute: **60**<br>Lowest brightness: **0.1**<br>Highest brightness: **1** |

**Rules for the profile**

- Buzzer. Sound **Alarm**, entity `input_boolean.pasta_ready`
- Activate profile. Starts when the sensor: **turns on**. Go back: **When the sensor changes again**, entity: `binary_sensor.pasta_in_progress`

Turn on `input_boolean.pasta_timer`: the profile appears by itself, and the previous one comes back after the signal. For another shape, change the seconds, the number of marks and the minutes of the automation. For the last minute in red, set the first limit just above 100 divided by the minutes.

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

```yaml
input_boolean:
  pasta_timer:
    name: Pasta timer
  pasta_ready:
    name: Pasta ready

template:
  - binary_sensor:
      # On from the start of the timer to the end of the signal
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
      # First the signal, then the timer: the profile must not go away in between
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

### Wind

![Wind](images/profile-wind.svg)

A compass with a pointer on where the wind comes from. The other ring shows the speed from 0 to 100 km/h, a white dot for the gusts, and blinks when they pass 60.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks**<br><em>compass points</em> | Marks: **8**<br>A larger mark every: **2**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **2**<br>Colour: `#3c3c50`, `#9696be` |
| 2 | **Dot**<br><em>north</em> | Angle°: **0**<br>LEDs on each side: **2**<br>Colour: `#ff0000` |
| 3 | **Dot**<br><em>where it comes from</em> | LEDs on each side: **9**<br>Colour: `#00dcff`<br>Entity: `sensor.wind_bearing` from **0** to **360** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>speed, km/h</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#00ff00`<br>Entity: `sensor.wind_speed` from **0** to **100**<br>Colour by value: `#00ff00` **30** `#ffff00` **60** `#ff0000` |
| 2 | **Dot**<br><em>gusts</em> | LEDs on each side: **1**<br>Colour: `#ffffff`<br>Entity: `sensor.wind_gust_speed` from **0** to **100** |
| 3 | **When**<br><em>gusts above 60 km/h</em> | Next layers controlled: **1**<br>Condition: **Above**<br>Limit: **60**<br>Seconds: **0**<br>Entity: `sensor.wind_gust_speed` |
| 4 | **Wave**<br><em>blinks</em> | Mode: **Blink**<br>Cycles per minute: **60**<br>Lowest brightness: **0.3**<br>Highest brightness: **1** |

To show where the wind goes instead, add Rotate by 180° after the pointer, and draw the marks and the north after it.

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

```yaml
template:
  - sensor:
      # Replace weather.home with your weather entity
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

### House and outside temperature

![House and outside temperature](images/profile-temperature.svg)

Two thermometers with the same scale, from -10 to 40 °C, so you can compare them at a glance. A green dot marks the target of the thermostat, and the outside ring sparkles below zero.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient**<br><em>the whole scale</em> | Start°: **0**<br>End°: **360**<br>Colour: `#003cff`, `#ff1e00` |
| 2 | **Mask**<br><em>up to the house temperature</em> | Start°: **0**<br>Arc: **Keep it, turn off the rest**<br>Entity: `sensor.living_room_temperature` from **-10** to **40** |
| 3 | **Ticks**<br><em>every 10 °C</em> | Marks: **5**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff` |
| 4 | **Dot**<br><em>target</em> | LEDs on each side: **2**<br>Colour: `#00ff00`<br>Entity: `sensor.thermostat_target` from **-10** to **40** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Gradient** | Start°: **0**<br>End°: **360**<br>Colour: `#003cff`, `#ff1e00` |
| 2 | **Mask**<br><em>up to the outside temperature</em> | Start°: **0**<br>Arc: **Keep it, turn off the rest**<br>Entity: `sensor.outside_temperature` from **-10** to **40** |
| 3 | **Ticks** | Marks: **5**<br>A larger mark every: **0**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **0**<br>Colour: `#ffffff` |
| 4 | **When**<br><em>below 0 °C</em> | Next layers controlled: **1**<br>Condition: **Below**<br>Limit: **0**<br>Seconds: **0**<br>Entity: `sensor.outside_temperature` |
| 5 | **Sparkle** | Share of LEDs lit: **0.12**<br>Changes per second: **4**<br>Colour: `#bedcff` |

Mask works only on the layers below it, so the marks and the dot, drawn later, are always complete.

### Camera intrusion alarm

![Camera intrusion alarm](images/profile-camera.svg)

Normally a dim clock. If a camera sees a person while the alarm is armed, red and blue halves turn for 30 seconds and the buzzer sounds. The other ring shows which side of the house it is.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Ticks**<br><em>clock face</em> | Marks: **12**<br>A larger mark every: **3**<br>Normal marks: extra LEDs on each side: **0**<br>Larger marks: extra LEDs on each side: **1**<br>Colour: `#3c3c50`, `#9696be` |
| 2 | **Dot**<br><em>hours</em> | LEDs on each side: **3**<br>Colour: `#ff5000`<br>Entity: `sensor.the_circle_clock_hour_angle` from **0** to **360** |
| 3 | **Dot**<br><em>minutes</em> | LEDs on each side: **1**<br>Colour: `#ffffff`<br>Entity: `sensor.the_circle_clock_min_angle` from **0** to **360** |
| 4 | **When**<br><em>alarm: shows 3 layers for 30 seconds</em> | Next layers controlled: **3**<br>Condition: **On**<br>Seconds: **30**<br>Entity: `binary_sensor.intrusion` |
| 5 | **Arc** | Start°: **0**<br>End°: **180**<br>Colour: `#ff0000` |
| 6 | **Arc** | Start°: **180**<br>End°: **360**<br>Colour: `#0028ff` |
| 7 | **Rotate**<br><em>turns the two halves</em> | Angle°: **0**<br>Turns per minute: **30** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **When**<br><em>front door camera, 30 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **30**<br>Entity: `binary_sensor.front_door_person` |
| 2 | **Arc** | Start°: **315**<br>End°: **45**<br>Colour: `#ff0000` |
| 3 | **When**<br><em>driveway camera, 30 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **30**<br>Entity: `binary_sensor.driveway_person` |
| 4 | **Arc** | Start°: **45**<br>End°: **135**<br>Colour: `#ff0000` |
| 5 | **When**<br><em>garden camera, 30 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **30**<br>Entity: `binary_sensor.garden_person` |
| 6 | **Arc** | Start°: **135**<br>End°: **225**<br>Colour: `#ff0000` |
| 7 | **When**<br><em>garage camera, 30 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **30**<br>Entity: `binary_sensor.garage_person` |
| 8 | **Arc** | Start°: **225**<br>End°: **315**<br>Colour: `#ff0000` |
| 9 | **Wave**<br><em>blinks</em> | Mode: **Blink**<br>Cycles per minute: **60**<br>Lowest brightness: **0.2**<br>Highest brightness: **1** |

**Rules for the profile**

- Buzzer. Sound **Alarm**, entity `binary_sensor.intrusion`
- Activate profile. Starts when the sensor: **turns on**. Go back: **After a time**, seconds: **30**, entity: `binary_sensor.intrusion`

If another profile is shown, this one takes its place for the 30 seconds. Set the four arcs as your cameras are placed around the house. They show a person also when the alarm is off. The rings are a visual sign, not a security system.

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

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

### Air quality

![Air quality](images/profile-air.svg)

CO₂ from 400 to 2000 ppm on one ring, which breathes when it is time to open a window. Humidity as a pointer on the other, over a green comfort zone from 40 to 60 %.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>CO₂, ppm</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#00ff00`<br>Entity: `sensor.living_room_co2` from **400** to **2000**<br>Colour by value: `#00ff00` **800** `#ffff00` **1200** `#ff0000` |
| 2 | **When**<br><em>above 1200 ppm</em> | Next layers controlled: **1**<br>Condition: **Above**<br>Limit: **1200**<br>Seconds: **0**<br>Entity: `sensor.living_room_co2` |
| 3 | **Wave**<br><em>breathes</em> | Mode: **Breathe**<br>Cycles per minute: **20**<br>Lowest brightness: **0.25**<br>Highest brightness: **1** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Arc**<br><em>comfort zone, 40–60 %</em> | Start°: **144**<br>End°: **216**<br>Colour: `#004619` |
| 2 | **Dot**<br><em>humidity</em> | LEDs on each side: **3**<br>Colour: `#0096ff`<br>Entity: `sensor.living_room_humidity` from **0** to **100** |

### Oven and washing machine

![Oven and washing machine](images/profile-appliances.svg)

One ring for each appliance. When one finishes, its ring breathes in green for a minute; the oven also sounds.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>oven</em> | Start°: **0**<br>Fill: **Shaded**<br>Colour: `#ffc800`, `#ff1e00`<br>Entity: `sensor.oven_progress` from **0** to **100** |
| 2 | **When**<br><em>finished, 60 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **60**<br>Entity: `binary_sensor.oven_finished` |
| 3 | **Pulse** | Cycles per minute: **20**<br>Lowest brightness: **0.2**<br>Highest brightness: **1**<br>Colour: `#00ff00` |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Trail**<br><em>washing machine</em> | Start°: **0**<br>Fill: **One colour**<br>Colour: `#006eff`<br>Entity: `sensor.washing_machine_progress` from **0** to **100** |
| 2 | **When**<br><em>finished, 60 seconds</em> | Next layers controlled: **1**<br>Condition: **On**<br>Seconds: **60**<br>Entity: `binary_sensor.washing_machine_finished` |
| 3 | **Pulse** | Cycles per minute: **20**<br>Lowest brightness: **0.2**<br>Highest brightness: **1**<br>Colour: `#00ff00` |

**Rules for the profile**

- Buzzer. Sound **Success**, entity `binary_sensor.oven_finished`

### Doorbell

![Doorbell](images/profile-doorbell.svg)

When someone rings, two blue arcs turn and the buzzer sounds. After 30 seconds the previous profile comes back.

**Inner Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Arc**<br><em>one arc…</em> | Start°: **0**<br>End°: **60**<br>Colour: `#0078ff` |
| 2 | **Repeat**<br><em>…and its copy opposite</em> | Copies: **2**<br>What to repeat: **The whole drawing, turned** |
| 3 | **Rotate**<br><em>turns both</em> | Angle°: **0**<br>Turns per minute: **20** |

**Outer Aura**

| Layer | Primitive | Settings |
|:-:|---|---|
| 1 | **Pulse** | Cycles per minute: **60**<br>Lowest brightness: **0.1**<br>Highest brightness: **1**<br>Colour: `#ffffff` |

**Rules for the profile**

- Buzzer. Sound **Chime**, entity `binary_sensor.doorbell_ringing`
- Activate profile. Starts when the sensor: **turns on**. Go back: **After a time**, seconds: **30**, entity: `binary_sensor.doorbell_ringing`

The rule needs a binary sensor. If your doorbell is an event entity, this one turns on for five seconds at every ring. The rings show the profile for 30 seconds in any case.

<details>
<summary>Helpers, sensors and automations for Home Assistant</summary>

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

### Show a profile only when it is needed

The rule [Activate profile](#activate-profile) does it without automations, as in the pasta timer, the cameras and the doorbell.

For a condition that is not a binary sensor, make a [template binary sensor](https://www.home-assistant.io/integrations/template/). This one is on in the evening:

```yaml
template:
  - binary_sensor:
      - name: Evening
        state: "{{ now().hour >= 20 }}"
```

## Development

The pictures are made with the drawing code of the card:

```bash
node tools/make-animations.mjs
node tools/make-screenshots.mjs   # needs Playwright
```

The examples are in `tools/profiles.json`. `tests/` checks that this code draws exactly what the component draws; see the header of `tests/compare.mjs`. The specification is in [docs/SPEC.md](docs/SPEC.md).

## License

MIT
