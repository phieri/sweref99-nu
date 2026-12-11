import { ScreenWakeLockManager } from '../src/script';

interface WakeLockSentinelLike extends EventTarget {
	released?: boolean;
	release(): Promise<void>;
}

interface WakeLockLike {
	request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

class MockWakeLockSentinel extends EventTarget implements WakeLockSentinelLike {
	released = false;

	async release(): Promise<void> {
		this.released = true;
		this.dispatchEvent(new Event('release'));
	}
}

type RequestWakeLock = (type: 'screen') => Promise<WakeLockSentinelLike>;

describe('ScreenWakeLockManager', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	test('should request a screen wake lock when visible', async () => {
		const request: jest.MockedFunction<RequestWakeLock> = jest.fn(
			async () => new MockWakeLockSentinel()
		);
		const manager = new ScreenWakeLockManager({ request }, () => false);

		await manager.request();

		expect(request).toHaveBeenCalledWith('screen');
	});

	test('should not request a wake lock while hidden', async () => {
		const request: jest.MockedFunction<RequestWakeLock> = jest.fn(
			async () => new MockWakeLockSentinel()
		);
		const manager = new ScreenWakeLockManager({ request }, () => true);

		await manager.request();

		expect(request).not.toHaveBeenCalled();
	});

	test('should release the active wake lock', async () => {
		const sentinel = new MockWakeLockSentinel();
		const request: jest.MockedFunction<RequestWakeLock> = jest.fn(async () => sentinel);
		const manager = new ScreenWakeLockManager({ request }, () => false);

		await manager.request();
		await manager.release();

		expect(sentinel.released).toBe(true);
	});

	test('should request again after the wake lock is released externally', async () => {
		const firstSentinel = new MockWakeLockSentinel();
		const secondSentinel = new MockWakeLockSentinel();
		const request: jest.MockedFunction<RequestWakeLock> = jest
			.fn<RequestWakeLock>()
			.mockResolvedValueOnce(firstSentinel)
			.mockResolvedValueOnce(secondSentinel);
		const manager = new ScreenWakeLockManager({ request }, () => false);

		await manager.request();
		await firstSentinel.release();
		await manager.request();

		expect(request).toHaveBeenCalledTimes(2);
	});

	test('should not keep the screen awake when release races an in-flight request', async () => {
		let resolveRequest!: (s: WakeLockSentinelLike) => void;
		const inflightSentinel = new MockWakeLockSentinel();
		const request: jest.MockedFunction<RequestWakeLock> = jest.fn(
			() => new Promise<WakeLockSentinelLike>((resolve) => {
				resolveRequest = resolve;
			})
		);
		const manager = new ScreenWakeLockManager({ request }, () => false);

		const requestPromise = manager.request();
		// release() is called before request() resolves — this is the race
		await manager.release();
		resolveRequest(inflightSentinel);
		await requestPromise;

		// The sentinel acquired after release() was called must itself be released
		expect(inflightSentinel.released).toBe(true);
	});

	test('should clear a pending cancellation when an in-flight request fails', async () => {
		const sentinel = new MockWakeLockSentinel();
		const request: jest.MockedFunction<RequestWakeLock> = jest
			.fn<RequestWakeLock>()
			.mockRejectedValueOnce(new Error('Wake lock unavailable'))
			.mockResolvedValueOnce(sentinel);
		const manager = new ScreenWakeLockManager({ request }, () => false);
		jest.spyOn(console, 'warn').mockImplementation(() => {});

		const requestPromise = manager.request();
		await manager.release();
		await requestPromise;
		await manager.request();

		expect(request).toHaveBeenCalledTimes(2);
		expect(sentinel.released).toBe(false);
	});
});
