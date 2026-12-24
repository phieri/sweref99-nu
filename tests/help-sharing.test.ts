import { readFileSync } from 'node:fs';
import { flushMicrotasks, getRequiredElement, installShareSupport, loadApplicationModule, removeShareSupport } from './test-helpers';

describe('sharing the webapp from the help page', () => {
	beforeEach(() => {
		const markup = new DOMParser().parseFromString(readFileSync('_site/om.html', 'utf8'), 'text/html');
		document.body.innerHTML = markup.body.innerHTML;
	});

	afterEach(() => {
		jest.restoreAllMocks();
		removeShareSupport();
		document.body.innerHTML = '';
	});

	it('shares the app URL rather than a position', async () => {
		const { share, canShare } = installShareSupport();
		await loadApplicationModule();
		getRequiredElement('share-app-btn', HTMLButtonElement).click();
		await flushMicrotasks();
		const data = { title: 'SWEREF 99 TM', url: 'https://sweref99.nu/' };
		expect(canShare).toHaveBeenCalledWith(data);
		expect(share).toHaveBeenCalledWith(data);
		expect(getRequiredElement('share-app-status', HTMLElement).hidden).toBe(true);
	});

	it.each(['unsupported', 'cannot share', 'check failure', 'failure'])('offers the app link on %s', async (scenario) => {
		if (scenario !== 'unsupported') {
			const { share, canShare } = installShareSupport();
			if (scenario === 'cannot share') canShare.mockReturnValue(false);
			else if (scenario === 'check failure') canShare.mockImplementation(() => { throw new Error('Check failed'); });
			else share.mockRejectedValue(new Error('Share failed'));
		} else {
			removeShareSupport();
		}
		jest.spyOn(console, 'warn').mockImplementation(() => {});
		await loadApplicationModule();
		getRequiredElement('share-app-btn', HTMLButtonElement).click();
		await flushMicrotasks();
		const status = getRequiredElement('share-app-status', HTMLElement);
		expect(status.hidden).toBe(false);
		expect(status.querySelector('a')?.href).toBe('https://sweref99.nu/');
	});

	it('does not show an error when the share dialog is cancelled', async () => {
		const { share } = installShareSupport();
		share.mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
		await loadApplicationModule();
		getRequiredElement('share-app-btn', HTMLButtonElement).click();
		await flushMicrotasks();
		expect(getRequiredElement('share-app-status', HTMLElement).hidden).toBe(true);
	});
});
