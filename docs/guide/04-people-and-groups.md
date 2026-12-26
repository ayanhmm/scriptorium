# People, groups and what is shown

## 9. Characters, names and belongings

- **Characters…** lets you add a character, rename, change group, edit the role note, remove, and open **Names…** (below).
- **Belongings…** lets you add, rename, give a belonging a **group**, add a note, or remove belongings.
- **Rename quickly:** double-click a name in the Cast list (or select it and press **F2**), type, press Return. Renaming keeps all positions.
- **Main name and chart names:** the *main name* is what the Cast list shows and what the app uses everywhere. A **chart name** is a different name shown on the chart for a **stretch of chapters**: pick the *first* and *last* chapter (or "to the end of the story") and the name. For example "Prince Arjun" for chapters 1–10, then "Partha" for 11 onwards. Outside every stretch the main name is shown; if stretches overlap, the one that starts later wins. Set them in the **Aliases** column of a character's details panel (a table: name, first chapter, last chapter, with a **＋ Add an alias ▾** button under it that opens the form), or from **Names…** in the Characters… list. Belongings have the same **Aliases** column and their chart name changes the same way; a location's aliases are notes (its row keeps the main name). The chart writes each name on its own stretch of the line, and hovering still tells you who it is.
- **Cast starts folded**, as a narrow strip on the left with its name, and so does each of its groups, so the chart has the room. Click the strip (or Tab to it and press Return) to open it, and a group's heading to open the group; *Open all* and *Close all* open or fold every group. What you open stays open, after a reload too. Adding someone, moving them into a group, searching, or opening their details opens the group they are in. Formatting and Scene settings start folded the same way.
- **Rearrange the Cast list:** drag a name up or down to reorder; drag it onto another group's heading (or between its names) to **move it to that group**. Belongings work the same among belonging groups. A group of more than 10 shows 10 at a time with a thin scroll bar; dragging near its top or bottom edge scrolls it.
- Removing a chapter also removes the chart names set for it.

## 10. Groups, colours and icons

**Groups…** (Elements menu) is where groups live. Its three sections (character, belonging and location groups) are **dropdowns**: open the one you want. There are three kinds: **character groups**, **belonging groups** and **location groups**. For each group you can:
- choose its **icon** from a catalogue of 28 (circle, star, heart, moon, flame, sword, shield, crown, mountain, house, tree, book, eye, gem and more);
- choose its **colour**: one of the eight palette colours (they follow light and dark mode), neutral grey, or your own `#rrggbb` / the system colour picker;
- rename it, reorder it (▲ ▼), remove it, and add as many new groups as you like.

What groups do:
- **Characters** in a group get a **different shade of the group's colour** each, with the group's icon as their mark. Click the colour dot next to a name in the Cast list to give one character their own colour; *Use the group's shade* undoes it.
- **Mini icons:** every item of a group gets a small **dot** drawn *inside* the group's icon, and each member of a group gets its **own colour** for it (white, black, yellow, pink, cyan, green, orange, violet, red, blue, then round again), so people of the same group are easy to tell apart on the chart. All mini icons are circles (dot, small dot, large dot, ring, dot in a ring), plus *no mini icon* and *the first letter of the name*. **Click the icon beside a name in the Cast list** to choose another circle or a colour of your own (a swatch or any `#rrggbb`). *Automatic* goes back to the assigned one. Belongings have mini icons too. They are small: zoom the chart in (⌥+) to see them best; they are always clear in the Cast list and when a shared mark fans out.
- **Belongings** in a group take its colour and icon (they stay dashed lines). Belongings with no group are plain black and white with a diamond.
- **Locations** in a group show the group's icon and a colour stripe beside their name.
- A removed group's characters move to the first remaining character group; belongings and locations simply become ungrouped.
- Assign groups in the Characters…, Belongings… and Locations… lists, or by dragging in the Cast list.

Group names, icons and colours are saved in the story's file (`user-data/<story>/data.json`).

## 11. Shown, blacked out, hidden

The box beside each name in the Cast list shows what you actually **see** on the chart. Click it to change that:

1. **Shown** (✓): drawn in colour.
2. **Blacked out** (filled dark box; also reachable when someone was only added next to a filter or a hidden group: the box then goes not shown → shown → blacked out → hidden → not shown): still drawn, but in black (grey in dark mode), so you can keep someone on the chart without them standing out.
3. **Hidden** (empty box): not drawn at all.
4. **Not shown because of something else** (a dashed **＋** box): someone isn't drawn because a **filter** you switched on doesn't include them, their **group** is switched off, or the **chapter focus** (section 12) is on. The box follows those switches the moment you press them. Click the dashed box to **add just this person to the view**; click again to take them out (section 12, *Filters*). With chapter focus on it only explains why (turn the focus off to show them).

**Keyboard shortcuts.** Click a character's line (or their name in the Cast list) to select them, then:

- **⌥B** blacks them out, or brings their colour back.
- **⌥H** hides them, or shows them again (a blacked-out character comes back blacked out).

A small message at the bottom confirms what happened. A hidden character stays selected, so ⌥H brings them back.
Show/hide choices are remembered between sessions, separately for each story, but are not part of `data.json`.
