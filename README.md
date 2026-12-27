# WHARP Dashboard Cards

A WHARP remote on a Home Assistant dashboard, built from segments. Put the segments next to each other, one above the other or side by side, and they join into one remote.

![A vertical remote](images/dashboard-remote-vertical.png)

![A horizontal remote](images/dashboard-remote-horizontal.png)

This page describes version 0.1.1 of the cards.

These cards are part of [WHARP](https://github.com/MrEcosse/WHARP), the Wireless Home Assistant Remote Project, and need its Router and Send Key blueprints.

Use it to [set up and test WHARP](https://github.com/MrEcosse/WHARP/blob/main/docs/installation.md) before you buy a physical remote, to demonstrate it, or as a second remote on a phone or tablet.

```
Dashboard card  ->  WHARP - Send Key  ->  Router  ->  Device Mapper  ->  device
```

Keys take the same path as a real remote from the Router onwards, so a key that works here works from the remote too. The receiver, its dongle and the remote's own key names are the parts this cannot test.

---

## The segments

| Card | What it has | Normal size |
|---|---|---|
| `custom:wharp-head-card` | Power, the running activity, and a light that blinks when a key is sent | 6 x 1 |
| `custom:wharp-dpad-card` | Arrows round OK, with four corner keys | 6 x 4 |
| `custom:wharp-transport-card` | Playback keys | 6 x 2 |
| `custom:wharp-volume-card` | Volume, mute and channel, or just one of them | 6 x 3 |
| `custom:wharp-numpad-card` | 0 to 9 and two extra keys | 6 x 4 |
| `custom:wharp-keys-card` | Any other WHARP keys; the four colours to start with | 6 x 1 |
| `custom:wharp-activity-card` | The Activity Selector's options as keys, with the running one lit | 6 x 2 |

Sizes are columns x rows in a sections view, where a section is 12 columns wide. Every segment rearranges its keys to suit the size you give it. Change a size on the card's **Layout** tab.

**Give Activities enough room.** With up to four or five activities, half width is fine. With more, use the full 12 columns and allow about one row for every three activities. Names shrink to fit their keys, so a segment that is too small has small text. A new Activities card starts at 12 x 3 when the selector has more than six options.

---

## Set it up

1. **Send Key and Router.** Import (or re-import) the [Send Key](https://github.com/MrEcosse/WHARP/blob/main/docs/software-remote.md) and [Router](https://github.com/MrEcosse/WHARP/blob/main/docs/av-remote-router.md) blueprints. The cards need the builds of 2026-12-24 or later: earlier ones ignored the `0` key from software and would not save a Router without a remote. Create the room's Send Key script and give the Router the same **Software remote name**. Leave the Router's **Remote** empty if you have none yet.
2. **Install the cards.** You need Home Assistant 2026.11 or later for the Marketplace, and a GitHub connection in it.

   [![Open this repository in your Home Assistant.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MrEcosse&repository=WHARP-Dashboard-Cards&category=plugin)

   Or go to **Settings > Marketplace**, select **Add from link**, enter `MrEcosse/WHARP-Dashboard-Cards` and choose **Dashboard** if you are asked for a type. Then install it. The Marketplace adds the dashboard resource for you.
3. **Reload** the browser page, then edit a dashboard, choose **Add card** and search for `WHARP`. If Home Assistant asks for a restart first, restart it.

If you copied the file by hand before, delete the old `/local/wharp-remote-cards.js` resource and the file, so the cards do not load twice. Your cards and their settings stay as they are.

A new card picks your Send Key script by itself when there is only one, or copies the one used by the segments already on the page.

### Updates

New versions appear under **Settings > Updates**. Reload the page after updating; on a phone, close the app and open it again.

### Without the Marketplace

Copy `dist/wharp-remote-cards.js` into `config/www`, then add `/local/wharp-remote-cards.js` as a **JavaScript module** under **Settings > Dashboards > three-dot menu > Resources**. For each update, replace the file and add `?v=2` (then 3, and so on) to the resource address.

---

## How segments join

Segments join when their edges face each other across the normal gap between cards and they have the same **Finish**. It works in a sections view and in horizontal and vertical stacks. Segments in different sections stay apart, because the gap there is wider.

- **Vertical:** place segments one under another. Two half-width segments side by side make up one full width.
- **Horizontal:** place segments of the same height side by side. For a remote wider than one section, make the section span two columns.
- **Both:** any mix works, such as a wide head above a D-pad and a number pad.

To keep a segment separate, turn off **Join the segments next to it**.

---

## Finishes

![Graphite, silver and WHARP orange](images/dashboard-remote-finishes.png)

The fourth finish, `theme`, takes its colours from your dashboard theme. Use the same finish on every segment of a remote, or they will not join.

---

## Settings

Every card can be set up in the visual editor.

| Setting | Cards | What it does |
|---|---|---|
| `script` | All but activities | The room's Send Key script. |
| `remote` | All but activities | Only for a Send Key script with no **Default remote name**. |
| `activity_entity` | Head, activities | The Activity Selector. |
| `finish` | All | `graphite` (default), `silver`, `carrot` (WHARP orange) or `theme` (your dashboard's colours). |
| `join` | All | `false` keeps the segment separate. |
| `demo` | All | `true` lights the keys but sends nothing. Good for a demonstration with no equipment. |
| `name` | Head | The room name. |
| `off_state` | Head | The selector's Off option, if it is not `Off`. |
| `top_left` `top_right` `bottom_left` `bottom_right` | D-pad | The corner keys: `back`, `home`, `menu` and `guide` unless changed. `none` leaves one out. |
| `left_key` `right_key` | Number pad | The keys beside 0: `captions` and `enter` unless changed. `none` leaves one out. |
| `keys` | Transport, keys | The [WHARP key names](https://github.com/MrEcosse/WHARP/blob/main/docs/key-names.md) to show, in order. |
| `style` | Volume | `both` (default), `volume` or `channel`. |
| `media_player` | Transport, volume | Lights play, pause or mute to match this player. |
| `hide` | Activities | Options to leave out, for example `Off`. |

In YAML, a key can also have its own label, icon or colour:

```yaml
type: custom:wharp-keys-card
script: script.wharp_cinema
keys:
  - guide
  - key: browser
    label: Radio
  - key: activity_1
    icon: mdi:television
    color: "#3b82f6"
```

---

## Example: a vertical remote

Paste into a section using **Edit section > Edit in YAML**.

```yaml
type: grid
cards:
  - type: custom:wharp-head-card
    script: script.wharp_cinema
    activity_entity: input_select.wharp_activity_selector
    name: Cinema
    grid_options: {columns: 12, rows: 1}
  - type: custom:wharp-dpad-card
    script: script.wharp_cinema
  - type: custom:wharp-numpad-card
    script: script.wharp_cinema
  - type: custom:wharp-volume-card
    script: script.wharp_cinema
  - type: custom:wharp-transport-card
    script: script.wharp_cinema
  - type: custom:wharp-keys-card
    script: script.wharp_cinema
  - type: custom:wharp-activity-card
    activity_entity: input_select.wharp_activity_selector
    grid_options: {columns: 12, rows: 3}
```

The volume segment is three rows tall, so transport (two rows) and the colour keys (one row) stack beside it. Activities take the full width at the bottom.

## Example: a horizontal remote

This section spans two columns, so it is 24 columns wide. The view needs **Max number of sections wide** set to 2 or more.

```yaml
type: grid
column_span: 2
cards:
  - type: custom:wharp-head-card
    script: script.wharp_cinema
    activity_entity: input_select.wharp_activity_selector
    name: Cinema
    grid_options: {columns: 24, rows: 1}
  - type: custom:wharp-numpad-card
    script: script.wharp_cinema
  - type: custom:wharp-dpad-card
    script: script.wharp_cinema
  - type: custom:wharp-volume-card
    script: script.wharp_cinema
    grid_options: {columns: 6, rows: 4}
  - type: custom:wharp-activity-card
    activity_entity: input_select.wharp_activity_selector
    grid_options: {columns: 6, rows: 4}
  - type: custom:wharp-transport-card
    script: script.wharp_cinema
    grid_options: {columns: 15, rows: 1}
  - type: custom:wharp-keys-card
    script: script.wharp_cinema
    grid_options: {columns: 9, rows: 1}
```

---

## Good to know

- **A lit key means sent, not done.** A key lights when it goes to the Send Key script and turns red if that fails. What happens next is in the Router's trace.
- **Holding volume repeats**, with the same timing as the WHARP receiver. No other key repeats, as on the remote.
- **Keys still follow the Router's rules.** While the system is off, most keys do nothing unless you have changed *Ignore keys while off*. Press Power or choose an activity first.
- **The activity keys set the Activity Selector directly**, and the Start and Off Activity automations do the rest.

## Other WHARP remotes

The same Send Key script and Activity Selector also work with [Tessera wall panels](https://github.com/MrEcosse/WHARP/blob/main/docs/software-remote.md#tessera-wall-panels), using the [AV wall panel controls](https://github.com/MrEcosse/Tessera-Plugin-AV-Wall-Panel-Controls) plugin, and with the [Sources page](https://github.com/MrEcosse/MASS/blob/dev/docs/guide/sources.md) on a [MASS display](https://github.com/MrEcosse/WHARP/blob/main/docs/software-remote.md#mass-displays). Use any mix of them in a room.

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| "Custom element doesn't exist" | The resource is missing or not a JavaScript module, or the page needs reloading. |
| "Configuration error" on a phone, but fine on a PC | The app still has the old page. Force-stop it and open it again. If that is not enough, clear the app's **cache** (not its data) in the phone's settings. |
| Activity names are small | The Activities segment is too small for the number of activities. Give it more columns or rows. |
| Keys light but nothing happens | **Demo** is on, the system is off, or the Router's **Software remote name** differs from the script's **Default remote name**. Check the Router's trace. |
| Keys turn red | The script is missing or unavailable. The head segment shows the reason. |
| Everything works except `0` | Re-import both the Send Key and Router blueprints. |
| Two segments do not join | They have different finishes, are in different sections, or **Join** is off on one of them. |
