Evolving Creatures - Free trial: 5 creatures, 15 characters
by MEKAI GAMES - https://mekai-games.itch.io

5 creatures x 3 evolution stages = 15 characters, grouped by type:
  Fire (1): Ember Puff
  Water (1): Gel Slime
  Grass (1): Leaf Kid
  Shadow (1): Gloom Bun
  Frost (1): Snow Puff

Every evolution has 7 animations: idle, move (walk / hop / fly / swim / crawl), attack,
special (charge + type-coloured sparks), hurt, faint and victory.
idle, move and victory loop; attack, special, hurt and faint play once (faint ends on a held pose).

Sprites: 48x48 px canvas, feet on row 45, pivot (24,46).
Animation frames: 52x60 px canvas, pivot (26,58). Sheets are one row, left to right.
Frame durations in <creature>.json (durations_ms, one value per frame).
48-colour palette in palette/ (GPL for Aseprite/GIMP, HEX, PNG).
Godot 4: copy the creature folder into res://evolving_creatures/ and use godot/*.tres
(AnimatedSprite2D > Sprite Frames > Load). Use nearest filtering for crisp pixels.
no_outline/ has the same sprites without the 1 px outline.

Works with Godot, Unity, GameMaker, Defold, Construct, Phaser and any engine that reads PNG sheets.
