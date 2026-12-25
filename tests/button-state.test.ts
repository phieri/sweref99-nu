import { readFileSync } from 'node:fs';
import {
	createMockPosition,
	getRequiredElement,
	installGeolocationHarness,
	installProj4,
	installProj4Mock,
	installShareSupport,
	loadApplicationModule,
	removeShareSupport,
	renderApplicationShell
} from './test-helpers';

describe('button state integration', () => {
	afterEach(() => {
		jest.restoreAllMocks();
		window.localStorage.clear();
		document.body.innerHTML = '';
		removeShareSupport();
	});

	it('shows text matching the accessible name on each action button', () => {
		const markup = new DOMParser().parseFromString(readFileSync('_site/index.html', 'utf8'), 'text/html');
		for (const id of ['pos-btn', 'stop-btn', 'avg-btn', 'share-btn']) {
			const button = markup.getElementById(id);
			expect(button?.querySelector('span:not([aria-hidden])')?.textContent).toBe(button?.getAttribute('aria-label'));
		}
	});

	it('places the labelled SWEREF copy button beside sharing and removes WGS 84 copying', () => {
		const markup = new DOMParser().parseFromString(readFileSync('_site/index.html', 'utf8'), 'text/html');
		const actions = markup.querySelector('.share-actions');
		const button = actions?.querySelector('#copy-sweref-btn');
		expect(actions?.querySelector('#share-btn')).not.toBeNull();
		expect(button?.hasAttribute('disabled')).toBe(true);
		expect(button?.getAttribute('aria-label')).toBe('Kopiera SWEREF 99 TM till urklipp');
		expect(button?.querySelector('.copy-icon')?.getAttribute('aria-hidden')).toBe('true');
		expect(button?.textContent).toContain('Kopiera');
		expect(actions?.querySelector('#copy-status')?.getAttribute('role')).toBe('status');
		expect(markup.getElementById('copy-wgs84-btn')).toBeNull();
	});

	it('shows the start hint only on the first visit and stops it when positioning starts', async () => {
		renderApplicationShell();
		installGeolocationHarness();
		await loadApplicationModule();
		const button = getRequiredElement('pos-btn', HTMLButtonElement);
		expect(button.classList.contains('first-visit-hint')).toBe(true);
		button.click();
		expect(button.classList.contains('first-visit-hint')).toBe(false);

		renderApplicationShell();
		await loadApplicationModule();
		expect(getRequiredElement('pos-btn', HTMLButtonElement).classList.contains('first-visit-hint')).toBe(false);
	});

	it('labels the positioning pause control consistently', () => {
		const markup = new DOMParser().parseFromString(readFileSync('_site/index.html', 'utf8'), 'text/html');
		const button = markup.getElementById('stop-btn');
		expect(button?.textContent?.trim()).toBe('Pausa positionering');
		expect(button?.getAttribute('aria-label')).toBe('Pausa positionering');
		expect(button?.getAttribute('title')).toBe('Pausa positionering');
	});

	it.each([
		['iPhone Safari', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/605.1', 'apple'],
		['iPhone Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/120.0 Safari/604.1', 'apple'],
		['desktop-mode iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1', 'apple'],
		['Mac Chrome', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0 Safari/537.36', 'apple'],
		['Android', 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Safari/537.36', 'default'],
		['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36', 'windows'],
		['Linux', 'Mozilla/5.0 (X11; Linux x86_64) Firefox/120.0', 'default'],
		['unknown', '', 'default']
	])('shows the platform share icon on %s', async (_name, userAgent, expected) => {
		renderApplicationShell();
		const markup = new DOMParser().parseFromString(readFileSync('_site/index.html', 'utf8'), 'text/html');
		const sourceButton = markup.getElementById('share-btn');
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		if (!sourceButton) {
			throw new Error('Expected share button in site markup');
		}
		shareButton.innerHTML = sourceButton.innerHTML;
		jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);

		await loadApplicationModule();

		const visibleIcons = shareButton.querySelectorAll('[data-share-icon]:not([hidden])');
		expect(visibleIcons).toHaveLength(1);
		expect(visibleIcons[0].getAttribute('data-share-icon')).toBe(expected);
		expect(visibleIcons[0].getAttribute('aria-hidden')).toBe('true');
		expect(shareButton.getAttribute('aria-label')).toBe('Dela position');
	});

	it('keeps the last captured position shareable after positioning stops', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);

		// Act
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		stopButton.click();

		// Assert
		expect(posButton.disabled).toBe(false);
		expect(avgButton.disabled).toBe(true);
		expect(stopButton.disabled).toBe(true);
		expect(shareButton.disabled).toBe(false);
		expect(avgButton.getAttribute('aria-label')).toBe('Starta medelvärde');
	});

	it('disables sharing when the browser does not support the share API', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);

		// Act
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		stopButton.click();

		// Assert
		expect(shareButton.disabled).toBe(true);
	});

	it('shows the averaging stop label only while averaging is active', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);

		// Act
		expect(avgButton.querySelector('.avg-label')?.textContent).toBe('Starta medelvärde');
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		avgButton.click();
		expect(avgButton.getAttribute('aria-label')).toBe('Stoppa medelvärde');
		expect(avgButton.querySelector('.avg-label')?.textContent).toBe('Stoppa medelvärde');

		avgButton.click();

		// Assert
		expect(avgButton.getAttribute('aria-label')).toBe('Starta medelvärde');
		expect(avgButton.querySelector('.avg-label')?.textContent).toBe('Starta medelvärde');
		expect(avgButton.disabled).toBe(false);
	});

	it('shows averaging metadata and keeps it when stopping positioning', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);
		const averagingMetadata = getRequiredElement('avg-meta', HTMLDivElement);

		// Act
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, timestamp: 1_000 }));
		avgButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.34, longitude: 18.08, timestamp: 6_000 }));

		// Assert
		expect(averagingMetadata.hidden).toBe(false);
		expect(averagingMetadata.textContent).toBe('Medel: 2\u00A0prov · 5\u00A0s');

		// Act
		stopButton.click();

		// Assert
		expect(averagingMetadata.hidden).toBe(false);
		expect(averagingMetadata.textContent).toBe('Medel: 2\u00A0prov · 5\u00A0s');
	});

	it('does not offer averaging or sharing until a valid projected position arrives', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		const projection = installProj4Mock(() => [Number.NaN, Number.NaN]);
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);
		posButton.click();
		expect(posButton.disabled).toBe(true);
		expect(stopButton.disabled).toBe(false);
		expect(avgButton.disabled).toBe(true);
		expect(shareButton.disabled).toBe(true);

		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(getRequiredElement('sweref-n', HTMLDivElement).textContent).toBe('Ej\u00A0tillgängligt');
		expect(getRequiredElement('notification-title', HTMLSpanElement).textContent).toBe('Transformationsfel');
		expect(avgButton.disabled).toBe(true);
		expect(shareButton.disabled).toBe(true);

		projection.transform.mockReturnValue([670000, 6580000]);
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(avgButton.disabled).toBe(false);
		expect(shareButton.disabled).toBe(false);
	});

	it('clears a failed watch and ignores callbacks from it after restart', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		posButton.click();
		const oldSuccess = geolocation.watchPosition.mock.calls[0][0];
		geolocation.emitError({ code: 1, message: 'Permission denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
		expect(geolocation.clearWatch).toHaveBeenCalledWith(1);
		expect(posButton.disabled).toBe(false);
		expect(stopButton.disabled).toBe(true);

		posButton.click();
		oldSuccess(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(shareButton.disabled).toBe(true);
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(shareButton.disabled).toBe(false);
	});

	it('restores stopped controls when starting the geolocation watch throws', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installShareSupport();
		installProj4();
		jest.spyOn(console, 'warn').mockImplementation(() => {});
		geolocation.watchPosition.mockImplementation(() => {
			throw new Error('Geolocation is unavailable');
		});
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const stopButton = getRequiredElement('stop-btn', HTMLButtonElement);
		posButton.click();

		expect(posButton.disabled).toBe(false);
		expect(stopButton.disabled).toBe(true);
		expect(getRequiredElement('notification-title', HTMLSpanElement).textContent).toBe('Positioneringsfel');
	});
});
