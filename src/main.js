import { SpatiallViewer } from 'spatiall-studio-sdk';
import { formatLonLat, formatShift, measure } from './geo.js';
import { getRecordings, map, onRecordingClick, recordingsBbox, setRecordings, showAerial, showCamera, showClicked } from './map.js';

const KEY_STORAGE = 'spatiall-api-key';
const RECORDINGS_LIMIT = 5000;

const $ = (id) => document.getElementById(id);
const setStatus = (text) => { $('status').textContent = text; };
const setResult = (text) => { $('result').textContent = text; };
const log = (text) => $('log').prepend(`${new Date().toISOString().slice(11, 23)}  ${text}\n`);

let viewer;
let year;
/** The opened recording: { id, lonLat, hasCamera } */
let clicked;
let recordingsRequest;
let hookedEngine;

$('version').textContent = `spatiall-studio-sdk ${__SDK_VERSION__}`;
$('apiKey').value = sessionStorage.getItem(KEY_STORAGE) ?? '';
$('aerial').addEventListener('change', ({ target }) => showAerial(target.checked));
$('bar').addEventListener('submit', (event) => {
  event.preventDefault();
  void start($('apiKey').value.trim());
});
map.on('moveend', () => void loadRecordings());
onRecordingClick((feature) => void openRecording(feature));

async function start(apiKey) {
  if (!apiKey) return;
  sessionStorage.setItem(KEY_STORAGE, apiKey);

  viewer?.destroy();
  year = undefined;
  clicked = undefined;
  hookedEngine = undefined;
  showClicked(undefined);
  showCamera(undefined);

  // No defaultCrs: the SDK default is WGS84, the same as the recordings, so this page converts nothing
  const current = new SpatiallViewer({ apiKey, targetElement: $('viewer') });
  viewer = current;
  current.on('NAVIGATION_CHANGED', onNavigationChanged);
  current.on('YEAR_CHANGED', (payload) => {
    log(`YEAR_CHANGED ${payload.year}`);
    year = payload.year ?? undefined;
    void loadRecordings();
  });

  setStatus('Starting viewer…');
  try {
    await current.initialize();
  } catch (error) {
    if (viewer !== current) return;
    setStatus(`Viewer failed to start: ${error.message}`);
    log(`initialize failed: ${error.message}`);
    return;
  }
  if (viewer === current) await loadRecordings();
}

async function loadRecordings() {
  recordingsRequest?.abort();
  if (!viewer) return;

  const bbox = recordingsBbox();
  if (!bbox) {
    setRecordings(undefined);
    setStatus('Zoom in to load recording points.');
    return;
  }

  const request = new AbortController();
  recordingsRequest = request;
  try {
    const collection = await viewer.fetchPhotoLocations({ bbox, year, limit: RECORDINGS_LIMIT, signal: request.signal });
    if (request.signal.aborted) return;
    setRecordings(collection);
    setStatus(`${collection.features.length} recording points${year ? ` (${year})` : ''}. Click one to open it.`);
  } catch (error) {
    if (request.signal.aborted) return;
    setStatus('Loading recording points failed. Check the API key.');
    log(`fetchPhotoLocations failed: ${error.message}`);
  }
}

async function openRecording(feature) {
  if (!viewer) return;
  const lonLat = feature.get('lonLat');
  clicked = { id: feature.get('id') ?? feature.getId(), lonLat, hasCamera: false };
  showClicked(lonLat);
  showCamera(undefined);
  setResult('Opening photo…');
  log(`click recording ${clicked.id}  ${formatLonLat(lonLat)}  year=${feature.get('year')} pan=${feature.get('pan')?.toFixed(1)}°`);
  try {
    await viewer.setFocusPosition(lonLat[0], lonLat[1], '4326', feature.get('year'));
  } catch (error) {
    setResult('Opening the photo failed.');
    log(`setFocusPosition failed: ${error.message}`);
  }
}

function onNavigationChanged({ x, y, crs }) {
  logNativePositions();
  const camera = [x, y];

  // After opening a photo the SDK also reports the requested position. That is not where the camera is.
  const isEcho = x === clicked?.lonLat[0] && y === clicked?.lonLat[1];
  if (isEcho && clicked.hasCamera) {
    log(`NAVIGATION_CHANGED crs=${crs}  ${formatLonLat(camera)}  (repeats the requested position, ignored)`);
    return;
  }
  if (clicked && !isEcho) clicked.hasCamera = true;

  // Nearest instead of clicked, so it stays right when moving to another photo inside the viewer
  const nearest = getRecordings()
    .map((feature) => ({ id: feature.get('id') ?? feature.getId(), ...measure(feature.get('lonLat'), camera) }))
    .sort((a, b) => a.distance - b.distance)[0];

  showCamera(camera);
  setResult(nearest ? `Camera is ${formatShift(nearest)} from the nearest recording` : 'No recording points loaded here.');
  log(`NAVIGATION_CHANGED crs=${crs}  ${formatLonLat(camera)}${nearest ? `  nearest recording ${nearest.id}: ${formatShift(nearest)}` : ''}`);
}

/**
 * Also log the position as the underlying viewer engine reports it, before the SDK handles it.
 * Uses SDK internals, which only exist once the first photo is open, so it is skipped when they change.
 */
function logNativePositions() {
  const engine = viewer?.engine?.viewer;
  if (!engine?.onViewVectorChanged?.add || engine === hookedEngine) return;
  hookedEngine = engine;
  engine.onViewVectorChanged.add((vector) => {
    const point = vector.points.toArray()[0];
    if (point) log(`engine position crs=${point.crs}  ${formatLonLat([point.x, point.y])}  z=${point.z}`);
  });
}
