/**
 * Resend email path - no network: global fetch is mocked.
 */
const emailService = require('../src/services/emailService');

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = global.fetch;

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  global.fetch = ORIGINAL_FETCH;
});

function mockFetch(status, body) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
  return global.fetch;
}

describe('sendEmail via Resend', () => {
  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key';
    delete process.env.RESEND_FROM_EMAIL;
  });

  it('posts to the Resend API with auth, the default test sender and the branded html', async () => {
    const fetchMock = mockFetch(200, { id: 'abc123' });
    const out = await emailService.sendEmail('owner@example.com', 'Your code', 'Your OTP is 123456', {
      type: 'otp',
      otp: '123456',
      shopName: 'Test Shop',
    });

    expect(out).toEqual({ success: true, messageId: 'abc123' });
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(opts.headers.Authorization).toBe('Bearer re_test_key');
    const sent = JSON.parse(opts.body);
    expect(sent.from).toBe('Saarthi.ai <onboarding@resend.dev>');
    expect(sent.to).toEqual(['owner@example.com']);
    expect(sent.subject).toBe('Your code');
    expect(sent.text).toBe('Your OTP is 123456');
    expect(sent.html).toContain('123456');
  });

  it('uses RESEND_FROM_EMAIL when set and sends plain text when there is no template', async () => {
    process.env.RESEND_FROM_EMAIL = 'Saarthi.ai <noreply@mydomain.com>';
    const fetchMock = mockFetch(200, { id: 'x' });
    await emailService.sendEmail('a@b.com', 'Hi', 'plain body');
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.from).toBe('Saarthi.ai <noreply@mydomain.com>');
    expect(sent.html).toBeUndefined();
  });

  it('returns a clear error (and does not throw) when Resend rejects the request', async () => {
    mockFetch(403, { message: 'You can only send testing emails to your own email address' });
    const out = await emailService.sendEmail('someone@else.com', 's', 'b');
    expect(out.success).toBe(false);
    expect(out.error).toMatch(/only send testing emails/);
  });

  it('does not throw on network failure', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));
    const out = await emailService.sendEmail('a@b.com', 's', 'b');
    expect(out.success).toBe(false);
    expect(out.error).toMatch(/network down/);
  });

  it('rejects an empty recipient without calling Resend', async () => {
    const fetchMock = mockFetch(200, { id: 'x' });
    const out = await emailService.sendEmail('  ', 's', 'b');
    expect(out).toEqual({ success: false, error: 'No email address on file' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('sendEmail without RESEND_API_KEY', () => {
  it('falls back to the original Gmail path (and reports it is not configured)', async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.GMAIL_SENDER_EMAIL;
    const fetchMock = mockFetch(200, {});
    const out = await emailService.sendEmail('a@b.com', 's', 'b');
    expect(out.success).toBe(false);
    expect(out.error).toMatch(/missing GMAIL_SENDER_EMAIL/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
