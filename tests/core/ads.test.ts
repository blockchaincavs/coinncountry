import {
  AD_SIZES,
  adScriptUrl,
  adsConfig,
  adsTxt,
  GOOGLE_ADS_TXT_ID,
  parseAdUnits,
  parsePublisherId,
  slotContent,
} from '../../src/core/ads';

const ID = 'pub-1234567890123456';

describe('parsePublisherId', () => {
  it.each([
    ['pub-1234567890123456', ID],
    ['ca-pub-1234567890123456', ID],
    ['  CA-PUB-1234567890123456 \n', ID],
  ])('cleans up %j', (raw, want) => expect(parsePublisherId(raw)).toBe(want));
  it.each([
    undefined,
    '',
    'pub-',
    'pub-12',
    'pub-12345abc90123456',
    '1234567890123456',
    'ca-pub-1234567890123456 extra',
  ])('rejects %j', (raw) => expect(parsePublisherId(raw)).toBeNull());
});

describe('parseAdUnits', () => {
  it('keeps known sizes with digit IDs, trimmed', () => {
    expect(parseAdUnits({ leaderboard: ' 1234567890 ', 'in-article': '9876543210' })).toEqual({
      leaderboard: '1234567890',
      'in-article': '9876543210',
    });
  });
  it('ignores unknown sizes, non-digit and non-string IDs', () => {
    expect(
      parseAdUnits({
        banner: '1234567890',
        billboard: 'abc',
        rectangle: 1234567890,
        skyscraper: '12',
      }),
    ).toEqual({});
  });
  it.each([undefined, null, 'x', 5])('returns nothing for %j', (raw) =>
    expect(parseAdUnits(raw)).toEqual({}),
  );
  it('knows all five slot sizes', () => expect(AD_SIZES).toHaveLength(5));
});

describe('adsTxt', () => {
  it("writes Google's line with the publisher ID", () => {
    expect(adsTxt(ID)).toBe(`google.com, ${ID}, DIRECT, ${GOOGLE_ADS_TXT_ID}\n`);
  });
  it('is null without an ID', () => expect(adsTxt(null)).toBeNull());
});

describe('adScriptUrl', () => {
  it('points at the AdSense loader with the client', () => {
    expect(adScriptUrl(`ca-${ID}`)).toBe(
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ID}`,
    );
  });
});

describe('adsConfig', () => {
  const units = { leaderboard: '1234567890', bad: 'x' };
  it('turns ads on for production with a valid ID', () => {
    expect(
      adsConfig({ publisherId: ID, units, placeholders: true, context: 'production' }),
    ).toEqual({
      client: `ca-${ID}`,
      units: { leaderboard: '1234567890' },
      showPlaceholders: false,
    });
  });
  it('keeps ads off without an ID or with a bad one', () => {
    for (const publisherId of [undefined, '', 'nope']) {
      const c = adsConfig({ publisherId, units, placeholders: true, context: 'production' });
      expect(c.client).toBeNull();
      expect(c.units).toEqual({});
    }
  });
  it.each(['deploy-preview', 'branch-deploy', 'dev'])(
    'keeps ads off on %s and shows placeholders',
    (context) => {
      expect(adsConfig({ publisherId: ID, units, placeholders: true, context })).toEqual({
        client: null,
        units: {},
        showPlaceholders: true,
      });
    },
  );
  it('never shows placeholders when the setting is off', () => {
    expect(
      adsConfig({ publisherId: undefined, units, placeholders: false, context: 'dev' })
        .showPlaceholders,
    ).toBe(false);
  });
});

describe('slotContent', () => {
  const on = { client: `ca-${ID}`, units: { leaderboard: '1234567890' }, showPlaceholders: false };
  it('shows a real ad when ads are on and the size has a unit', () => {
    expect(slotContent(on, 'leaderboard')).toBe('ad');
  });
  it('shows nothing on the live site for a size without a unit', () => {
    expect(slotContent(on, 'billboard')).toBe('none');
  });
  it('shows a placeholder off the live site', () => {
    expect(slotContent({ client: null, units: {}, showPlaceholders: true }, 'billboard')).toBe(
      'placeholder',
    );
  });
  it('needs ads on even if a unit is listed', () => {
    expect(
      slotContent(
        { client: null, units: { billboard: '1' }, showPlaceholders: false },
        'billboard',
      ),
    ).toBe('none');
  });
});
