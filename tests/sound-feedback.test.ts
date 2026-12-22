import {
	createMockPosition,
	getRequiredElement,
	installGeolocationHarness,
	installProj4,
	installProj4Mock,
	loadApplicationModule,
	renderApplicationShell
} from './test-helpers';

describe('sound feedback', () => {
	const frequencies: number[] = [];
	const outputLevels: number[] = [];
	const resume = jest.fn(async () => undefined);
	const constructor = jest.fn();
	let initialState = 'running';

	function installAudio(): void {
		class MockAudioContext {
			state = initialState;
			currentTime = 0;
			destination = {};
			async resume() {
				await resume();
				this.state = 'running';
			}
			constructor() { constructor(); }
			createGain() {
				return {
					gain: {
						setValueAtTime: (value: number) => outputLevels.push(value),
						exponentialRampToValueAtTime: jest.fn()
					},
					connect: jest.fn()
				};
			}
			createOscillator() {
				return {
					type: 'sine',
					frequency: { setValueAtTime: (value: number) => frequencies.push(value) },
					connect: jest.fn(),
					start: jest.fn(),
					stop: jest.fn()
				};
			}
		}
		Object.defineProperty(window, 'AudioContext', { configurable: true, value: MockAudioContext });
	}

	async function setup() {
		renderApplicationShell();
		document.body.insertAdjacentHTML('beforeend', `
			<div id="app-status"></div>
			<label class="sound-setting" hidden><input id="sound-enabled" type="checkbox">Ljudsignaler</label>
		`);
		const geolocation = installGeolocationHarness();
		installProj4();
		await loadApplicationModule();
		return {
			geolocation,
			sound: getRequiredElement('sound-enabled', HTMLInputElement),
			position: getRequiredElement('pos-btn', HTMLButtonElement),
			average: getRequiredElement('avg-btn', HTMLButtonElement),
			stop: getRequiredElement('stop-btn', HTMLButtonElement)
		};
	}

	beforeEach(() => {
		frequencies.length = 0;
		outputLevels.length = 0;
		constructor.mockClear();
		resume.mockClear();
		initialState = 'running';
		installAudio();
	});

	afterEach(() => {
		window.localStorage.clear();
		Reflect.deleteProperty(window, 'AudioContext');
		Reflect.deleteProperty(window, 'webkitAudioContext');
		document.body.innerHTML = '';
		jest.restoreAllMocks();
	});

	it('is silent by default and gives cues for positions and other events when enabled', async () => {
		const { geolocation, sound, position, average, stop } = await setup();
		expect(sound.checked).toBe(false);
		expect(sound.closest('label')?.hidden).toBe(false);
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(constructor).not.toHaveBeenCalled();

		sound.click();
		expect(frequencies).toEqual([660, 880]);
		expect(localStorage.getItem('sweref99-sound-enabled')).toBe('true');
		frequencies.length = 0;
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(frequencies).toEqual([880]);
		frequencies.length = 0;
		average.click();
		average.click();
		stop.click();
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		geolocation.emitError({ code: 1, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
		expect(frequencies).toEqual([523, 659, 659, 523, 659, 523, 880, 880, 440, 330]);
	});

	it('signals each position according to its accuracy, including while averaging', async () => {
		const { sound, position, average, geolocation } = await setup();
		sound.click();
		frequencies.length = 0;
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, accuracy: 3 }));
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, accuracy: 5 }));
		expect(frequencies).toEqual([880, 880]);
		average.click();
		frequencies.length = 0;
		for (const accuracy of [5.01, 3, 10, Number.NaN, -1, Infinity]) {
			geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07, accuracy }));
		}
		expect(frequencies).toEqual([440, 880, 440, 440, 440, 440]);
	});

	it('restores the preference but waits for a gesture, and mutes immediately when disabled', async () => {
		localStorage.setItem('sweref99-sound-enabled', 'true');
		const { sound, position, geolocation } = await setup();
		expect(sound.checked).toBe(true);
		expect(constructor).not.toHaveBeenCalled();
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(frequencies).toEqual([880]);
		sound.click();
		expect(outputLevels.at(-1)).toBe(0);
		expect(localStorage.getItem('sweref99-sound-enabled')).toBe('false');
		geolocation.emitError({ code: 1, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
		expect(frequencies).toEqual([880]);
	});

	it('reports a conversion failure once and suppresses sounds in the background', async () => {
		const { sound, position, geolocation } = await setup();
		installProj4Mock(() => [Number.NaN, Number.NaN]);
		sound.click();
		frequencies.length = 0;
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(frequencies).toEqual([440, 330]);
		jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
		document.dispatchEvent(new Event('visibilitychange'));
		expect(outputLevels.at(-1)).toBe(0);
		geolocation.emitError({ code: 1, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
		expect(frequencies).toEqual([440, 330]);
	});

	it('hides the sound setting when audio is unavailable without changing positioning', async () => {
		Reflect.deleteProperty(window, 'AudioContext');
		localStorage.setItem('sweref99-sound-enabled', 'true');
		const { sound, position, geolocation } = await setup();
		expect(sound.closest('label')?.hidden).toBe(true);
		expect(sound.checked).toBe(false);
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(position.disabled).toBe(true);
	});

	it('shows the sound setting when only the prefixed audio API is available', async () => {
		Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: window.AudioContext });
		Reflect.deleteProperty(window, 'AudioContext');
		const { sound } = await setup();
		expect(sound.closest('label')?.hidden).toBe(false);
		sound.click();
		expect(frequencies).toEqual([660, 880]);
	});

	it('does not play a delayed preview after sound is switched off', async () => {
		initialState = 'suspended';
		let resolveResume: () => void = () => { throw new Error('Resume was not requested'); };
		resume.mockImplementationOnce(() => new Promise<void>((resolve) => { resolveResume = resolve; }));
		const { sound } = await setup();
		sound.click();
		expect(resume).toHaveBeenCalledTimes(1);
		sound.click();
		resolveResume();
		await new Promise<void>((resolve) => setTimeout(resolve, 0));
		expect(frequencies).toEqual([]);
		expect(outputLevels.at(-1)).toBe(0);
	});

	it('reports audio activation failures without breaking positioning', async () => {
		initialState = 'suspended';
		resume.mockRejectedValueOnce(new Error('Audio blocked'));
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { sound, position, geolocation } = await setup();
		sound.click();
		await new Promise<void>((resolve) => setTimeout(resolve, 0));
		expect(document.getElementById('app-status')?.textContent).toBe('Ljudsignaler kunde inte aktiveras.');
		position.click();
		geolocation.emitPosition(createMockPosition({ latitude: 59.33, longitude: 18.07 }));
		expect(position.disabled).toBe(true);
	});
});
