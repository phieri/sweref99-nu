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
		window.localStorage.clear();
		document.body.innerHTML = '';
		removeShareSupport();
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
		const northingReflow = jest.spyOn(northing, 'offsetWidth', 'get');
		const emitPosition = () => geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		getRequiredElement('pos-btn', HTMLButtonElement).click();

		emitPosition();
		expect(northing.className).toBe('');
		expect(easting.className).toBe('');

		projection.transform.mockReturnValue([669998, 6580002]);
		emitPosition();
		expect(northing.classList.contains('coordinate-up')).toBe(true);
		expect(easting.classList.contains('coordinate-down')).toBe(true);
		expect(northingReflow).toHaveBeenCalledTimes(1);

		emitPosition();
		expect(northingReflow).toHaveBeenCalledTimes(1);
		projection.transform.mockReturnValue([669999, 6580003]);
		emitPosition();
		expect(northing.classList.contains('coordinate-up')).toBe(true);
		expect(northingReflow).toHaveBeenCalledTimes(2);
		expect(easting.classList.contains('coordinate-up')).toBe(true);
		expect(easting.classList.contains('coordinate-down')).toBe(false);

		projection.transform.mockReturnValue([670000, 6580002]);
		emitPosition();
		expect(northing.classList.contains('coordinate-down')).toBe(true);
		expect(northing.classList.contains('coordinate-up')).toBe(false);

		projection.transform.mockReturnValue([Number.NaN, Number.NaN]);
		emitPosition();
		expect(northing.className).toBe('');
		expect(easting.className).toBe('');
		projection.transform.mockReturnValue([670000, 6580000]);
		emitPosition();
		expect(northing.className).toBe('');
		expect(easting.className).toBe('');
	});

	it('compares rounded values when entering and updating an averaging session', async () => {
		renderApplicationShell();
		const geolocation = installGeolocationHarness();
		const projection = installProj4Mock(() => [670000, 6580000]);
		await loadApplicationModule();

		const northing = getRequiredElement('sweref-n', HTMLDivElement);
		const reflow = jest.spyOn(northing, 'offsetWidth', 'get');
		const emitPosition = () => geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		getRequiredElement('pos-btn', HTMLButtonElement).click();
		emitPosition();
		projection.transform.mockReturnValue([670000, 6580000.001]);
		emitPosition();
		expect(reflow).not.toHaveBeenCalled();

		getRequiredElement('avg-btn', HTMLButtonElement).click();
		const displayedBefore = Number(northing.textContent?.replace(/[^\d,-]/gu, '').replace(',', '.'));
		projection.transform.mockReturnValue([670000, 6580001]);
		emitPosition();
		const displayedAfter = Number(northing.textContent?.replace(/[^\d,-]/gu, '').replace(',', '.'));
		expect(displayedAfter).toBeGreaterThan(displayedBefore);
		expect(northing.classList.contains('coordinate-up')).toBe(true);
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
	});
});
