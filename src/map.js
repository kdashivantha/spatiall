import 'ol/ol.css';
import Feature from 'ol/Feature.js';
import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import Point from 'ol/geom/Point.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj.js';
import OSM from 'ol/source/OSM.js';
import VectorSource from 'ol/source/Vector.js';
import XYZ from 'ol/source/XYZ.js';
import { Circle, Fill, Stroke, Style } from 'ol/style.js';

const WGS84 = 'EPSG:4326';
const WEB_MERCATOR = 'EPSG:3857';
const RECORDINGS_MIN_ZOOM = 18;
const DEFAULT_VIEW = { lon: 5.21291, lat: 52.69821, z: 21 };

const dot = (color, radius, outline = '#fff') => new Style({
  image: new Circle({ radius, fill: new Fill({ color }), stroke: new Stroke({ color: outline, width: 1.5 }) }),
});

const osm = new TileLayer({ source: new OSM(), visible: false });
const aerial = new TileLayer({
  source: new XYZ({
    url: 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg',
    maxZoom: 21,
    attributions: 'Aerial photo: Beeldmateriaal.nl / PDOK (CC BY 4.0)',
  }),
});
const recordings = new VectorSource();
const recordingLayer = new VectorLayer({ source: recordings, style: dot('#1e88e5', 5) });
const clickedMarker = new Feature();
clickedMarker.setStyle(dot('#fdd835', 7, '#333'));
const cameraMarker = new Feature();
cameraMarker.setStyle(dot('#e53935', 5));

/** The view is kept in the URL (#lon=..&lat=..&z=..), so a location can be shared */
function viewFromUrl() {
  const params = new URLSearchParams(location.hash.slice(1));
  const read = (key) => {
    const value = Number.parseFloat(params.get(key));
    return Number.isFinite(value) ? value : DEFAULT_VIEW[key];
  };
  return { center: fromLonLat([read('lon'), read('lat')]), zoom: read('z') };
}

export const map = new OlMap({
  target: 'map',
  layers: [osm, aerial, recordingLayer, new VectorLayer({ source: new VectorSource({ features: [clickedMarker, cameraMarker] }) })],
  view: new View({ ...viewFromUrl(), maxZoom: 26 }),
});

map.on('moveend', () => {
  const [lon, lat] = toLonLat(map.getView().getCenter());
  history.replaceState(null, '', `#lon=${lon.toFixed(6)}&lat=${lat.toFixed(6)}&z=${map.getView().getZoom().toFixed(2)}`);
});
window.addEventListener('hashchange', () => {
  const { center, zoom } = viewFromUrl();
  map.getView().setCenter(center);
  map.getView().setZoom(zoom);
});

export function showAerial(visible) {
  aerial.setVisible(visible);
  osm.setVisible(!visible);
}

/** WGS84 extent of the map, or undefined when zoomed out too far to load recordings */
export function recordingsBbox() {
  if (map.getView().getZoom() < RECORDINGS_MIN_ZOOM) return undefined;
  return transformExtent(map.getView().calculateExtent(map.getSize()), WEB_MERCATOR, WGS84);
}

export function setRecordings(collection) {
  recordings.clear(true);
  if (!collection) return;
  const format = new GeoJSON();
  recordings.addFeatures(collection.features.map((recording) => {
    const feature = format.readFeature(recording, { dataProjection: WGS84, featureProjection: WEB_MERCATOR });
    // keep the coordinate exactly as the API returned it, for measuring
    feature.set('lonLat', recording.geometry.coordinates.slice(0, 2));
    return feature;
  }));
}

export const getRecordings = () => recordings.getFeatures();

const place = (marker, lonLat) => marker.setGeometry(lonLat && new Point(fromLonLat(lonLat)));
export const showClicked = (lonLat) => place(clickedMarker, lonLat);
export const showCamera = (lonLat) => place(cameraMarker, lonLat);

export function onRecordingClick(callback) {
  map.on('singleclick', ({ pixel }) => {
    const feature = map.forEachFeatureAtPixel(pixel, (f) => f, { layerFilter: (layer) => layer === recordingLayer, hitTolerance: 6 });
    if (feature) callback(feature);
  });
}
