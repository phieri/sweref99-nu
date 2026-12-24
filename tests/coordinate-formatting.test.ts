import {
	createMockPosition,
	flushMicrotasks,
	getRequiredElement,
	installGeolocationHarness,
	installProj4,
	installProj4Mock,
	installShareSupport,
	loadApplicationModule,
	removeShareSupport,
	renderApplicationShell
} from './test-helpers';

describe('coordinate formatting integration', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		jest.setSystemTime(new Date('2026-07-01T12:00:00Z'));
	});

	afterEach(() => {
		jest.useRealTimers();
		jest.restoreAllMocks();
		Reflect.deleteProperty(navigator, 'clipboard');
		window.localStorage.clear();
		document.body.innerHTML = '';
		removeShareSupport();
	});

	it('copies the displayed SWEREF pair, shows temporary feedback, and copies a stopped average', async () => {
		renderApplicationShell();
		const writeText = jest.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();
		const swerefButton = getRequiredElement('copy-sweref-btn', HTMLButtonElement);
		expect(swerefButton.disabled).toBe(true);

		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(swerefButton.disabled).toBe(false);
		swerefButton.click();
		await flushMicrotasks();
		const displayedSweref = ['sweref-n', 'sweref-e']
			.map(id => getRequiredElement(id, HTMLDivElement).textContent)
			.join(' ').replace(/\s+/gu, ' ').trim();
		expect(writeText).toHaveBeenNthCalledWith(1, displayedSweref);
		const status = getRequiredElement('copy-status', HTMLSpanElement);
		expect(status.textContent).toBe('Kopierat till urklipp');
		jest.advanceTimersByTime(2000);
		swerefButton.click();
		await flushMicrotasks();
		jest.advanceTimersByTime(500);
		expect(status.textContent).toBe('Kopierat till urklipp');
		jest.advanceTimersByTime(2000);
		expect(status.textContent).toBe('');

		getRequiredElement('avg-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.34, longitude: 18.08 }));
		getRequiredElement('stop-btn', HTMLButtonElement).click();
		swerefButton.click();
		await flushMicrotasks();
		expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^N \d+,\d{2} E \d+,\d{2}$/u));
	});

	it('disables copying invalid SWEREF coordinates and reports clipboard errors without success feedback', async () => {
		renderApplicationShell();
		const writeText = jest.fn().mockRejectedValue(new Error('Permission denied'));
		Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
		const geolocation = installGeolocationHarness();
		const projection = installProj4Mock(() => [Number.NaN, Number.NaN]);
		jest.spyOn(console, 'warn').mockImplementation(() => {});
		await loadApplicationModule();
		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(getRequiredElement('copy-sweref-btn', HTMLButtonElement).disabled).toBe(true);
		projection.transform.mockReturnValue([670000, 6580000]);
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		getRequiredElement('copy-sweref-btn', HTMLButtonElement).click();
		await flushMicrotasks();
		expect(getRequiredElement('notification-title', HTMLSpanElement).textContent).toBe('Kopiering misslyckades');
		expect(getRequiredElement('copy-status', HTMLSpanElement).textContent).toBe('');
	});

	it('keeps copying disabled when the clipboard API is unavailable', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();
		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(getRequiredElement('copy-sweref-btn', HTMLButtonElement).disabled).toBe(true);
	});

	it('renders aligned SWEREF coordinates after a position update', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);

		// Act
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));

		// Assert
		const northing = getRequiredElement('sweref-n', HTMLDivElement).textContent;
		const easting = getRequiredElement('sweref-e', HTMLDivElement).textContent;
		expect(northing).toMatch(/^N\u00A0\d{7}$/u);
		expect(easting).toMatch(/^E\u00A0\u00A0\d{6}$/u);
		expect(northing?.length).toBe(easting?.length);
	});

	it('animates displayed coordinate changes independently and resets after an invalid reading', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const projection = installProj4Mock(() => [670000, 6580000]);
		jest.spyOn(console, 'warn').mockImplementation(() => {});
		await loadApplicationModule();

		const northing = getRequiredElement('sweref-n', HTMLDivElement);
		const easting = getRequiredElement('sweref-e', HTMLDivElement);
		const emitPosition = () => geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		getRequiredElement('pos-btn', HTMLButtonElement).click();

		emitPosition();
		expect(northing.querySelector('span')).toBeNull();
		expect(easting.querySelector('span')).toBeNull();

		projection.transform.mockReturnValue([669998, 6580002]);
		emitPosition();
		expect(northing.textContent).toBe('N\u00A06580003');
		expect(northing.querySelector('.coordinate-up')?.textContent).toBe('3');
		expect(easting.textContent).toBe('E\u00A0\u00A0669998');
		expect(easting.querySelector('.coordinate-down')?.textContent).toBe('69998');

		const unchangedAnimation = northing.querySelector('.coordinate-up');
		emitPosition();
		expect(northing.querySelector('.coordinate-up')).toBe(unchangedAnimation);
		projection.transform.mockReturnValue([669999, 6590004]);
		emitPosition();
		expect(Array.from(northing.querySelectorAll('.coordinate-up'), span => span.textContent)).toEqual(['90005']);
		expect(easting.querySelector('.coordinate-up')?.textContent).toBe('9');
		expect(easting.querySelector('.coordinate-down')).toBeNull();

		projection.transform.mockReturnValue([670000, 6580002]);
		emitPosition();
		expect(Array.from(northing.querySelectorAll('.coordinate-down'), span => span.textContent)).toEqual(['80003']);
		expect(northing.querySelector('.coordinate-up')).toBeNull();

		projection.transform.mockReturnValue([Number.NaN, Number.NaN]);
		emitPosition();
		expect(northing.querySelector('span')).toBeNull();
		expect(easting.querySelector('span')).toBeNull();
		projection.transform.mockReturnValue([670000, 6580000]);
		emitPosition();
		expect(northing.querySelector('span')).toBeNull();
		expect(easting.querySelector('span')).toBeNull();
	});

	it('compares rounded values when entering and updating an averaging session', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const projection = installProj4Mock(() => [670000, 6580000]);
		await loadApplicationModule();

		const northing = getRequiredElement('sweref-n', HTMLDivElement);
		const emitPosition = () => geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		getRequiredElement('pos-btn', HTMLButtonElement).click();
		emitPosition();
		projection.transform.mockReturnValue([670000, 6580000.001]);
		emitPosition();
		expect(northing.querySelector('span')).toBeNull();

		getRequiredElement('avg-btn', HTMLButtonElement).click();
		expect(Array.from(northing.querySelectorAll('.coordinate-down'), span => span.textContent)).toEqual(['0,85']);
		const displayedBefore = Number(northing.textContent?.replace(/[^\d,-]/gu, '').replace(',', '.'));
		projection.transform.mockReturnValue([670000, 6580001]);
		emitPosition();
		const displayedAfter = Number(northing.textContent?.replace(/[^\d,-]/gu, '').replace(',', '.'));
		expect(displayedAfter).toBeGreaterThan(displayedBefore);
		expect(northing.querySelector('.coordinate-up')).not.toBeNull();

		projection.transform.mockReturnValue([670000, 6579990]);
		emitPosition();
		expect(northing.querySelector('.coordinate-down')).not.toBeNull();
		expect(northing.querySelector('.coordinate-up')).toBeNull();
		projection.transform.mockReturnValue([670000, 6580100]);
		emitPosition();
		expect(northing.querySelector('.coordinate-up')).not.toBeNull();
		expect(northing.querySelector('.coordinate-down')).toBeNull();
	});

	it('shows safe placeholders for invalid accuracy, speed, and timestamps', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();

		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({
			latitude: 59.33,
			longitude: 18.07,
			accuracy: Number.NaN,
			speed: Number.POSITIVE_INFINITY,
			timestamp: Number.NaN
		}));

		expect(getRequiredElement('uncert', HTMLDivElement).textContent).toBe('Ej\u00A0tillgängligt');
		expect(getRequiredElement('speed', HTMLButtonElement).textContent).toBe('?\u00A0m/s');
		expect(getRequiredElement('timestamp', HTMLDivElement).textContent).toBe('--:--:--');
	});

	it.each([
		[4.6, ' ±5 m'],
		[0, ' ±0 m'],
		[Number.NaN, ''],
		[-1, '']
	])('shares a single position with accuracy %s as %s', async (accuracy, suffix) => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const { share } = installShareSupport();
		installProj4();
		await loadApplicationModule();

		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, accuracy }));
		getRequiredElement('stop-btn', HTMLButtonElement).click();
		getRequiredElement('share-btn', HTMLButtonElement).click();
		await flushMicrotasks();

		expect(share).toHaveBeenCalledWith({
			title: 'Position',
			text: `N\u00A0${getRequiredElement('sweref-n', HTMLDivElement).textContent?.slice(2)} E ${getRequiredElement('sweref-e', HTMLDivElement).textContent?.slice(3)} (SWEREF 99 TM)${suffix}`
		});
	});

	it('normalizes the extra easting spacing when sharing averaged coordinates', async () => {
		// Arrange
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const { share } = installShareSupport();
		installProj4();
		await loadApplicationModule();

		const posButton = getRequiredElement('pos-btn', HTMLButtonElement);
		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);

		// Act
		posButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		avgButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.34, longitude: 18.08 }));
		shareButton.click();
		await flushMicrotasks();

		// Assert
		expect(share).toHaveBeenCalledWith({
			title: 'Position',
			text: expect.stringMatching(
				/^N\u00A0\d+,\d{2} E \d+,\d{2} \(SWEREF 99 TM\)$/u
			)
		});

		getRequiredElement('stop-btn', HTMLButtonElement).click();
		shareButton.click();
		await flushMicrotasks();
		expect(share).toHaveBeenLastCalledWith({
			title: 'Position',
			text: expect.stringMatching(/^N\u00A0\d+,\d{2} E \d+,\d{2} \(SWEREF 99 TM\)$/u)
		});
	});

	it('restores single-position accuracy when leaving averaging or displaying a rejected sample', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const { share } = installShareSupport();
		installProj4();
		await loadApplicationModule();

		const avgButton = getRequiredElement('avg-btn', HTMLButtonElement);
		const shareButton = getRequiredElement('share-btn', HTMLButtonElement);
		getRequiredElement('pos-btn', HTMLButtonElement).click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, accuracy: 3 }));
		avgButton.click();
		avgButton.click();
		shareButton.click();
		await flushMicrotasks();
		expect(share).toHaveBeenLastCalledWith({ title: 'Position', text: expect.stringMatching(/ ±3 m$/u) });

		avgButton.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.34, longitude: 18.08, accuracy: 7, timestamp: Number.NaN }));
		shareButton.click();
		await flushMicrotasks();
		expect(share).toHaveBeenLastCalledWith({ title: 'Position', text: expect.stringMatching(/ ±7 m$/u) });
	});
});
