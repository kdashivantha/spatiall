# Spatiall Studio SDK – position check

A small test page for [`spatiall-studio-sdk`](https://www.npmjs.com/package/spatiall-studio-sdk). It compares the position of a recording point (`fetchPhotoLocations`) with the camera position the viewer reports for the same photo (`NAVIGATION_CHANGED`).

Built with Vite and OpenLayers. Both positions are used in WGS84 (EPSG:4326), exactly as the SDK returns them.

## Use

1. Enter a Spatiall organization API key and start the viewer.
2. Click a blue recording point.
3. The yellow dot is the clicked recording, the red dot is the reported camera position. The distance and bearing between the camera and the nearest recording are shown on the map and in the log.

The map location is kept in the URL, so you can share a link to a specific place.

The API key is not part of this repository or the build. It is kept in the session storage of the browser tab and passed to the SDK.

## Develop

```sh
npm install
npm run dev
```

## Deploy

```sh
npm run deploy
```

This builds the site and pushes `dist` to the `gh-pages` branch. The first time, set **Settings → Pages → Deploy from a branch → `gh-pages` / root**.
