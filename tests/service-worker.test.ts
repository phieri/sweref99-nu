import {
	clearProj4Mock,
	flushMicrotasks,
	installProj4,
	loadApplicationModule,
	renderApplicationShell
} from './test-helpers';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

type MockServiceWorker = EventTarget & {
	state: ServiceWorkerState;
	postMessage: jest.Mock;
};

function createMockServiceWorker(state: ServiceWorkerState = 'activated'): MockServiceWorker {
	return Object.assign(new EventTarget(), {
		state,
		postMessage: jest.fn()
	});
}

function installServiceWorkerHarness() {
	const registration = Object.assign(new EventTarget(), {
		scope: 'https://example.com/',
		waiting: null as ServiceWorker | null,
		installing: createMockServiceWorker('installing') as ServiceWorker | null
	});
	const register = jest.fn(async () => registration as unknown as ServiceWorkerRegistration);
	const container = Object.assign(new EventTarget(), {
		controller: createMockServiceWorker(),
		register
	});
	const addEventListenerSpy = jest.spyOn(container, 'addEventListener');

	Object.defineProperty(window.navigator, 'serviceWorker', {
		configurable: true,
		value: container
	});

	return {
		addEventListenerSpy,
		container,
		register,
		registration,
		installingWorker: registration.installing as unknown as MockServiceWorker,
		setWaitingWorker(): MockServiceWorker {
			const waitingWorker = createMockServiceWorker();
			registration.waiting = waitingWorker as unknown as ServiceWorker;
			return waitingWorker;
		},
		dispatchControllerChange(): void {
			container.dispatchEvent(new Event('controllerchange'));
		},
		dispatchUpdateFound(): void {
			registration.dispatchEvent(new Event('updatefound'));
		},
		dispatchInstallingStateChange(): void {
			this.installingWorker.dispatchEvent(new Event('statechange'));
		}
	};
}

describe('service worker update flow', () => {
	afterEach(() => {
		clearProj4Mock();
		jest.restoreAllMocks();
		window.localStorage.clear();
		document.body.innerHTML = '';
		Object.defineProperty(window.navigator, 'serviceWorker', {
			configurable: true,
			value: undefined
		});
	});

	describe('service worker cache contract', () => {
		it('serves the refreshed root response offline after an online navigation', async () => {
			const source = readFileSync('_site/sw.js', 'utf8');
			const listeners: Record<string, (event: any) => void> = {};

			class FakeHeaders {
				private readonly values: Record<string, string>;
				constructor(values: Record<string, string> = {}) {
					this.values = values;
				}
				get(name: string): string | null {
					return this.values[name.toLowerCase()] ?? null;
				}
			}

			class FakeResponse {
				readonly ok: boolean;
				readonly status: number;
				readonly statusText: string;
				readonly headers: FakeHeaders;
				private readonly body: string;

				constructor(body: string = '', init: { status?: number; statusText?: string; headers?: Record<string, string> } = {}) {
					this.body = body;
					this.status = init.status ?? 200;
					this.statusText = init.statusText ?? '';
					this.ok = this.status >= 200 && this.status < 300;
					this.headers = new FakeHeaders(init.headers);
				}

				clone(): FakeResponse {
					return new FakeResponse(this.body, {
						status: this.status,
						statusText: this.statusText,
						headers: Object.create(null)
					});
				}

				async text(): Promise<string> {
					return this.body;
				}
			}

			const entries = new Map<string, FakeResponse>();
			const oldEntries = new Map<string, FakeResponse>([
				['https://sweref99.nu/index.html', new FakeResponse('old root')]
			]);
			const cache = {
				async put(key: string, response: FakeResponse) {
					entries.set(String(key), response.clone());
				},
				async addAll() {},
				async match(key: string) {
					return entries.get(String(key));
				}
			};
			const cachesMock = {
				open: jest.fn(async () => cache),
				match: jest.fn(async (key: string) => oldEntries.get(String(key)) ?? entries.get(String(key))),
				keys: jest.fn(async () => ['sweref99-52']),
				delete: jest.fn(async () => true)
			};
			let networkResponse: FakeResponse | (() => Promise<FakeResponse>) = new FakeResponse('new root', { status: 200 });

			const mockSelf = {
				location: { origin: 'https://sweref99.nu' },
				clients: {
					matchAll: jest.fn(async () => []),
					claim: jest.fn(async () => undefined)
				},
				addEventListener: (name: string, listener: (event: any) => void) => {
					listeners[name] = listener;
				},
				skipWaiting: jest.fn(async () => undefined)
			};

			vm.runInNewContext(source, {
				self: mockSelf,
				caches: cachesMock,
				fetch: jest.fn(async () => typeof networkResponse === 'function'
					? networkResponse()
					: networkResponse),
				Response: FakeResponse,
				Headers: FakeHeaders,
				Request: class {},
				URL,
				console
			});

			const rootRequest = {
				method: 'GET',
				mode: 'navigate',
				url: 'https://sweref99.nu/',
				headers: new FakeHeaders({ accept: 'text/html' })
			};

			let onlineResult!: Promise<FakeResponse>;
			listeners.fetch({
				request: rootRequest,
				respondWith(promise: Promise<FakeResponse>) {
					onlineResult = promise;
				}
			});
			const onlineResponse = await onlineResult;
			expect(await onlineResponse.text()).toBe('new root');

			networkResponse = () => Promise.reject(new Error('offline'));
			let offlineResult!: Promise<FakeResponse>;
			listeners.fetch({
				request: rootRequest,
				respondWith(promise: Promise<FakeResponse>) {
					offlineResult = promise;
				}
			});
			const offlineResponse = await offlineResult;
			expect(await offlineResponse.text()).toBe('new root');
		});
	});

	it('requests skipWaiting for an installed update and reloads only after controllerchange', async () => {
		renderApplicationShell();
		installProj4();
		Object.defineProperty(window, 'isSecureContext', {
			configurable: true,
			value: true
		});
		const serviceWorker = installServiceWorkerHarness();

		const applicationModule = await loadApplicationModule();
		const reload = jest.fn();
		applicationModule.setServiceWorkerReloadHandlerForTesting(reload);
		window.dispatchEvent(new Event('load'));
		await flushMicrotasks();

		const waitingWorker = serviceWorker.setWaitingWorker();
		serviceWorker.dispatchUpdateFound();
		serviceWorker.installingWorker.state = 'installed';
		serviceWorker.dispatchInstallingStateChange();

		expect(serviceWorker.register).toHaveBeenCalledWith(new URL('./sw.js', window.location.href).href);
		expect(serviceWorker.addEventListenerSpy).toHaveBeenCalledWith('controllerchange', expect.any(Function));
		expect(waitingWorker.postMessage).toHaveBeenCalledWith('SKIP_WAITING');
		expect(reload).not.toHaveBeenCalled();

		serviceWorker.dispatchControllerChange();

		expect(reload).toHaveBeenCalledTimes(1);
	});
});
