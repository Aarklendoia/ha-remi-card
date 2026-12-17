# Remi Card

A Home Assistant card for UrbanHello's **Remi** sleep trainer: everything its phone app sets, from Home Assistant,
through the [UrbanHello Remi (unofficial)](https://github.com/timoa/ha-remi) integration.
This project is not affiliated with UrbanHello; the drawing is the card's own.

<p align="center">
  <img src="docs/remi-light.png" alt="Remi card, light theme, a blue Remi asleep" width="420">
  <img src="docs/remi-dark.png" alt="Remi card, dark theme, a yellow Remi" width="420">
  <img src="docs/remi-phone.png" alt="Remi card on a phone, a red Remi" width="220">
</p>

- **Its face now**, drawn on a night light in your Remi's colour (or your own picture), with the next change: "Next: Wake-up at 6:45". Five buttons change the face right away.
- **The week at a glance**: a row per night, noon to noon, coloured with the face the Remi shows at each hour: asleep, half awake, awake. Each programme is a dot; a hollow one is switched off. A line marks the time now.
- **The programmes**: each with its time, name, days and an on/off switch. Tap one to set its name, time, days, face and volume, or delete it; add new ones (a Wednesday nap…). The light level and length of a programme are shown, but only the Remi app can change them.
- **Public holidays**: a Remi only knows days of the week, so the card does the rest. Next to the days, each programme has a **Holiday** box, ticked by default on the programmes that run on Sundays: on a public holiday, the Remi plays the Holiday programmes and only those, so a bank holiday Monday is a Sunday unless you tick otherwise (a programme can even be for holidays only). The card keeps each programme's real week in an automation it writes; every night, and when Home Assistant starts, the automation asks a [Workday](https://www.home-assistant.io/integrations/workday/) sensor whether today is a holiday and gives each programme its days for the day. Without an answer from the sensor (missing, unavailable), the Remi keeps its usual week, and the card says so. Change programmes from the card: the automation sets them back to the card's week each night.
- **The settings you touch often**: night light and volume, and under "More settings" the noise alert, the music mode and the clock format. The room's temperature in the corner.

## Configuration

```yaml
type: custom:remi-card
device: Remi Bedroom   # optional: the Remi's device name or id, when there are several
name: Bedroom          # optional: the device's name otherwise
color: blue            # yellow, blue (default), grey or red: the drawing's colour
image: /local/ha-remi-card/remi.png   # optional: your own picture instead of the drawing
workday: binary_sensor.workday_sensor # optional: the Workday sensor for public holidays, when there are several
```

The card is available in English and French, and follows your Home Assistant language.

## Requirements

- the [**UrbanHello Remi (unofficial)**](https://github.com/timoa/ha-remi) integration: the card finds the Remi from its entities;
- optional, for public holidays: the [**Workday**](https://www.home-assistant.io/integrations/workday/) integration. Days you add to it (a bridge day…) count as holidays too.

## Installation

Add `https://github.com/Aarklendoia/ha-remi-card` as a custom repository (type *Dashboard*), install **Remi Card**, then reload the page.

## Development

```sh
npm ci
npm run typecheck && npm test && npm run build
```

`dev/remi.html` is a test bench that runs without Home Assistant (`python3 -m http.server`, then `/dev/remi.html`),
with a made-up Remi (`?dark`, `?lang=fr`, `?color=yellow`, `?image=<url>`). The screenshots above come from it.

This card started in [ha-roborock-card](https://github.com/Aarklendoia/ha-roborock-card), which held three cards; its history came along.
