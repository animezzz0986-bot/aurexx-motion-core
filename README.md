# AUREXX Motion Core

Small deterministic JavaScript building blocks for code-driven educational animations. This initial release extracts reusable, asset-free modules from a local AUREXX AI video-production workflow. It is not the full production engine or a video generator.

## Features

- Frame-indexed timelines, interpolation, easing and mechanical assembly strokes.
- Data-chart morphs and synchronized signal paths.
- Three.js geometry, procedural brushed textures, stage lighting and material presets.
- Optional budget-based lighting and art-directed caustics approximations.
- Word-timing utilities and synchronized visual tracks.

All geometry and examples in this candidate are procedural. No AUREXX presenter artwork, videos, reference recordings, audio libraries, commercial project files, account information or credentials are included.

## Requirements

Node.js 20 or later; Three.js 0.180.0 for the CPU test suite and 3D integrations. The example SVG uses a browser with ES modules. WebGL integrations need a compatible GPU/browser; GPU shader compilation and rendering performance are not guaranteed by CPU tests.

## Getting started

Clone the repository after publication, then from its root:

    npm install
    npm test

To view the included 2D signal-to-chart example (no Three.js required), run a local static server, for example with Python 3:

    python -m http.server 8000 --bind 127.0.0.1

Open http://127.0.0.1:8000/examples/signal.html. Stop the server with Ctrl+C.

### Frame-based timing example

    import { phase, assemblyStroke } from './scripts/timeline.mjs';
    const progress = phase(45, 0, 90);
    const stroke = assemblyStroke(60, {
      release: 0, open: 30, returnAt: 45, contact: 75, settle: 90
    });

### Three.js example

    import * as THREE from 'three';
    import { assembly } from './examples/assembly.mjs';
    const scene = new THREE.Scene();
    const seek = assembly(THREE, scene);
    seek(64); // deterministic frame position, independent of prior frames

Add your own renderer and camera to display the assembly. For material helpers, see scripts/visual-realism.mjs.

## Code layout

- scripts/timeline.mjs: frame clock, interpolation, movement phases.
- scripts/graphics.mjs: chart and geometric motion helpers.
- scripts/studio.mjs: Three.js rig, mesh geometry, lighting and signal helpers.
- scripts/visual-realism*.mjs: quality budgets, procedural textures, material and optional effect helpers.
- components/: word timing and synchronized track utilities.
- examples/: original procedural demonstration code.
- tests/: CPU assertions, including deterministic backwards seeking.

## Status and limitations

This is the first public release of an existing local toolkit, not a mature public project. No external users, adoption, benchmark speed or public maintenance history are claimed. The 30 FPS timing helpers describe an animation clock, not a guarantee of actual playback or rendering speed. The caustics and backscatter effects are artistic approximations, not physically accurate light simulation.

## License

MIT license for the original release code. Three.js remains a separate dependency under its own MIT license. No third-party code or licensed media are vendored.
