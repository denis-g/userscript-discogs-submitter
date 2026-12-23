// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SubmissionController } from '..';

const CREATE_URL = 'https://www.discogs.com/submission/release/create';
const UPLOAD_URL = 'https://www.discogs.com/release/42/images/upload';
const COVER_URL = 'https://store.example/cover.jpg';

/** Answers a request the way Discogs and the store do when everything works. */
function respondOk(config: any): void {
  config.onload({
    status: 200,
    response: config.responseType === 'blob' ? new Blob(['cover']) : { id: 42 },
    responseText: '',
  });
}

/** Installs a `GM_xmlhttpRequest` stub and builds a controller around a parsed release. */
function setup(respond: (_config: any) => void) {
  const requestMock = vi.fn(respond);

  (globalThis as any).GM_xmlhttpRequest = requestMock;

  const state = {
    currentPayload: { full_data: '{}', sub_notes: 'Notes' },
    originalData: { title: 'Submitted Release' },
    editedData: { title: 'Submitted Release', cover: COVER_URL },
  };
  const loader = { setActive: vi.fn(), setLabel: vi.fn() };
  const status = { set: vi.fn(), restoreReady: vi.fn() };
  const controller = new SubmissionController(state as any, document.createElement('div'), loader as any, status as any, vi.fn(), () => true);
  const requestedUrls = () => requestMock.mock.calls.map(([config]) => config.url);
  /** Puts the state where a parse of another release leaves it. */
  const showOtherRelease = () => {
    state.originalData = { title: 'Other Release' };
    state.editedData = { title: 'Other Release', cover: 'https://store.example/other-release.jpg' };
  };

  return { controller, loader, requestMock, requestedUrls, showOtherRelease, status };
}

describe('submissionController.submit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    (globalThis as any).unsafeWindow = { location: { origin: 'https://store.example' } };
    (globalThis as any).GM_openInTab = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (globalThis as any).unsafeWindow;
    delete (globalThis as any).GM_openInTab;
    delete (globalThis as any).GM_xmlhttpRequest;
  });

  it('sends Discogs requests with the regular session and keeps the cover request partitioned', async () => {
    const { controller, requestMock, status } = setup(respondOk);
    const submission = controller.submit();

    await vi.runAllTimersAsync();
    await submission;

    const [createRequest, coverRequest, uploadRequest] = requestMock.mock.calls.map(([config]) => config);

    expect(createRequest.url).toBe(CREATE_URL);
    expect(createRequest).not.toHaveProperty('cookiePartition');
    expect(coverRequest.cookiePartition).toEqual({ topLevelSite: 'https://store.example' });
    expect(uploadRequest.url).toBe(UPLOAD_URL);
    expect(uploadRequest).not.toHaveProperty('cookiePartition');
    expect(status.restoreReady).toHaveBeenCalled();
  });

  it('does not create a second draft when Discogs times out', async () => {
    const { controller, requestedUrls, status } = setup(config => config.ontimeout());
    const submission = controller.submit();

    await vi.runAllTimersAsync();
    await submission;

    expect(requestedUrls()).toEqual([CREATE_URL]);
    expect(status.set).toHaveBeenCalledWith(expect.any(String), 'error');
  });

  it('does not upload the cover twice when the upload times out', async () => {
    const { controller, requestedUrls, status } = setup(config => config.url === UPLOAD_URL ? config.ontimeout() : respondOk(config));
    const submission = controller.submit();

    await vi.runAllTimersAsync();
    await submission;

    expect(requestedUrls()).toEqual([CREATE_URL, COVER_URL, UPLOAD_URL]);
    expect(status.set).toHaveBeenCalledWith(expect.any(String), 'warning');
  });

  it('ignores a submit while another one is running and accepts the next one after it', async () => {
    const { controller, requestedUrls } = setup(respondOk);
    const createCount = () => requestedUrls().filter(url => url === CREATE_URL).length;
    const submissions = [controller.submit(), controller.submit()];

    await vi.runAllTimersAsync();
    await Promise.all(submissions);

    expect(createCount()).toBe(1);

    const nextSubmission = controller.submit();

    await vi.runAllTimersAsync();
    await nextSubmission;

    expect(createCount()).toBe(2);
  });

  it('uploads the submitted cover and leaves the page alone when another release is shown meanwhile', async () => {
    const { controller, loader, requestedUrls, showOtherRelease, status } = setup(respondOk);
    const submission = controller.submit();

    showOtherRelease();

    await vi.runAllTimersAsync();
    await submission;

    expect(requestedUrls()).toEqual([CREATE_URL, COVER_URL, UPLOAD_URL]);
    expect(loader.setActive).not.toHaveBeenCalledWith(false);
    expect(status.restoreReady).not.toHaveBeenCalled();
  });

  it('names the submitted release when it fails while another one is shown', async () => {
    const { controller, showOtherRelease, status } = setup(config => config.ontimeout());
    const submission = controller.submit();

    showOtherRelease();

    await vi.runAllTimersAsync();
    await submission;

    expect(status.set).toHaveBeenCalledWith(expect.stringContaining('Submitted Release'), 'error');
  });

  it('tells the user to wait when another release is submitted meanwhile', async () => {
    const { controller, requestedUrls, showOtherRelease, status } = setup(() => {});

    void controller.submit();
    showOtherRelease();
    await controller.submit();

    expect(requestedUrls()).toEqual([CREATE_URL]);
    expect(status.set).toHaveBeenCalledWith(expect.any(String), 'warning');
  });

  it.each([
    ['a timeout', (config: any) => config.ontimeout(), true],
    ['a lost connection', (config: any) => config.onerror({ status: 0 }), true],
    ['a server error', (config: any) => config.onload({ status: 502 }), true],
    ['a response without an ID', (config: any) => config.onload({ status: 200, response: null }), true],
    ['a rejection', (config: any) => config.onload({ status: 403 }), false],
  ])('after %s warns about a possibly created draft only if there can be one', async (_case, respond, expected) => {
    const { controller, status } = setup(respond);
    const submission = controller.submit();

    await vi.runAllTimersAsync();
    await submission;

    expect(status.set.mock.lastCall?.[0].includes('check your drafts')).toBe(expected);
  });
});
