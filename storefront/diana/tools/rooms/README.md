# Room stills

The product view shows a work in four rooms, by day and by night. Those are stills rendered offline with
Blender's Cycles; the browser never renders 3D. The wall is left empty and the page hangs the painting on it.

```sh
python3 -m venv venv && ./venv/bin/pip install bpy pillow
python3 fetch.py                                   # CC0 models and textures from Poly Haven, about 300 MB, into assets/
./venv/bin/python build.py living day preview      # quick look, about 20 s
./venv/bin/python build.py living day final        # the still, several minutes on four cores
./venv/bin/python build.py living day final card   # the light pass: a white card where the canvas goes
./venv/bin/python pack.py                          # writes the WebP files into src/rooms/
```

Scenes are `living`, `hall`, `kitchen`, `bedroom`; times are `day` and `night`. The camera is square-on to
the back wall, so a centimetre on that wall is the same number of pixels everywhere. `build.py` prints the
canvas centre and that scale; they are mirrored in `src/rooms.js`. Change a room there and here together.

`assets/`, `out/` and `venv/` are working folders and are not committed.
