# Resident portal redesign: "Facade"

Decided with Roy on 28 November 2026 from three mocked directions (A Facade, B Cinema, C Garden).
He chose A, refined: professional, with the garden in it, and simple enough for any resident,
older ones included. Mock-ups: https://claude.ai/artifact/NXsGBsGwoKHJ6QFYdDjjrY (top row).

## Intent

The portal read as "dry": every page was a green banner over white cards of text. Owners are
about to be sent their sign-in details, so the first impression matters. The portal should feel
like *their* building: the limestone facade and its private garden, under the sky of the hour,
with their own home marked on it. And anyone must be able to use it without being shown how.

## Goals

- Every resident screen redesigned, sign-in included (16 screens), phone and desktop.
- The building is the picture: an elevation of blocks A, B and C drawn from the real unit list,
  the resident's home marked on it (gold frame by day, lit windows at dusk and night).
- The garden is part of it: olive trees, hedge and flowering shrubs in front, plants on balconies.
- The sky follows Beirut's clock: dawn, day, dusk, night.
- Simple for anyone: one main thing per screen, large text, every button has a word, big
  targets, plain words, no gesture needed to find anything.
- Real photographs stay where they inform (works before and after, the residence page).

## Non-goals

- The admin portal and the public website are not touched.
- No new features and no data changes: every page keeps what it does today.
- No new runtime dependencies.

## Anti-goals

- Cartoonish or playful (direction C was set aside for this).
- Decoration that hides information or needs explaining: a figure is always also written in words.
- Anything that only works at one screen size.

## Constraints

- Stack as is: React 19, React Router, TypeScript (erasable syntax only), plain CSS, Vite.
- Brand: deep green `#182920`, gold `#c9a769`, limestone paper; Archivo variable (width 62-125),
  display type at `font-stretch: 125%`.
- Old styles (`resident.css`, `resident-site.css`) stay loaded; the new layer `facade.css` loads
  after them and wins inside the shell. Pages are converted one at a time and must look right
  both before and after their own conversion.
- Nothing goes live without Roy's word: commits stay local until he says push.

## The design, in values

- **Sky** (top to bottom): day `#86b3d1 #b4d3e4 #ece6d2`; dusk `#131d38 #26335a #6a5a80 #c98e83
  #f0c79b`; night `#0e1630 #1a2547 #2c3760`; dawn `#5d7ea8 #c9a7a4 #f3d7b0`. Text on the sky is
  deep green by day and dawn, ivory `#fbf3e1` at dusk and night.
- **Facade**: limestone `#eadfc8` by day (`#cbbda4` in the dark), windows sky-glass `#7fa6bb` by
  day and `#2b3554` in the dark, lit window `#ffd98a` with a glow, balcony rail `#b9aa8e`.
  Blocks A and C have two stacks of two window columns, B one stack of two; eleven levels (0-10).
- **Garden**: hedge `#2f5f3d`, olive crowns `#4f7f58 #5f8f66 #6a9a70`, shrubs `#3f7a4e #4f8a57`,
  flowers `#d9685f`.
- **Sheet**: limestone `#f7f2e8`, top corners 28px; cards `#fffdf8`; ink `#1e2420`; quiet text
  `#4f5852` (never lighter on paper).
- **Main card**: deep green, ivory text, gold label `#e3c48a`, one gold button.
- **Rows** ("What would you like to do?"): 76px tall, icon in a 50px tinted circle (clay
  `#f6e6dc/#a04f2c`, green `#e1efe5/#2f6b4a`, sky `#e2ecf4/#3a6688`, gold `#f6ecd4/#7d5e22`),
  title 18px bold, one line under it at 15px, a chevron.
- **Type on a phone**: body 16px, never under 15px; row titles 18px; page title 26px; the main
  figure 44px.
- **Navigation**: phone has a bottom bar of four worded items (Home, Charges, Works, Menu) and a
  worded Back on every page but Home; desktop has one top bar (Home, Charges, Works, Our people,
  Documents, More). "Menu"/"More" is a page listing every section as rows, with Sign out.
- **Motion**: only the sign-in windows coming on one after another, and a slow breathing of the
  home's light. Nothing moves when the resident asks for reduced motion.

## Approaches considered

- **A Facade** (chosen): the building drawn, the home marked, sky by the hour. The only one that
  could not belong to another building.
- **B Cinema**: full-bleed photographs, dark. Handsome, but any luxury property site.
- **C Garden**: colour blocks and cut-paper shapes. Lively, but too playful for this building.

## Left to the builder

Exact spacing, the facade's detailing, and each inner page's arrangement, within the values above.
