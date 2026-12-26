import { describe, expect, it } from 'vitest';
import { ARTIST_CREDIT_ROLES, CREDIT_ROLES, TEXT_CREDIT_ROLES } from '..';

describe('credit roles', () => {
  it('offers every role the parser writes, or a changed one could not be chosen again', () => {
    const parsedRoles = [...Object.keys(ARTIST_CREDIT_ROLES), ...Object.keys(TEXT_CREDIT_ROLES), 'Presenter']
      .flatMap(role => role.split(', '));

    expect(parsedRoles.filter(role => !CREDIT_ROLES.includes(role))).toEqual([]);
  });
});
