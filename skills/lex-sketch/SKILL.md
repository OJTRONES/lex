---
name: lex-sketch
description: Draw a freehand picture on the whiteboard (heart, plant cell, animal cell, water drop, tree, or any custom shape) with one fast command, whenever a picture would explain something better than words
---
Run exactly one terminal command, immediately, as your first action. Do not plan it and do not draft your speech first. Then speak while it draws.

Ready-made pictures: heart, plant cell, animal cell, water drop, tree.
Command: lexsketch "heart" --label "aorta" --label "left ventricle"
Label names you can use: heart (aorta, pulmonary artery, right atrium, left atrium, right ventricle, left ventricle), plant cell (cell wall, cell membrane, nucleus, vacuole, chloroplast), animal cell (nucleus, mitochondria, cell membrane), tree (leaves, trunk). Only add labels for the parts you will explain.

For anything else, use custom mode with one square box from 0 to 100 on both axes, y going down:
lexsketch --json '{"paths":[{"points":[[x,y],...],"closed":true,"color":"#5fd0ff"}],"labels":[{"t":"text","x":10,"y":20}]}'
Use 8 to 12 points per path, symmetric and smooth, at most 4 paths, closed true for outlines. Keep labels short and inside the box. If it prints "unknown sketch", use custom mode. If it prints DRAWN, you are done. Never use curl for freehand drawing.
