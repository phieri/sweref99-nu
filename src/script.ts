// ============================================================================
// TYPE DEFINITIONS AND INTERFACES
// ============================================================================

declare const proj4: typeof import('proj4');

/**
 * Represents coordinates in the SWEREF 99 TM coordinate system
 */
interface SwerefCoordinates {
	northing: number;
	easting: number;
}

interface PositionSnapshot {
	sweref: SwerefCoordinates;
	lat: number;
	lon: number;
	timestamp: number;
}

interface AveragingMetadata {
	sampleCount: number;
	durationMs: number;
}

interface WakeLockSentinelLike extends EventTarget {
	released?: boolean;
	release(): Promise<void>;
}

interface WakeLockLike {
	request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * Represents the correction needed for ITRF to ETRS89 continental drift
 */
interface Itrf2Etrs89Correction {
	dn: number; // North correction in meters
	de: number; // East correction in meters
}

/**
 * Speed unit types for display
 */
type SpeedUnit = 'm/s' | 'km/h' | 'mph';

// ============================================================================
// CONFIGURATION CONSTANTS
// ============================================================================

/**
 * Geographic bounds for Sweden
 * Used to validate if coordinates are within Swedish territory
 */
const SWEDEN_BOUNDS = {
	MIN_LATITUDE: 55,
	MAX_LATITUDE: 69,
	MIN_LONGITUDE: 10,
	MAX_LONGITUDE: 24
} as const;

/**
 * Position accuracy threshold (meters)
 * Smartphone GNSS typically achieves 3-5m accuracy in optimal conditions and 10-20m in real-world
 * scenarios with signal obstructions. SWEREF 99 transformation accuracy is within 1m.
 * A 5m threshold represents typical optimal smartphone GNSS accuracy and is appropriate for
 * general navigation and coordinate display purposes.
 * Sources: Smartphone GNSS research (Link et al., 2025; DXOMark GNSS testing)
 */
const ACCURACY_THRESHOLD_METERS: number = 5;

/**
 * Speed threshold (m/s) for distinguishing stationary/walking from faster movement
 * Typical pedestrian walking speed ranges from 1.1-1.4 m/s (4-5 km/h). GNSS positioning
 * when stationary can show spurious movement due to signal noise. A threshold of 1.4 m/s
 * corresponds to the upper end of normal walking speed and effectively distinguishes
 * between pedestrian movement and faster travel (cycling, driving, etc.).
 * Sources: Pedestrian speed analysis (MDPI Sustainability, 2024); GNSS accuracy studies
 */
const SPEED_THRESHOLD_MS: number = 1.4;

/**
 * Delay before showing loading spinner (milliseconds)
 * Prevents UI flicker for fast position updates
 */
const SPINNER_DELAY_MS: number = 5000;

/**
 * ETRS89 and SWEREF 99 epoch constants
 * Used for calculating continental drift correction
 */
const ETRS89_EPOCH: number = 1989.0;
const SWEREF99_EPOCH: number = 1999.5;

/**
 * European plate velocity parameters
 * 
 * The European tectonic plate moves approximately 2.5 cm/year relative to ITRF
 * in a northeast direction (approximately 25° from north). This causes a 
 * time-dependent difference between WGS84 (realized via ITRF) and SWEREF 99
 * (ETRS89 fixed at epoch 1999.5).
 * 
 * These values are used to calculate drift correction between the moving ITRF
 * frame (used by GNSS/WGS84) and the fixed ETRS89 frame (used by SWEREF 99).
 * 
 * Values verified against:
 * - EUREF Technical Notes on European plate motion
 * - Lantmäteriet technical documentation on SWEREF 99
 * 
 * @see SWEREF99-DEFINITION.md - Section "Continental Drift Correction"
 * @see http://www.euref.eu/ - European Reference Frame
 */
const PLATE_VELOCITY = {
	METERS_PER_YEAR: 0.025, // 2.5 cm/år
	AZIMUTH_DEGREES: 25 // grader från norr, öster är positiv
} as const;

/**
 * Geolocation API options
 */
const GEOLOCATION_OPTIONS = {
	enableHighAccuracy: true,
	maximumAge: 20000,
	timeout: 28000,
} as const;

/**
 * Geolocation test options for restore operations
 */
const GEOLOCATION_TEST_OPTIONS = {
	timeout: 5000,
	maximumAge: 60000
} as const;

/**
 * UI text constants (Swedish)
 */
const UI_TEXT = {
	ERROR_NO_POSITION: "Fel: Ingen position tillgänglig. Kontrollera inställningarna för platstjänster i operativsystem och webbläsare!",
	ERROR_NO_POSITION_TITLE: "Positioneringsfel",
	NOT_AVAILABLE: 'Ej\u00A0tillgängligt',
	WARNING_NOT_IN_SWEDEN: "Varning: SWEREF 99 är bara användbart i Sverige.",
	WARNING_NOT_IN_SWEDEN_TITLE: "Position utanför Sverige",
	AVERAGING_BUTTON_START: 'Starta medelvärde',
	AVERAGING_BUTTON_STOP: 'Stoppa medelvärde',
	AVERAGING_SESSION_UNAVAILABLE: 'Starta positioneringen och invänta en giltig SWEREF 99-position innan du startar medelvärdet.',
	AVERAGING_SESSION_UNAVAILABLE_TITLE: 'Medelvärde ej tillgängligt',
	AVERAGING_SESSION_STARTED: 'Medelvärdet har startat. Låt enheten ligga stilla så länge du vill samla fler mätpunkter.',
	AVERAGING_SESSION_STARTED_TITLE: 'Medelvärde aktivt',
	ERROR_TRANSFORMATION: 'SWEREF 99-koordinater kunde inte beräknas. Kontrollera att appens resurser har lästs in och försök igen.',
	ERROR_TRANSFORMATION_TITLE: 'Transformationsfel',
	OFFLINE_STATUS: 'Appen är offline.',
	ONLINE_STATUS: 'Appen är online igen.',
	PWA_READY: 'Appen är redo för offline användning.',
	PWA_UPDATE: 'Ny version av appen är tillgänglig.',
	HELP_URL: "https://sweref99.nu/om.html"
} as const;

/**
 * Notification duration (milliseconds)
 */
const NOTIFICATION_DURATION = {
	DEFAULT: 5000,
	ERROR: 7000
} as const;

/**
 * Speed unit conversion factors (from m/s)
 */
const SPEED_CONVERSION = {
	'm/s': 1,
	'km/h': 3.6,
	'mph': 2.23694
} as const;

/**
 * Speed unit order for cycling through units
 */
const SPEED_UNIT_ORDER: SpeedUnit[] = ['m/s', 'km/h', 'mph'];

/**
 * LocalStorage key for speed unit preference
 */
const SPEED_UNIT_STORAGE_KEY = 'sweref99-speed-unit';
const AVERAGING_FRACTION_DIGITS = 2;
const NON_BREAKING_SPACE = '\u00A0';
const DECIMAL_SEPARATOR_PATTERN = /\./g;
const SPEED_UNIT_PATTERN = /(m\/s|km\/h|mph)$/u;
const WGS84_PROJECTION = 'EPSG:4326';
const SWEREF99_PROJECTION = 'EPSG:3006';
const SWEREF99_TM_PROJ_DEFINITION = '+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs +type=crs';

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function isValidLatitude(latitude: number): boolean {
	return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90;
}

function isValidLongitude(longitude: number): boolean {
	return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

function formatCoordinateValue(value: number): number | string {
	return Number.isFinite(value) ? value : 'ogiltigt';
}

/**
 * Checks if a position is within Swedish territory
 * @param pos - GeolocationPosition to check
 * @returns true if position is within Sweden's approximate bounds
 */
function isInSweden(pos: GeolocationPosition): boolean {
	const { latitude, longitude } = pos.coords;
	if (!isValidLatitude(latitude) || !isValidLongitude(longitude)) {
		return false;
	}

	return (
		latitude >= SWEDEN_BOUNDS.MIN_LATITUDE &&
		latitude <= SWEDEN_BOUNDS.MAX_LATITUDE &&
		longitude >= SWEDEN_BOUNDS.MIN_LONGITUDE &&
		longitude <= SWEDEN_BOUNDS.MAX_LONGITUDE
	);
}

/**
 * Convert speed from m/s to the specified unit
 * @param speedMs - Speed in meters per second
 * @param unit - Target unit for conversion
 * @returns Converted speed value
 */
function convertSpeed(speedMs: number, unit: SpeedUnit): number {
	return speedMs * SPEED_CONVERSION[unit];
}

function setElementText(element: HTMLElement | null, text: string): void {
	if (element) {
		element.textContent = text;
	}
}

function setAveragingButtonIcon(button: HTMLElement | null, isActive: boolean): void {
	if (!button) {
		return;
	}

	const playIcon = button.querySelector<SVGElement>('.avg-play-icon');
	const pauseIcon = button.querySelector<SVGElement>('.avg-pause-icon');
	const label = isActive ? UI_TEXT.AVERAGING_BUTTON_STOP : UI_TEXT.AVERAGING_BUTTON_START;

	playIcon?.toggleAttribute('hidden', isActive);
	pauseIcon?.toggleAttribute('hidden', !isActive);
	setElementText(button.querySelector<HTMLElement>('.avg-label'), label);
	button.setAttribute('aria-label', label);
	button.setAttribute('title', label);
}

function updateProjectedCoordinate(element: HTMLElement | null, text: string, previous: number | null, value: number): void {
	if (!element) return;

	const oldText = element.textContent ?? '';
	if (oldText === text) return;

	const oldNumber = oldText.match(/-?\d+(?:,\d+)?/u)?.[0];
	const newMatch = text.match(/-?\d+(?:,\d+)?/u);
	if (previous === null || previous === value || !oldNumber || !newMatch || newMatch.index === undefined) {
		element.textContent = text;
		return;
	}

	const [oldInteger, oldFraction = ''] = oldNumber.replace('-', '').split(',');
	const [newInteger, newFraction = ''] = newMatch[0].replace('-', '').split(',');
	const numberStart = newMatch.index;
	const integerStart = numberStart + (newMatch[0].startsWith('-') ? 1 : 0);
	const fractionStart = integerStart + newInteger.length + 1;
	const changed = (index: number): boolean => {
		if (index >= integerStart && index < integerStart + newInteger.length) {
			const digitFromRight = integerStart + newInteger.length - index;
			return text[index] !== oldInteger[oldInteger.length - digitFromRight];
		}
		if (index >= fractionStart && index < fractionStart + newFraction.length) {
			return text[index] !== oldFraction[index - fractionStart];
		}
		return false;
	};

	let first = -1;
	let last = -1;
	for (let index = 0; index < text.length; index++) {
		if (!changed(index)) continue;
		if (first < 0) first = index;
		last = index;
	}
	if (first < 0) {
		element.textContent = text;
		return;
	}

	// Hela gruppen från första till sista ändrade siffran animeras åt samma håll
	const span = document.createElement('span');
	span.className = value > previous ? 'coordinate-up' : 'coordinate-down';
	span.textContent = text.slice(first, last + 1);
	const fragment = document.createDocumentFragment();
	fragment.append(text.slice(0, first), span, text.slice(last + 1));
	element.replaceChildren(fragment);
}

function formatValueWithUnit(value: number | string, unit: SpeedUnit): string {
	return `${value}${NON_BREAKING_SPACE}${unit}`;
}

function formatProjectedCoordinate(prefix: 'N' | 'E', value: number, spacing: 1 | 2, fractionDigits: number = 0): string {
	const formattedValue = (
		fractionDigits > 0
			? value.toFixed(fractionDigits)
			: Math.round(value).toString()
	).replace(DECIMAL_SEPARATOR_PATTERN, ",");
	return `${prefix}${NON_BREAKING_SPACE.repeat(spacing)}${formattedValue}`;
}

function formatWgs84Coordinate(prefix: 'N' | 'E', value: number): string {
	return `${prefix}${NON_BREAKING_SPACE}${value.toString().replace(DECIMAL_SEPARATOR_PATTERN, ",")}°`;
}

function parseStoredInteger(key: string, fallback: number = 0): number {
	const value = getStoredItem(key);
	if (value === null || value.trim() === '') {
		return fallback;
	}

	const parsed = Number(value);
	return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseStoredTimestamp(key: string): number {
	const value = parseStoredInteger(key);
	return value > 0 ? value : 0;
}

function formatDuration(durationMs: number): string {
	const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
	if (totalSeconds < 60) {
		return `${totalSeconds}${NON_BREAKING_SPACE}s`;
	}

	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	if (minutes < 60) {
		return `${minutes}${NON_BREAKING_SPACE}min ${seconds}${NON_BREAKING_SPACE}s`;
	}

	const hours = Math.floor(minutes / 60);
	const remainingMinutes = minutes % 60;
	return `${hours}${NON_BREAKING_SPACE}h ${remainingMinutes}${NON_BREAKING_SPACE}min`;
}

function formatAveragingMetadata(metadata: AveragingMetadata): string {
	return `Medel: ${metadata.sampleCount}${NON_BREAKING_SPACE}prov · ${formatDuration(metadata.durationMs)}`;
}

function isShareSupported(): boolean {
	return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/**
 * Get the next speed unit in the cycle
 * @param currentUnit - Current speed unit
 * @returns Next speed unit in the cycle
 */
function getNextSpeedUnit(currentUnit: SpeedUnit): SpeedUnit {
	const currentIndex = SPEED_UNIT_ORDER.indexOf(currentUnit);
	const nextIndex = (currentIndex + 1) % SPEED_UNIT_ORDER.length;
	return SPEED_UNIT_ORDER[nextIndex];
}

/**
 * Get the saved speed unit preference from localStorage
 * @returns Saved speed unit or default 'm/s'
 */
function getStoredItem(key: string): string | null {
	try {
		if (typeof localStorage === 'undefined') {
			return null;
		}
		return localStorage.getItem(key);
	} catch (error) {
		console.warn(`Failed to read storage item ${key}:`, error);
		return null;
	}
}

function setStoredItem(key: string, value: string): void {
	try {
		if (typeof localStorage === 'undefined') {
			return;
		}
		localStorage.setItem(key, value);
	} catch (error) {
		console.warn(`Failed to write storage item ${key}:`, error);
	}
}

const SOUND_ENABLED_KEY = 'sweref99-sound-enabled';
type SoundCue = 'ready' | 'good' | 'bad' | 'start' | 'stop' | 'error';
const SOUND_FREQUENCIES: Record<SoundCue, readonly number[]> = {
	ready: [660, 880],
	good: [880],
	bad: [440],
	start: [523, 659],
	stop: [659, 523],
	error: [440, 330]
};
let soundEnabled = false;
let soundContext: AudioContext | null = null;
let soundOutput: GainNode | null = null;
let soundGeneration = 0;

function unlockSound(): Promise<void> | null {
	if (!soundEnabled) {
		return null;
	}
	try {
		const AudioContextClass = window.AudioContext ||
			(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioContextClass) {
			announceStatus('Ljudsignaler stöds inte i denna webbläsare.');
			return null;
		}
		soundContext ??= new AudioContextClass();
		if (!soundOutput) {
			soundOutput = soundContext.createGain();
			soundOutput.connect(soundContext.destination);
		}
		soundOutput.gain.setValueAtTime(1, soundContext.currentTime);
		if (soundContext.state === 'suspended') {
			return soundContext.resume().catch((error: unknown) => {
				console.warn('Kunde inte aktivera ljudsignaler:', error);
				announceStatus('Ljudsignaler kunde inte aktiveras.');
			});
		}
	} catch (error) {
		console.warn('Kunde inte aktivera ljudsignaler:', error);
		announceStatus('Ljudsignaler kunde inte aktiveras.');
	}
	return null;
}

function playSound(cue: SoundCue): void {
	const context = soundContext;
	if (!soundEnabled || document.hidden || !context || !soundOutput || context.state !== 'running') {
		return;
	}
	try {
		for (const [index, frequency] of SOUND_FREQUENCIES[cue].entries()) {
			const start = context.currentTime + index * 0.12;
			const oscillator = context.createOscillator();
			const gain = context.createGain();
			oscillator.type = 'sine';
			oscillator.frequency.setValueAtTime(frequency, start);
			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.exponentialRampToValueAtTime(0.08, start + 0.01);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
			oscillator.connect(gain);
			gain.connect(soundOutput);
			oscillator.start(start);
			oscillator.stop(start + 0.1);
		}
	} catch (error) {
		console.warn('Kunde inte spela ljudsignal:', error);
	}
}

function initializeSoundSetting(): void {
	const checkbox = document.getElementById('sound-enabled');
	if (!(checkbox instanceof HTMLInputElement)) {
		return;
	}
	soundEnabled = getStoredItem(SOUND_ENABLED_KEY) === 'true';
	checkbox.checked = soundEnabled;
	if (!window.AudioContext && !(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) {
		soundEnabled = false;
		checkbox.checked = false;
		return;
	}
	const setting = checkbox.closest('label');
	if (setting) {
		setting.hidden = false;
	}
	checkbox.addEventListener('change', () => {
		soundEnabled = checkbox.checked;
		const generation = ++soundGeneration;
		setStoredItem(SOUND_ENABLED_KEY, String(soundEnabled));
		if (soundEnabled) {
			const resumed = unlockSound();
			if (resumed) {
				void resumed.then(() => {
					if (generation === soundGeneration) {
						playSound('ready');
					}
				});
			} else {
				playSound('ready');
			}
		} else if (soundContext && soundOutput) {
			soundOutput.gain.setValueAtTime(0, soundContext.currentTime);
		}
	});
}

const INSTALL_VISITS_KEY = 'sweref99-install-visits';
const INSTALL_DISMISSALS_KEY = 'sweref99-install-dismissals';
const INSTALL_LAST_DISMISSED_KEY = 'sweref99-install-last-dismissed';
const INSTALL_MIN_VISITS = 2;
const INSTALL_SHOW_DELAY_MS = 10000;
const INSTALL_MAX_DISMISSALS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
// Snooze grows with each dismissal: 14 days, then 60 days
const INSTALL_SNOOZE_DAYS = [14, 60];

interface BeforeInstallPromptEvent extends Event {
	prompt(): Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneDisplay(): boolean {
	if (typeof window === 'undefined') {
		return false;
	}
	const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
	return iosStandalone || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
}

function isIosSafari(): boolean {
	const ua = navigator.userAgent;
	const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
	return isIos && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

function initializeShareIcon(): void {
	const ua = navigator.userAgent;
	const platform = /Android/i.test(ua) ? 'default'
		: /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(ua) ? 'apple'
		: /Windows/i.test(ua) ? 'windows'
		: 'default';
	document.querySelectorAll('#share-btn [data-share-icon]').forEach((icon) => {
		icon.toggleAttribute('hidden', icon.getAttribute('data-share-icon') !== platform);
	});
}

/**
 * Show a non-modal, dismissible hint to install the app. It appears only for
 * returning users (not on the first visit), after a delay, never when already
 * installed, and is snoozed progressively after dismissals.
 */
function initializeInstallPrompt(): void {
	const banner = document.getElementById('install-banner');
	const message = document.getElementById('install-banner-message');
	const installBtn = document.getElementById('install-btn');
	const dismissBtn = document.getElementById('install-dismiss-btn');
	if (!banner || !message || !installBtn || !dismissBtn || isStandaloneDisplay()) {
		return;
	}

	const visits = parseStoredInteger(INSTALL_VISITS_KEY) + 1;
	setStoredItem(INSTALL_VISITS_KEY, String(visits));

	let deferredPrompt: BeforeInstallPromptEvent | null = null;
	let timerId: ReturnType<typeof setTimeout> | null = null;

	const isSnoozed = (): boolean => {
		const dismissals = parseStoredInteger(INSTALL_DISMISSALS_KEY);
		if (dismissals >= INSTALL_MAX_DISMISSALS) {
			return true;
		}
		const last = parseStoredTimestamp(INSTALL_LAST_DISMISSED_KEY);
		if (dismissals === 0 || last === 0) {
			return false;
		}
		const days = INSTALL_SNOOZE_DAYS[Math.min(dismissals, INSTALL_SNOOZE_DAYS.length) - 1];
		return Date.now() - last < days * DAY_MS;
	};

	const hide = (): void => {
		if (timerId !== null) {
			clearTimeout(timerId);
			timerId = null;
		}
		banner.hidden = true;
	};

	const canInstallHere = (): boolean => deferredPrompt !== null || isIosSafari();

	const scheduleShow = (): void => {
		if (timerId !== null || !banner.hidden || visits < INSTALL_MIN_VISITS || isSnoozed() || !canInstallHere()) {
			return;
		}
		timerId = setTimeout(() => {
			timerId = null;
			if (isSnoozed() || !canInstallHere() || isStandaloneDisplay()) {
				return;
			}
			if (deferredPrompt) {
				installBtn.hidden = false;
			} else {
				installBtn.hidden = true;
				message.textContent = 'Tryck på Dela-ikonen i Safari och välj Lägg till på hemskärmen.';
			}
			banner.hidden = false;
		}, INSTALL_SHOW_DELAY_MS);
	};

	dismissBtn.addEventListener('click', () => {
		const dismissals = parseStoredInteger(INSTALL_DISMISSALS_KEY) + 1;
		setStoredItem(INSTALL_DISMISSALS_KEY, String(dismissals));
		setStoredItem(INSTALL_LAST_DISMISSED_KEY, String(Date.now()));
		hide();
	});

	installBtn.addEventListener('click', async () => {
		const promptEvent = deferredPrompt;
		if (!promptEvent) {
			return;
		}
		deferredPrompt = null;
		hide();
		try {
			await promptEvent.prompt();
			const choice = await promptEvent.userChoice;
			if (choice.outcome === 'dismissed') {
				const dismissals = parseStoredInteger(INSTALL_DISMISSALS_KEY) + 1;
				setStoredItem(INSTALL_DISMISSALS_KEY, String(dismissals));
				setStoredItem(INSTALL_LAST_DISMISSED_KEY, String(Date.now()));
			}
		} catch (error) {
			console.warn('Installationsprompten misslyckades:', error);
		}
	});

	window.addEventListener('beforeinstallprompt', (event: Event) => {
		event.preventDefault();
		deferredPrompt = event as BeforeInstallPromptEvent;
		scheduleShow();
	});

	window.addEventListener('appinstalled', () => {
		deferredPrompt = null;
		setStoredItem(INSTALL_DISMISSALS_KEY, String(INSTALL_MAX_DISMISSALS));
		hide();
	});

	scheduleShow();
}

function getSavedSpeedUnit(): SpeedUnit {
	const saved = getStoredItem(SPEED_UNIT_STORAGE_KEY);
	if (saved && SPEED_UNIT_ORDER.includes(saved as SpeedUnit)) {
		return saved as SpeedUnit;
	}
	return 'm/s';
}

/**
 * Save the speed unit preference to localStorage
 * @param unit - Speed unit to save
 */
function saveSpeedUnit(unit: SpeedUnit): void {
	setStoredItem(SPEED_UNIT_STORAGE_KEY, unit);
}

/**
 * CoordinateAveragingSession accumulates SWEREF 99 samples and exposes a running average.
 * The session is intentionally resettable so the user can stop averaging and return to
 * live coordinates without restarting the app.
 */
export class CoordinateAveragingSession {
	private active = false;
	private sampleCount = 0;
	private northingSum = 0;
	private eastingSum = 0;
	private firstSampleTimestamp: number | null = null;
	private latestSampleTimestamp: number | null = null;

	isActive(): boolean {
		return this.active;
	}

	start(initialSample: SwerefCoordinates, initialTimestamp: number): SwerefCoordinates {
		this.sampleCount = 0;
		this.northingSum = 0;
		this.eastingSum = 0;
		this.firstSampleTimestamp = null;
		this.latestSampleTimestamp = null;
		this.active = true;

		if (
			!Number.isFinite(initialSample.northing) ||
			!Number.isFinite(initialSample.easting) ||
			!Number.isFinite(initialTimestamp)
		) {
			this.active = false;
			return { northing: Number.NaN, easting: Number.NaN };
		}

		return this.addSample(initialSample, initialTimestamp) ?? initialSample;
	}

	addSample(sample: SwerefCoordinates, timestamp: number): SwerefCoordinates | null {
		if (
			!this.active ||
			!Number.isFinite(sample.northing) ||
			!Number.isFinite(sample.easting) ||
			!Number.isFinite(timestamp)
		) {
			return null;
		}

		if (this.sampleCount === 0) {
			this.firstSampleTimestamp = timestamp;
		}

		this.sampleCount += 1;
		this.northingSum += sample.northing;
		this.eastingSum += sample.easting;
		this.latestSampleTimestamp = this.latestSampleTimestamp === null
			? timestamp
			: Math.max(this.latestSampleTimestamp, timestamp);
		return this.getAverage();
	}

	getAverage(): SwerefCoordinates | null {
		if (this.sampleCount === 0) {
			return null;
		}

		return {
			northing: this.northingSum / this.sampleCount,
			easting: this.eastingSum / this.sampleCount
		};
	}

	getMetadata(): AveragingMetadata | null {
		if (
			this.sampleCount === 0 ||
			this.firstSampleTimestamp === null ||
			this.latestSampleTimestamp === null
		) {
			return null;
		}

		return {
			sampleCount: this.sampleCount,
			durationMs: Math.max(0, this.latestSampleTimestamp - this.firstSampleTimestamp)
		};
	}

	stop(): void {
		this.active = false;
		this.sampleCount = 0;
		this.northingSum = 0;
		this.eastingSum = 0;
		this.firstSampleTimestamp = null;
		this.latestSampleTimestamp = null;
	}
}

export class ScreenWakeLockManager {
	private sentinel: WakeLockSentinelLike | null = null;
	private inFlight = false;
	private cancelPending = false;
	private readonly wakeLock: WakeLockLike | undefined;
	private readonly isHidden: () => boolean;

	constructor(
		wakeLock?: WakeLockLike,
		isHidden?: () => boolean
	) {
		this.wakeLock = wakeLock ?? (hasBrowserDom() ? (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock : undefined);
		this.isHidden = isHidden ?? (() => hasBrowserDom() && document.hidden);
	}

	async request(): Promise<void> {
		if (this.isHidden() || !this.wakeLock) {
			return;
		}

		if (this.sentinel && this.sentinel.released !== true) {
			return;
		}

		if (this.inFlight) {
			return;
		}

		this.inFlight = true;
		try {
			const sentinel = await this.wakeLock.request('screen');
			if (this.cancelPending) {
				this.cancelPending = false;
				try {
					await sentinel.release();
				} catch {
					// Ignore errors when releasing a cancelled in-flight sentinel
				}
			} else {
				sentinel.addEventListener('release', () => {
					if (this.sentinel === sentinel) {
						this.sentinel = null;
					}
				});
				this.sentinel = sentinel;
			}
		} catch (error) {
			this.cancelPending = false;
			console.warn('Kunde inte hålla skärmen tänd:', error);
		} finally {
			this.inFlight = false;
		}
	}

	async release(): Promise<void> {
		if (this.inFlight) {
			this.cancelPending = true;
			return;
		}

		if (!this.sentinel) {
			return;
		}

		const sentinel = this.sentinel;
		this.sentinel = null;
		try {
			await sentinel.release();
		} catch (error) {
			console.warn('Kunde inte släppa wake lock:', error);
		}
	}
}

/**
 * Beräkna tidskorrigering för ITRF/ETRS89-drift
 * 
 * WGS84 (realiserat via ITRF) och SWEREF 99 (ETRS89 epoch 1999.5) 
 * skiljer sig med tiden pga. kontinentaldrift i Europa.
 * Denna beräkning görs en gång vid appstart.
 * 
 * @returns Correction values for northing and easting in meters
 */
export function calculateItrf2Etrs89Correction(): Itrf2Etrs89Correction {
	// Beräkna aktuellt år (decimalår)
	const now = new Date();
	const yearStart = new Date(now.getFullYear(), 0, 1);
	const yearEnd = new Date(now.getFullYear() + 1, 0, 1);
	const yearFraction: number = (now.getTime() - yearStart.getTime()) / (yearEnd.getTime() - yearStart.getTime());
	const currentEpoch: number = now.getFullYear() + yearFraction;
	
	// Tid sedan ETRS89 fixerades
	const yearsSinceEtrs89: number = currentEpoch - ETRS89_EPOCH;
	
	// Konvertera till nord- och östkomponenter
	const azimuthRad: number = (PLATE_VELOCITY.AZIMUTH_DEGREES * Math.PI) / 180;
	const northVelocity: number = PLATE_VELOCITY.METERS_PER_YEAR * Math.cos(azimuthRad);
	const eastVelocity: number = PLATE_VELOCITY.METERS_PER_YEAR * Math.sin(azimuthRad);
	
	// Total förskjutning sedan ETRS89 epoch
	const totalNorthShift: number = northVelocity * yearsSinceEtrs89;
	const totalEastShift: number = eastVelocity * yearsSinceEtrs89;
	
	return {
		dn: totalNorthShift,
		de: totalEastShift
	};
}

// Beräkna korrigeringen en gång vid appstart
const itrf2Etrs89Correction: Itrf2Etrs89Correction = calculateItrf2Etrs89Correction();
let isSwerefProjectionDefined = false;

/**
 * Ensures the SWEREF 99 projection definition is registered before transforms run.
 * @returns true when proj4 is ready to transform coordinates
 */
function ensureSwerefProjection(): boolean {
	if (typeof proj4 === 'undefined') {
		console.warn("SWEREF 99 transformation not available - ensure proj4.js loads before script.js");
		return false;
	}

	if (isSwerefProjectionDefined) {
		return true;
	}

	try {
		const definitionExists = proj4.defs(SWEREF99_PROJECTION);
		if (!definitionExists) {
			proj4.defs(SWEREF99_PROJECTION, SWEREF99_TM_PROJ_DEFINITION);
		}

		isSwerefProjectionDefined = true;
		return true;
	} catch (error) {
		console.warn('SWEREF 99-projektion kunde inte registreras:', error);
		return false;
	}
}

/**
 * Transforms WGS84 coordinates to SWEREF 99 TM using PROJ4JS
 * 
 * SWEREF 99 TM (EPSG:3006) is the Swedish national coordinate reference system
 * based on ETRS89 at epoch 1999.5. It uses a Transverse Mercator projection
 * covering all of Sweden with a single zone (UTM zone 33, central meridian 15°E).
 * 
 * @param lat - Latitude in WGS84 decimal degrees
 * @param lon - Longitude in WGS84 decimal degrees
 * @returns SWEREF 99 TM coordinates with ITRF/ETRS89 drift correction applied
 * 
 * @see SWEREF99-DEFINITION.md for complete verification and references
 * @see https://epsg.io/3006 - Official EPSG registry entry
 * @see https://www.lantmateriet.se - Lantmäteriet (Swedish mapping authority)
 */
export function wgs84_to_sweref99tm(lat: number, lon: number): SwerefCoordinates {
	try {
		if (!isValidLatitude(lat) || !isValidLongitude(lon)) {
			const displayLatitude = formatCoordinateValue(lat);
			const displayLongitude = formatCoordinateValue(lon);
			console.warn(`Avböjer ogiltig koordinattransformation för lat=${displayLatitude}, lon=${displayLongitude}`);
			return { northing: Number.NaN, easting: Number.NaN };
		}

		if (!ensureSwerefProjection()) {
			return { northing: Number.NaN, easting: Number.NaN };
		}

		// WGS84 is built-in as 'EPSG:4326'
		// 
		// SWEREF 99 TM (EPSG:3006) PROJ Definition
		// =========================================
		// This definition has been verified against official sources:
		// - EPSG Registry (https://epsg.io/3006)
		// - Lantmäteriet official documentation
		// - SpatialReference.org (https://spatialreference.org/ref/epsg/3006/)
		// 
		// Parameter breakdown:
		// +proj=utm          : Universal Transverse Mercator projection
		// +zone=33           : UTM zone 33 (central meridian 15°E, covers Sweden)
		// +ellps=GRS80       : Geodetic Reference System 1980 ellipsoid
		// +towgs84=0,0,0,... : Zero transformation (ETRS89 ≈ WGS84 at epoch level)
		// +units=m           : Coordinates in meters
		// +no_defs           : Don't use proj_def.dat defaults
		// +type=crs          : Modern PROJ convention for CRS definition
		// 
		// See SWEREF99-DEFINITION.md for complete verification documentation
		// Transform coordinates using proj4
		// Input: [longitude, latitude] in WGS84 (EPSG:4326)
		// Output: [easting, northing] in SWEREF 99 TM (EPSG:3006)
		const result = proj4(WGS84_PROJECTION, SWEREF99_PROJECTION, [lon, lat]);

		if (!Array.isArray(result) || result.length < 2) {
			console.warn(`Invalid coordinate transformation shape for lat=${lat}, lon=${lon}:`, result);
			return { northing: Number.NaN, easting: Number.NaN };
		}

		let easting: number = result[0];
		let northing: number = result[1];

		// Applicera tidskorrigering för ITRF->ETRS89 drift
		// Detta kompenserar för att WGS84 (ITRF-realisering) och SWEREF 99 (ETRS89)
		// skiljer sig åt och att skillnaden ökar med tiden
		northing += itrf2Etrs89Correction.dn;
		easting += itrf2Etrs89Correction.de;

		// Validate the result
		if (!Number.isFinite(northing) || !Number.isFinite(easting)) {
			console.warn(`Invalid coordinate transformation result for lat=${lat}, lon=${lon}:`, { northing, easting });
			return { northing: Number.NaN, easting: Number.NaN };
		}

		return { northing, easting };
	} catch (error) {
		console.error("Error in coordinate transformation:", error);
		return { northing: Number.NaN, easting: Number.NaN };
	}
}

// ============================================================================
// DOM ELEMENTS AND UI REFERENCES
// ============================================================================

function hasBrowserDom(): boolean {
	return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function hasNavigator(): boolean {
	return typeof navigator !== 'undefined';
}

const reloadPage = (): void => {
	window.location.reload();
};

let serviceWorkerReloadHandler: () => void = reloadPage;

export function setServiceWorkerReloadHandlerForTesting(callback?: () => void): void {
	serviceWorkerReloadHandler = callback ?? reloadPage;
}

function getElementById<T extends Element = HTMLElement>(id: string): T | null {
	if (!hasBrowserDom()) {
		return null;
	}
	return document.getElementById(id) as T | null;
}

type AppElementMap = {
	uncert: HTMLElement | null;
	speed: HTMLElement | null;
	timestamp: HTMLElement | null;
	swerefn: HTMLElement | null;
	swerefe: HTMLElement | null;
	wgs84n: HTMLElement | null;
	wgs84e: HTMLElement | null;
	copySwerefBtn: HTMLButtonElement | null;
	copyWgs84Btn: HTMLButtonElement | null;
	posbtn: HTMLElement | null;
	avgbtn: HTMLElement | null;
	sharebtn: HTMLElement | null;
	stopbtn: HTMLElement | null;
	avgmeta: HTMLElement | null;
	notificationDialog: HTMLDialogElement | null;
	notificationContent: HTMLElement | null;
	notificationHeader: HTMLElement | null;
	notificationTitle: HTMLElement | null;
	notificationCountdown: SVGCircleElement | null;
};

function getAppElementMap(): AppElementMap {
	return {
		uncert: getElementById('uncert'),
		speed: getElementById('speed'),
		timestamp: getElementById('timestamp'),
		swerefn: getElementById('sweref-n'),
		swerefe: getElementById('sweref-e'),
		wgs84n: getElementById('wgs84-n'),
		wgs84e: getElementById('wgs84-e'),
		copySwerefBtn: getElementById<HTMLButtonElement>('copy-sweref-btn'),
		copyWgs84Btn: getElementById<HTMLButtonElement>('copy-wgs84-btn'),
		posbtn: getElementById('pos-btn'),
		avgbtn: getElementById('avg-btn'),
		sharebtn: getElementById('share-btn'),
		stopbtn: getElementById('stop-btn'),
		avgmeta: getElementById('avg-meta'),
		notificationDialog: getElementById<HTMLDialogElement>('notification-dialog'),
		notificationContent: getElementById('notification-content'),
		notificationHeader: getElementById('notification-header'),
		notificationTitle: getElementById('notification-title'),
		notificationCountdown: getElementById<SVGCircleElement>('notification-countdown')
	};
}

const appElements = getAppElementMap();
const {
	speed,
	posbtn,
	avgbtn,
	sharebtn,
	stopbtn,
	notificationDialog,
	notificationContent,
	notificationHeader,
	notificationTitle,
	notificationCountdown
} = appElements;
// Only one notification timer should be active at a time.
let notificationTimeout: number | null = null;

// Skapa tidsstämpelformatterare en gång för återanvändning
const timeFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat('sv-SE', {
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hour12: false
});

// ============================================================================
// NOTIFICATION SYSTEM
// ============================================================================

/**
 * Visar meddelanden via Dialog API
 * 
 * @param message - Message to display
 * @param duration - Duration in milliseconds (default: 5000)
 * @param title - Optional title for the notification
 */
function announceStatus(message: string, regionId: string = 'app-status'): void {
	if (!hasBrowserDom()) {
		return;
	}

	const region = document.getElementById(regionId);
	if (!region) {
		return;
	}

	region.textContent = '';
	void region.offsetHeight;
	region.textContent = message;
}

function showNotification(message: string, duration: number = NOTIFICATION_DURATION.DEFAULT, title?: string): void {
	if (!notificationDialog || !notificationContent) {
		if (typeof window !== 'undefined' && typeof window.alert === 'function') {
			window.alert(message);
		}
		return;
	}

	// Stäng eventuellt öppet dialog först
	if (notificationDialog.open) {
		notificationDialog.close();
	}

	// Sätt rubrik om angiven
	if (title && notificationHeader && notificationTitle) {
		notificationTitle.textContent = title;
		notificationHeader.hidden = false;
	} else if (notificationHeader) {
		notificationHeader.hidden = true;
	}

	// Sätt meddelande och visa dialog
	notificationContent.textContent = message;
	// Starta om countdown-animationen
	if (notificationCountdown) {
		notificationCountdown.style.animation = 'none';
		void notificationCountdown.getBoundingClientRect(); // Tvinga reflow för att återställa animationen
		notificationCountdown.style.animation = `countdown-shrink ${duration / 1000}s linear forwards`;
	}
	notificationDialog.showModal();
	notificationDialog.focus();
	
	// Dölj automatiskt efter angiven tid
	if (notificationTimeout !== null) {
		clearTimeout(notificationTimeout);
	}
	notificationTimeout = window.setTimeout(() => {
		if (notificationDialog.open) {
			notificationDialog.close();
		}
		notificationTimeout = null;
	}, duration);
}

function handleNotificationBackdropClick(event: MouseEvent): void {
	if (!notificationDialog?.open) {
		return;
	}

	const rect = notificationDialog.getBoundingClientRect();
	const isInDialog = (
		rect.top <= event.clientY &&
		event.clientY <= rect.top + rect.height &&
		rect.left <= event.clientX &&
		event.clientX <= rect.left + rect.width
	);

	if (!isInDialog) {
		notificationDialog.close();
	}
}

// ============================================================================
// UI HELPER CLASS
// ============================================================================

/**
 * UIHelper - centraliserar all DOM-manipulation och UI-state management
 * 
 * Design Pattern: Helper/Utility Class med Facade-pattern för DOM-manipulation
 * 
 * Denna klass följer etablerade mönster från:
 * - **Facade Pattern**: Ger ett förenklat interface till DOM-manipulation och state management
 *   (källa: "Design Patterns: Elements of Reusable Object-Oriented Software", Gang of Four)
 * - **Helper/Utility Class Pattern**: Kapslar in återanvändbar logik för UI-operationer
 *   (vanligt i moderna JavaScript/TypeScript applikationer)
 * 
 * Fördelar med detta mönster:
 * - Separation of Concerns: Isolerar all UI-logik från affärslogik
 * - Single Responsibility: Klassen har ett enda ansvar - hantera UI-uppdateringar
 * - DRY (Don't Repeat Yourself): Eliminerar duplicerad DOM-manipuleringskod
 * - Testbarhet: UI-logik kan testas isolerat från resten av applikationen
 * - Null Safety: Konsekvent null-hantering för alla DOM-element
 * 
 * Liknande implementationer finns i:
 * - React's rendering layer (abstraherar DOM-manipulation)
 * - Angular's ViewChild/Renderer2 (kapslar DOM-åtkomst)
 * - Vue's template bindings (centraliserad UI-uppdatering)
 */
class UIHelper {
	private elements: AppElementMap;
	private currentSpeedUnit: SpeedUnit;
	private previousProjectedCoordinates: SwerefCoordinates | null = null;
	private currentAccuracy: number | null = null;
	private displayedCoordinatesAreAverage = false;

	constructor(elements: Partial<AppElementMap> = {}) {
		this.elements = {
			...appElements,
			...elements
		};
		this.currentSpeedUnit = getSavedSpeedUnit();
	}

	/**
	 * Updates the accuracy display and applies styling based on threshold
	 */
	updateAccuracy(accuracy: number, threshold: number): void {
		const { uncert } = this.elements;
		const hasValidAccuracy = Number.isFinite(accuracy) && accuracy >= 0;
		this.currentAccuracy = hasValidAccuracy ? accuracy : null;
		if (!uncert) return;

		setElementText(
			uncert,
			hasValidAccuracy ? `±${Math.round(accuracy)}${NON_BREAKING_SPACE}m` : UI_TEXT.NOT_AVAILABLE
		);
		if (hasValidAccuracy && accuracy > threshold) {
			uncert.classList.add("outofrange");
		} else {
			uncert.classList.remove("outofrange");
		}
	}

	/**
	 * Updates the speed display and applies styling based on threshold
	 */
	updateSpeed(speed: number | null, threshold: number): void {
		const { speed: speedEl } = this.elements;
		if (!speedEl) return;

		if (speed !== null && Number.isFinite(speed) && speed >= 0) {
			const convertedSpeed = convertSpeed(speed, this.currentSpeedUnit);
			const speedValue = Math.round(convertedSpeed);
			setElementText(speedEl, formatValueWithUnit(speedValue, this.currentSpeedUnit));
		} else {
			setElementText(speedEl, formatValueWithUnit('?', this.currentSpeedUnit));
		}
		
		if (speed !== null && speed > threshold) {
			speedEl.classList.add("outofrange");
		} else {
			speedEl.classList.remove("outofrange");
		}
	}

	/**
	 * Cycle to the next speed unit and update display
	 */
	cycleSpeedUnit(speed: number | null, threshold: number): void {
		this.currentSpeedUnit = getNextSpeedUnit(this.currentSpeedUnit);
		saveSpeedUnit(this.currentSpeedUnit);
		this.updateSpeed(speed, threshold);
	}

	/**
	 * Get the current speed unit
	 */
	getCurrentSpeedUnit(): SpeedUnit {
		return this.currentSpeedUnit;
	}

	/**
	 * Updates the timestamp display
	 */
	updateTimestamp(timestamp: number): void {
		const { timestamp: timestampEl } = this.elements;
		if (!timestampEl) return;

		const date = new Date(timestamp);
		setElementText(
			timestampEl,
			Number.isFinite(date.getTime()) ? timeFormatter.format(date) : '--:--:--'
		);
	}

	/**
	 * Updates coordinate displays for both SWEREF 99 and WGS84
	 */
	updateCoordinates(sweref: SwerefCoordinates, lat: number, lon: number, projectedFractionDigits: number = 0, isAverage: boolean = false): void {
		const { swerefn, swerefe, wgs84n, wgs84e, copySwerefBtn, copyWgs84Btn } = this.elements;
		this.displayedCoordinatesAreAverage = isAverage;

		const validSweref = Number.isFinite(sweref.northing) && Number.isFinite(sweref.easting);
		if (!validSweref) {
			console.warn("SWEREF 99 coordinates unavailable for position:", { lat, lon });
			this.previousProjectedCoordinates = null;
			setElementText(swerefn, UI_TEXT.NOT_AVAILABLE);
			setElementText(swerefe, UI_TEXT.NOT_AVAILABLE);
		} else {
			const displayedValue = (value: number): number => projectedFractionDigits > 0
				? Number(value.toFixed(projectedFractionDigits))
				: Math.round(value);
			const displayed = {
				northing: displayedValue(sweref.northing),
				easting: displayedValue(sweref.easting)
			};
			updateProjectedCoordinate(swerefn, formatProjectedCoordinate('N', sweref.northing, 1, projectedFractionDigits), this.previousProjectedCoordinates?.northing ?? null, displayed.northing);
			updateProjectedCoordinate(swerefe, formatProjectedCoordinate('E', sweref.easting, 2, projectedFractionDigits), this.previousProjectedCoordinates?.easting ?? null, displayed.easting);
			this.previousProjectedCoordinates = displayed;
		}

		setElementText(wgs84n, isValidLatitude(lat) ? formatWgs84Coordinate('N', lat) : UI_TEXT.NOT_AVAILABLE);
		setElementText(wgs84e, isValidLongitude(lon) ? formatWgs84Coordinate('E', lon) : UI_TEXT.NOT_AVAILABLE);
		const canCopy = typeof navigator.clipboard?.writeText === 'function';
		if (copySwerefBtn) copySwerefBtn.disabled = !canCopy || !validSweref;
		if (copyWgs84Btn) copyWgs84Btn.disabled = !canCopy || !isValidLatitude(lat) || !isValidLongitude(lon);
	}

	updateAveragingMetadata(metadata: AveragingMetadata | null): void {
		const { avgmeta } = this.elements;
		if (!avgmeta) return;

		if (metadata === null) {
			setElementText(avgmeta, '');
			avgmeta.setAttribute('hidden', 'hidden');
			return;
		}

		setElementText(avgmeta, formatAveragingMetadata(metadata));
		avgmeta.removeAttribute('hidden');
	}

	/**
	 * Sets loading state (shows/hides spinner)
	 */
	setLoadingState(isLoading: boolean): void {
		const { timestamp } = this.elements;
		if (!timestamp) return;

		if (isLoading) {
			timestamp.classList.add("loading");
		} else {
			timestamp.classList.remove("loading");
		}
	}

	/**
	 * Sets button states for active/stopped positioning
	 */
	setButtonState(state: 'active' | 'stopped', hasPosition: boolean = false, isAveragingActive: boolean = false): void {
		const { posbtn, stopbtn, sharebtn, avgbtn } = this.elements;
		const canShare = isShareSupported();

		if (state === 'active') {
			posbtn?.setAttribute("disabled", "disabled");
			stopbtn?.removeAttribute("disabled");
			if (isAveragingActive || hasPosition) {
				avgbtn?.removeAttribute("disabled");
			} else {
				avgbtn?.setAttribute("disabled", "disabled");
			}
			setAveragingButtonIcon(avgbtn, isAveragingActive);
			if (canShare && hasPosition) {
				sharebtn?.removeAttribute("disabled");
			} else {
				sharebtn?.setAttribute("disabled", "disabled");
			}
		} else {
			stopbtn?.setAttribute("disabled", "disabled");
			posbtn?.removeAttribute("disabled");
			avgbtn?.setAttribute("disabled", "disabled");
			setAveragingButtonIcon(avgbtn, false);
			// Keep share button enabled if we have received a position
			if (canShare && hasPosition) {
				sharebtn?.removeAttribute("disabled");
			} else {
				sharebtn?.setAttribute("disabled", "disabled");
			}
		}
	}

	/**
	 * Resets UI to stopped state
	 */
	resetUI(): void {
		this.setLoadingState(false);
		this.setButtonState('stopped', false);
		this.resetSpeedDisplay();
		this.updateAveragingMetadata(null);
		const { timestamp } = this.elements;
		setElementText(timestamp, "--:--:--");
	}

	resetSpeedDisplay(): void {
		const { speed } = this.elements;
		if (!speed) return;

		setElementText(speed, formatValueWithUnit('–', this.currentSpeedUnit));
		speed.classList.remove("outofrange");
	}

	/**
	 * Update speed display to show current unit preference
	 * Should be called on page load to apply saved preference
	 */
	updateSpeedDisplayUnit(): void {
		const { speed } = this.elements;
		if (speed) {
			const currentText = speed.textContent ?? '';
			if (SPEED_UNIT_PATTERN.test(currentText)) {
				setElementText(speed, currentText.replace(SPEED_UNIT_PATTERN, this.currentSpeedUnit));
			}
		}
	}

	/**
	 * Gets formatted text for sharing coordinates
	 * Removes the extra space after "E" that's used for alignment in the UI
	 */
	getShareText(): string {
		const { swerefn, swerefe } = this.elements;
		const nText = swerefn?.textContent ?? '';
		const eText = swerefe?.textContent ?? '';
		// Remove the extra space after "E" that's used for alignment
		const eTextNormalized = eText.replace(/^E[\s\u00A0]{2}/u, 'E ');
		const accuracy = !this.displayedCoordinatesAreAverage && this.currentAccuracy !== null
			? ` ±${Math.round(this.currentAccuracy)} m`
			: '';
		return `${nText} ${eTextNormalized} (SWEREF 99 TM)${accuracy}`;
	}

	/**
	 * Checks if positioning UI is active
	 */
	isPositioningUIActive(): boolean {
		const { posbtn, stopbtn } = this.elements;
		return posbtn?.hasAttribute("disabled") === true && stopbtn?.hasAttribute("disabled") === false;
	}

	/**
	 * Checks if UI is in an inconsistent state
	 */
	isUIInconsistent(): boolean {
		const { posbtn, stopbtn } = this.elements;
		return posbtn?.hasAttribute("disabled") === true && stopbtn?.hasAttribute("disabled") === true;
	}
}

const uiHelper = new UIHelper(appElements);

// ============================================================================
// GEOLOCATION STATE MANAGEMENT
// ============================================================================

let watchID: number | null = null;
let watchGeneration = 0;
let spinnerTimeout: number | null = null;
let hasReceivedPosition: boolean = false;
let reportedTransformationFailure = false;
let currentSpeed: number | null = null;
let latestPosition: PositionSnapshot | null = null;
let preservedAveragingMetadata: AveragingMetadata | null = null;
const averagingSession = new CoordinateAveragingSession();
const screenWakeLock = new ScreenWakeLockManager();

function hasValidSwerefPosition(position: PositionSnapshot | null): position is PositionSnapshot {
	return position !== null &&
		Number.isFinite(position.sweref.northing) &&
		Number.isFinite(position.sweref.easting);
}

function startAveragingSession(): void {
	if (!hasValidSwerefPosition(latestPosition)) {
		showNotification(
			UI_TEXT.AVERAGING_SESSION_UNAVAILABLE,
			NOTIFICATION_DURATION.DEFAULT,
			UI_TEXT.AVERAGING_SESSION_UNAVAILABLE_TITLE
		);
		return;
	}

	const average = averagingSession.start(latestPosition.sweref, latestPosition.timestamp);
	preservedAveragingMetadata = null;
	uiHelper.updateCoordinates(average, latestPosition.lat, latestPosition.lon, AVERAGING_FRACTION_DIGITS, true);
	uiHelper.updateAveragingMetadata(averagingSession.getMetadata());
	uiHelper.setButtonState('active', true, true);
	void screenWakeLock.request();
	showNotification(
		UI_TEXT.AVERAGING_SESSION_STARTED,
		NOTIFICATION_DURATION.DEFAULT,
		UI_TEXT.AVERAGING_SESSION_STARTED_TITLE
	);
}

function deactivateAveragingSession(preserveDisplayedCoordinates: boolean = false): void {
	const wasActive = averagingSession.isActive();
	const preservedMetadata = preserveDisplayedCoordinates ? averagingSession.getMetadata() : null;
	averagingSession.stop();
	void screenWakeLock.release();

	if (wasActive) {
		if (watchID !== null) {
			uiHelper.setButtonState('active', hasReceivedPosition, false);
		} else {
			uiHelper.setButtonState('stopped', hasReceivedPosition, false);
		}
	}

	if (wasActive && !preserveDisplayedCoordinates && hasValidSwerefPosition(latestPosition)) {
		uiHelper.updateCoordinates(latestPosition.sweref, latestPosition.lat, latestPosition.lon);
	}

	preservedAveragingMetadata = preservedMetadata;
	uiHelper.updateAveragingMetadata(preservedAveragingMetadata);
}

/**
 * Clears the spinner timeout if it exists
 * This prevents UI flicker and ensures clean state management
 */
function clearSpinnerTimeout(): void {
	if (spinnerTimeout !== null) {
		clearTimeout(spinnerTimeout);
		spinnerTimeout = null;
	}
}

/**
 * Starts the spinner timeout
 * Shows loading indicator after SPINNER_DELAY_MS if position hasn't been received
 */
function startSpinnerTimeout(): void {
	clearSpinnerTimeout();
	spinnerTimeout = window.setTimeout(() => {
		uiHelper.setLoadingState(true);
		spinnerTimeout = null;
	}, SPINNER_DELAY_MS);
}

function startGeolocationWatch(onError: () => void): void {
	if (watchID !== null || !hasNavigator() || !('geolocation' in navigator)) {
		return;
	}

	const generation = ++watchGeneration;
	reportedTransformationFailure = false;
	try {
		watchID = navigator.geolocation.watchPosition(
			(position) => {
				if (generation === watchGeneration) {
					handlePositionSuccess(position);
				}
			},
			() => {
				if (generation === watchGeneration) {
					onError();
				}
			},
			GEOLOCATION_OPTIONS
		);
	} catch (error) {
		console.warn('Kunde inte starta positioneringen:', error);
		onError();
		return;
	}
	uiHelper.setButtonState('active');
	startSpinnerTimeout();
}

/**
 * Clears geolocation watch and resets state
 */
function stopGeolocationWatch(): void {
	++watchGeneration;
	if (watchID !== null) {
		try {
			if (hasNavigator() && 'geolocation' in navigator) {
				navigator.geolocation.clearWatch(watchID);
			}
		} catch (error) {
			console.warn('Kunde inte avsluta positioneringen:', error);
		} finally {
			watchID = null;
		}
	}
	clearSpinnerTimeout();
	uiHelper.setLoadingState(false);
}

// ============================================================================
// GEOLOCATION HANDLERS
// ============================================================================

/**
 * Position success handler
 * Called when a new position is received from the Geolocation API
 */
function handlePositionSuccess(position: GeolocationPosition): void {
	if (watchID === null) {
		return;
	}
	
	clearSpinnerTimeout();
	uiHelper.setLoadingState(false);
	
	if (!isInSweden(position)) {
		showNotification(UI_TEXT.WARNING_NOT_IN_SWEDEN, NOTIFICATION_DURATION.DEFAULT, UI_TEXT.WARNING_NOT_IN_SWEDEN_TITLE);
	}
	
	uiHelper.updateAccuracy(position.coords.accuracy, ACCURACY_THRESHOLD_METERS);
	currentSpeed = position.coords.speed;
	uiHelper.updateSpeed(currentSpeed, SPEED_THRESHOLD_MS);
	uiHelper.updateTimestamp(position.timestamp);

	const sweref = wgs84_to_sweref99tm(position.coords.latitude, position.coords.longitude);
	const isValidSweref = Number.isFinite(sweref.northing) && Number.isFinite(sweref.easting);
	if (!isValidSweref && !reportedTransformationFailure) {
		showNotification(UI_TEXT.ERROR_TRANSFORMATION, NOTIFICATION_DURATION.ERROR, UI_TEXT.ERROR_TRANSFORMATION_TITLE);
		playSound('error');
		reportedTransformationFailure = true;
	} else if (isValidSweref) {
		reportedTransformationFailure = false;
		const accuracy = position.coords.accuracy;
		playSound(Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= ACCURACY_THRESHOLD_METERS ? 'good' : 'bad');
	}
	latestPosition = {
		sweref,
		lat: position.coords.latitude,
		lon: position.coords.longitude,
		timestamp: position.timestamp
	};
	const averagedSweref = averagingSession.addSample(sweref, position.timestamp);
	if (averagedSweref) {
		preservedAveragingMetadata = null;
		uiHelper.updateCoordinates(averagedSweref, position.coords.latitude, position.coords.longitude, AVERAGING_FRACTION_DIGITS, true);
		uiHelper.updateAveragingMetadata(averagingSession.getMetadata());
	} else {
		uiHelper.updateCoordinates(sweref, position.coords.latitude, position.coords.longitude);
		uiHelper.updateAveragingMetadata(averagingSession.isActive() ? averagingSession.getMetadata() : preservedAveragingMetadata);
	}
	hasReceivedPosition = isValidSweref;
	uiHelper.setButtonState('active', hasReceivedPosition, averagingSession.isActive());
}

/**
 * Position error handler
 * Called when geolocation fails (user denied permission or technical error)
 */
function handlePositionError(): void {
	stopGeolocationWatch();
	hasReceivedPosition = false;
	deactivateAveragingSession(true);
	uiHelper.setButtonState('stopped', false);
	showNotification(UI_TEXT.ERROR_NO_POSITION, NOTIFICATION_DURATION.ERROR, UI_TEXT.ERROR_NO_POSITION_TITLE);
	playSound('error');
}

/**
 * Position restore error handler
 * Silent error handler for restore attempts - resets UI to stopped state
 */
function handlePositionRestoreError(): void {
	console.log("Positioning restore failed, resetting to stopped state");
	deactivateAveragingSession(true);
	stopGeolocationWatch();
	uiHelper.resetUI();
}

/**
 * Initializes and starts position tracking
 * 
 * @param event - Event that triggered position initialization (click, dblclick, or restore)
 */
function posInit(event: Event): void {
	clearSpinnerTimeout();
	uiHelper.setLoadingState(false);
	if (event.type !== 'restore') {
		unlockSound();
	}

	// Handle restore events differently - test geolocation availability first
	if (event.type === "restore") {
		if (!hasNavigator() || !("geolocation" in navigator)) {
			handlePositionRestoreError();
			return;
		}
		// Test geolocation with a quick position request before starting watch
		try {
			navigator.geolocation.getCurrentPosition(
				() => {
					// Geolocation is available, proceed with watch
					startGeolocationWatch(handlePositionRestoreError);
				},
				handlePositionRestoreError,
				GEOLOCATION_TEST_OPTIONS
			);
		} catch (error) {
			console.warn('Kunde inte återställa positioneringen:', error);
			handlePositionRestoreError();
		}
	} else {
		// Regular positioning start
		startGeolocationWatch(handlePositionError);
	}
}

// ============================================================================
// PAGE VISIBILITY AND NAVIGATION HANDLERS
// ============================================================================

/**
 * Handle page visibility changes and back navigation to restore positioning state
 */
function handleVisibilityChange(): void {
	if (soundContext && soundOutput) {
		soundOutput.gain.setValueAtTime(soundEnabled && !document.hidden ? 1 : 0, soundContext.currentTime);
	}
	if (document.hidden) {
		void screenWakeLock.release();
		return;
	}

	// Only restore if page becomes visible and UI indicates positioning should be active
	if (uiHelper.isUIInconsistent()) {
		// UI state is inconsistent - reset to stopped state
		console.log("Detected inconsistent positioning state after navigation, resetting...");
		deactivateAveragingSession(true);
		stopGeolocationWatch();
		uiHelper.resetUI();
	} else {
		if (averagingSession.isActive()) {
			void screenWakeLock.request();
		}

		// UI indicates positioning should be active, check if watchID is valid
		if (uiHelper.isPositioningUIActive() && watchID === null) {
			console.log("Positioning was active but watch was lost, restarting...");
			posInit(new Event("restore"));
		}
	}
}

// ============================================================================
// DETAILS STATE PERSISTENCE
// ============================================================================

/**
 * LocalStorage key for storing details state
 */
const DETAILS_STATE_STORAGE_KEY = 'sweref99-details-state';

/**
 * Maximum number of details elements to track (as per requirements)
 */
const MAX_DETAILS_TO_TRACK = 3;

/**
 * Interface for details state data
 */
interface DetailsState {
	[id: string]: boolean;
}

/**
 * Save the open state of all tracked details elements to localStorage
 * 
 * This function reads the current open state of up to three <details> elements
 * and stores them in localStorage for persistence across page loads.
 */
function saveDetailsState(): void {
	try {
		const detailsElements = [...document.querySelectorAll<HTMLDetailsElement>('details[id]')]
			.filter(({ id }) => id.length > 0)
			.slice(0, MAX_DETAILS_TO_TRACK);
		const state: DetailsState = Object.fromEntries(
			detailsElements.map(({ id, open }) => [id, open])
		);

		setStoredItem(DETAILS_STATE_STORAGE_KEY, JSON.stringify(state));
	} catch (error) {
		// Silently fail if localStorage is not available or quota exceeded
		console.warn('Failed to save details state:', error);
	}
}

/**
 * Restore the open state of all tracked details elements from localStorage
 * 
 * This function reads the saved state from localStorage and applies it to
 * the <details> elements on the page. Called on page load.
 */
function restoreDetailsState(): void {
	try {
		const savedStateJson = getStoredItem(DETAILS_STATE_STORAGE_KEY);
		if (!savedStateJson) {
			return;
		}

		const savedState = JSON.parse(savedStateJson) as Partial<DetailsState>;
		if (!savedState || typeof savedState !== 'object' || Array.isArray(savedState)) {
			console.warn('Failed to restore details state: invalid saved state');
			return;
		}

		for (const [id, isOpen] of Object.entries(savedState)) {
			if (id.length === 0 || typeof isOpen !== 'boolean') {
				continue;
			}

			const element = document.getElementById(id);
			if (element instanceof HTMLDetailsElement) {
				element.open = isOpen;
			}
		}
	} catch (error) {
		// Silently fail if localStorage is not available or data is corrupted
		console.warn('Failed to restore details state:', error);
	}
}

/**
 * Initialize details state persistence
 * 
 * Sets up event listeners on all <details> elements to save their state
 * when they are opened or closed.
 */
function initializeDetailsStatePersistence(): void {
	// Restore state on page load
	restoreDetailsState();

	// Add event listeners to all details elements
	const detailsElements = document.querySelectorAll('details[id]');
	detailsElements.forEach((element) => {
		element.addEventListener('toggle', saveDetailsState);
	});
}

// ============================================================================
// EVENT LISTENERS AND INITIALIZATION
// ============================================================================

/**
 * Initialize all event listeners and check geolocation availability
 */
function initializeEventListeners(): void {
	// Keyboard shortcuts
	document.addEventListener(
		"keydown", 
		(event: KeyboardEvent) => {
			if (event.key === "F1") {
				window.location.href = UI_TEXT.HELP_URL;
			}
		},
		false
	);

	// Position control buttons
	document.addEventListener("dblclick", posInit, false);
	posbtn?.addEventListener("click", () => {
		hasReceivedPosition = false;
		latestPosition = null;
		preservedAveragingMetadata = null;
		uiHelper.updateAveragingMetadata(null);
		posInit(new Event("click"));
	}, false);
	
	// Stop button
	stopbtn?.addEventListener("click", () => {
		unlockSound();
		const preserveDisplayedAverage = averagingSession.isActive();
		deactivateAveragingSession(preserveDisplayedAverage);
		stopGeolocationWatch();
		uiHelper.setButtonState('stopped', hasReceivedPosition);
		uiHelper.resetSpeedDisplay();
		playSound('stop');
	});

	avgbtn?.addEventListener("click", () => {
		unlockSound();
		if (averagingSession.isActive()) {
			deactivateAveragingSession();
			playSound('stop');
			return;
		}

		startAveragingSession();
		if (averagingSession.isActive()) {
			playSound('start');
		}
	});

	// Speed unit cycling
	speed?.addEventListener("click", () => {
		uiHelper.cycleSpeedUnit(currentSpeed, SPEED_THRESHOLD_MS);
	});

	for (const [button, north, east, name] of [
		[appElements.copySwerefBtn, appElements.swerefn, appElements.swerefe, 'SWEREF 99 TM'],
		[appElements.copyWgs84Btn, appElements.wgs84n, appElements.wgs84e, 'WGS 84']
	] as const) {
		button?.addEventListener('click', async () => {
			try {
				const coordinates = `${north?.textContent ?? ''} ${east?.textContent ?? ''}`.replace(/\s+/gu, ' ').trim();
				await navigator.clipboard.writeText(coordinates);
				announceStatus(`${name} kopierat till urklipp.`);
			} catch (error) {
				console.warn('Kunde inte kopiera koordinater:', error);
				showNotification('Kunde inte kopiera koordinaterna till urklipp.', NOTIFICATION_DURATION.ERROR, 'Kopiering misslyckades');
			}
		});
	}

	// Share button
	sharebtn?.addEventListener("click", async () => {
		if (!isShareSupported()) {
			return;
		}

		try {
			const shareData = {
				title: "Position",
				text: uiHelper.getShareText()
			};

			if (typeof navigator.canShare === 'function' && !navigator.canShare(shareData)) {
				console.warn("Delning stöds inte för dessa data");
				return;
			}

			await navigator.share(shareData);
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') {
				return;
			}
			console.warn("Kunde inte dela:", error);
		}
	});

	// Page visibility changes (including back/forward navigation)
	document.addEventListener("visibilitychange", handleVisibilityChange);
	
	// Pageshow event for back/forward navigation in some browsers
	window.addEventListener("pageshow", (event) => {
		// Only trigger for back/forward navigation (persisted pages)
		if (event.persisted) {
			handleVisibilityChange();
		}
	});

	// ServiceWorker registration for offline functionality.
	// Register only on secure origins (HTTPS or localhost); service workers are
	// unavailable on insecure pages and should not be registered at the origin root.
	// Use a relative URL so the app can be served from a repository subpath.
	if (hasNavigator() && 'serviceWorker' in navigator && typeof window !== 'undefined' && window.isSecureContext) {
		let serviceWorkerReloadListenerRegistered = false;
		const registerReloadOnControllerChange = (): void => {
			if (serviceWorkerReloadListenerRegistered) {
				return;
			}
			serviceWorkerReloadListenerRegistered = true;
			navigator.serviceWorker.addEventListener('controllerchange', () => {
				serviceWorkerReloadHandler();
			});
		};

		window.addEventListener('load', () => {
			const swUrl = new URL('./sw.js', window.location.href);
			const refreshAppForServiceWorkerUpdate = (registration: ServiceWorkerRegistration): void => {
				if (!registration.waiting) {
					return;
				}

				announceStatus(UI_TEXT.PWA_UPDATE);
				registration.waiting.postMessage('SKIP_WAITING');
			};

			registerReloadOnControllerChange();
			navigator.serviceWorker.register(swUrl.href)
				.then((registration) => {
					console.log('ServiceWorker registrerad:', registration.scope);
					announceStatus(UI_TEXT.PWA_READY);
					if (registration.waiting) {
						refreshAppForServiceWorkerUpdate(registration);
					}

					registration.addEventListener('updatefound', () => {
						const installingWorker = registration.installing;
						if (!installingWorker) {
							return;
						}

						installingWorker.addEventListener('statechange', () => {
							if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
								refreshAppForServiceWorkerUpdate(registration);
							}
						});
					});
				})
				.catch((error) => {
					console.log('ServiceWorker-registrering misslyckades:', error);
				});
		});
	}

	if (typeof window !== 'undefined') {
		const handleOnlineStatus = () => {
			announceStatus(UI_TEXT.ONLINE_STATUS, 'network-status');
		};
		const handleOfflineStatus = () => {
			announceStatus(UI_TEXT.OFFLINE_STATUS, 'network-status');
		};
		window.addEventListener('online', handleOnlineStatus);
		window.addEventListener('offline', handleOfflineStatus);
		if (!navigator.onLine) {
			handleOfflineStatus();
		}
	}

	notificationDialog?.addEventListener('click', handleNotificationBackdropClick);
	if (notificationDialog) {
		notificationDialog.addEventListener('close', () => {
			notificationDialog.removeAttribute('aria-hidden');
		});
	}

	if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
		navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
			const message = event.data?.message;
			if (typeof message === 'string') {
				announceStatus(message);
			}
		});
	}

	// Check geolocation availability
	const geolocationAvailable = hasNavigator() && 'geolocation' in navigator;
	if (!geolocationAvailable) {
		showNotification(UI_TEXT.ERROR_NO_POSITION, NOTIFICATION_DURATION.ERROR, UI_TEXT.ERROR_NO_POSITION_TITLE);
	} else {
		posbtn?.removeAttribute("disabled");
	}
}

function initializeApplication(): void {
	if (!hasBrowserDom()) {
		return;
	}

	initializeEventListeners();
	initializeSoundSetting();
	initializeDetailsStatePersistence();
	initializeInstallPrompt();
	initializeShareIcon();
	uiHelper.updateSpeedDisplayUnit();
}

initializeApplication();
