export interface SwerefCoordinates {
	northing: number;
	easting: number;
}

export interface PositionSnapshot {
	sweref: SwerefCoordinates;
	lat: number;
	lon: number;
	timestamp: number;
}

export interface AveragingMetadata {
	sampleCount: number;
	durationMs: number;
}

export interface Itrf2Etrs89Correction {
	dn: number;
	de: number;
}

export interface WakeLockSentinelLike extends EventTarget {
	released?: boolean;
	release(): Promise<void>;
}

export interface WakeLockLike {
	request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

export const SWEDEN_BOUNDS = {
	MIN_LATITUDE: 55,
	MAX_LATITUDE: 69,
	MIN_LONGITUDE: 10,
	MAX_LONGITUDE: 24
} as const;

export const ACCURACY_THRESHOLD_METERS = 5;
export const SPEED_THRESHOLD_MS = 1.4;
export const ETRS89_EPOCH = 1989;
export const SWEREF99_EPOCH = 1999.5;

export const PLATE_VELOCITY = {
	METERS_PER_YEAR: 0.025,
	AZIMUTH_DEGREES: 25
} as const;

export const WGS84_PROJECTION = 'EPSG:4326';
export const SWEREF99_PROJECTION = 'EPSG:3006';
export const SWEREF99_TM_PROJ_DEFINITION =
	'+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs +type=crs';

declare const proj4: typeof import('proj4');

export function isValidLatitude(latitude: number): boolean {
	return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90;
}

export function isValidLongitude(longitude: number): boolean {
	return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

export function isInSweden(position: GeolocationPosition): boolean {
	const { latitude, longitude } = position.coords;
	return isValidLatitude(latitude)
		&& isValidLongitude(longitude)
		&& latitude >= SWEDEN_BOUNDS.MIN_LATITUDE
		&& latitude <= SWEDEN_BOUNDS.MAX_LATITUDE
		&& longitude >= SWEDEN_BOUNDS.MIN_LONGITUDE
		&& longitude <= SWEDEN_BOUNDS.MAX_LONGITUDE;
}

export function formatCoordinateValue(value: number): number | string {
	return Number.isFinite(value) ? value : 'ogiltigt';
}

export function calculateItrf2Etrs89Correction(now: Date = new Date()): Itrf2Etrs89Correction {
	const yearStart = new Date(now.getFullYear(), 0, 1);
	const yearEnd = new Date(now.getFullYear() + 1, 0, 1);
	const yearFraction =
		(now.getTime() - yearStart.getTime()) / (yearEnd.getTime() - yearStart.getTime());
	const currentEpoch = now.getFullYear() + yearFraction;
	const yearsSinceEtrs89 = currentEpoch - ETRS89_EPOCH;
	const azimuthRad = PLATE_VELOCITY.AZIMUTH_DEGREES * Math.PI / 180;
	const northVelocity = PLATE_VELOCITY.METERS_PER_YEAR * Math.cos(azimuthRad);
	const eastVelocity = PLATE_VELOCITY.METERS_PER_YEAR * Math.sin(azimuthRad);

	return {
		dn: northVelocity * yearsSinceEtrs89,
		de: eastVelocity * yearsSinceEtrs89
	};
}

let swerefProjectionDefined = false;

export function ensureSwerefProjection(): boolean {
	if (typeof proj4 === 'undefined') {
		console.warn('SWEREF 99 transformation not available - ensure proj4.js loads before script.js');
		return false;
	}

	if (swerefProjectionDefined) {
		return true;
	}

	try {
		if (!proj4.defs(SWEREF99_PROJECTION)) {
			proj4.defs(SWEREF99_PROJECTION, SWEREF99_TM_PROJ_DEFINITION);
		}
		swerefProjectionDefined = true;
		return true;
	} catch (error) {
		console.warn('SWEREF 99-projektion kunde inte registreras:', error);
		return false;
	}
}

const driftCorrection = calculateItrf2Etrs89Correction();

export function wgs84ToSweref99tm(lat: number, lon: number): SwerefCoordinates {
	if (!isValidLatitude(lat) || !isValidLongitude(lon)) {
		console.warn(
			`Avböjer ogiltig koordinattransformation för lat=${formatCoordinateValue(lat)}, lon=${formatCoordinateValue(lon)}`
		);
		return { northing: Number.NaN, easting: Number.NaN };
	}

	if (!ensureSwerefProjection()) {
		return { northing: Number.NaN, easting: Number.NaN };
	}

	try {
		const result = proj4(WGS84_PROJECTION, SWEREF99_PROJECTION, [lon, lat]);
		if (!Array.isArray(result) || result.length < 2) {
			console.warn(`Invalid coordinate transformation shape for lat=${lat}, lon=${lon}:`, result);
			return { northing: Number.NaN, easting: Number.NaN };
		}

		const northing = result[1] + driftCorrection.dn;
		const easting = result[0] + driftCorrection.de;
		if (!Number.isFinite(northing) || !Number.isFinite(easting)) {
			console.warn(`Invalid coordinate transformation result for lat=${lat}, lon=${lon}:`, { northing, easting });
			return { northing: Number.NaN, easting: Number.NaN };
		}

		return { northing, easting };
	} catch (error) {
		console.error('Error in coordinate transformation:', error);
		return { northing: Number.NaN, easting: Number.NaN };
	}
}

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
		this.reset();
		this.active = true;
		if (
			!Number.isFinite(initialSample.northing)
			|| !Number.isFinite(initialSample.easting)
			|| !Number.isFinite(initialTimestamp)
		) {
			this.active = false;
			return { northing: Number.NaN, easting: Number.NaN };
		}
		return this.addSample(initialSample, initialTimestamp) ?? initialSample;
	}

	addSample(sample: SwerefCoordinates, timestamp: number): SwerefCoordinates | null {
		if (
			!this.active
			|| !Number.isFinite(sample.northing)
			|| !Number.isFinite(sample.easting)
			|| !Number.isFinite(timestamp)
		) {
			return null;
		}
		if (this.sampleCount === 0) {
			this.firstSampleTimestamp = timestamp;
		}
		this.sampleCount += 1;
		this.northingSum += sample.northing;
		this.eastingSum += sample.easting;
		this.latestSampleTimestamp =
			this.latestSampleTimestamp === null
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
			this.sampleCount === 0
			|| this.firstSampleTimestamp === null
			|| this.latestSampleTimestamp === null
	) {
			return null;
		}
		return {
			sampleCount: this.sampleCount,
			durationMs: Math.max(0, this.latestSampleTimestamp - this.firstSampleTimestamp)
		};
	}

	stop(): void {
		this.reset();
	}

	private reset(): void {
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

	constructor(wakeLock?: WakeLockLike, isHidden?: () => boolean) {
		this.wakeLock = wakeLock ?? (
			typeof navigator !== 'undefined'
				? (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock
				: undefined
		);
		this.isHidden = isHidden ?? (() => typeof document !== 'undefined' && document.hidden);
	}

	async request(): Promise<void> {
		if (this.isHidden() || !this.wakeLock || (this.sentinel && this.sentinel.released !== true)) {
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
					// Ignore release errors for a request cancelled before activation.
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
