import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SubmissionController } from '..';

describe('submissionController.submit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).unsafeWindow = { location: { origin: 'https://store.example' } };
    (globalThis as any).GM_openInTab = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).unsafeWindow;
    delete (globalThis as any).GM_openInTab;
    delete (globalThis as any).GM_xmlhttpRequest;
  });

  it('sends Discogs requests with the regular session and keeps the cover request partitioned', async () => {
    const requestMock = vi.fn((config: any) => config.onload({
      status: 200,
      response: config.responseType === 'blob' ? new Blob(['cover']) : { id: 42 },
      responseText: '',
    }));

    (globalThis as any).GM_xmlhttpRequest = requestMock;

    const state = {
      currentPayload: { full_data: '{}', sub_notes: 'Notes' },
      editedData: { cover: 'https://store.example/cover.jpg' },
    };
    const loader = { setActive: vi.fn(), setLabel: vi.fn() };
    const status = { set: vi.fn(), restoreReady: vi.fn() };
    const controller = new SubmissionController(state as any, null, loader as any, status as any, vi.fn());
    const submission = controller.submit();

    await vi.runAllTimersAsync();
    await submission;

    const [createRequest, coverRequest, uploadRequest] = requestMock.mock.calls.map(([config]) => config);

    expect(createRequest.url).toBe('https://www.discogs.com/submission/release/create');
    expect(createRequest).not.toHaveProperty('cookiePartition');
    expect(coverRequest.cookiePartition).toEqual({ topLevelSite: 'https://store.example' });
    expect(uploadRequest.url).toBe('https://www.discogs.com/release/42/images/upload');
    expect(uploadRequest).not.toHaveProperty('cookiePartition');
    expect(status.restoreReady).toHaveBeenCalled();
  });
});
