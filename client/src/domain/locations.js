export const LOCATIONS = Object.freeze({
  gym: Object.freeze({ id: 'gym', label: 'Academia' }),
  home: Object.freeze({ id: 'home', label: 'Casa' }),
});

export const DEFAULT_LOCATION = 'gym';

export const isLocation = id => Object.hasOwn(LOCATIONS, id ?? '');

/** Local válido (treinos antigos, sem local, contam como academia). */
export const normalizeLocation = id => (isLocation(id) ? id : DEFAULT_LOCATION);

export const locationOf = id => LOCATIONS[normalizeLocation(id)];
