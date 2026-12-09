# tex/

Textures for the Delft wind tunnel on the home page (tunnel.js).

- `floor-*`, `wall-*`, `paint-*`, `wood-c.webp`: baked by `tools/gentex.py` (512 px for phones and low-end GPUs, 1024 px otherwise). `-c` colour, `-n` normal, `-orm` occlusion/roughness/metalness.
- `hall-env.hdr`: Empty Warehouse 01 by Poly Haven (CC0), reduced to 256 x 128. Lights and reflections only; it is never shown as a background.
