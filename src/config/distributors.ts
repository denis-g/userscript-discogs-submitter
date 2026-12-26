/**
 * Distribution services that stores show in place of a label. The catalog number that comes
 * with them is the service's own, so both are dropped.
 */
export const DISTRIBUTORS = [
  'DistroKid',
  'SoundCloud Direct',
];

/** The label DistroKid gives to an artist without one: "1234567 Records DK". */
export const DISTRIBUTOR_LABEL_PATTERN = /^\d+ records dk$/i;
