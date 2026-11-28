import { isCurrentPath, isTopicPath } from '../../src/core/nav';

describe('isCurrentPath', () => {
  it('matches the exact page', () => {
    expect(isCurrentPath('/about', '/about')).toBe(true);
  });
  it('matches a page under it', () => {
    expect(isCurrentPath('/stories/black-friday', '/stories')).toBe(true);
  });
  it('ignores a trailing slash', () => {
    expect(isCurrentPath('/topics/tycoons/', '/topics/tycoons')).toBe(true);
  });
  it('does not match a page that only starts with the same letters', () => {
    expect(isCurrentPath('/stories-old', '/stories')).toBe(false);
  });
  it('does not match the home page', () => {
    expect(isCurrentPath('/', '/stories')).toBe(false);
  });
});

describe('isTopicPath', () => {
  it('is true on a topic page', () => {
    expect(isTopicPath('/topics/holidays')).toBe(true);
  });
  it('is false elsewhere', () => {
    expect(isTopicPath('/stories/black-friday')).toBe(false);
    expect(isTopicPath('/')).toBe(false);
  });
});
