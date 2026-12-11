/** Schemas JSON usados pelo Fastify para validar entradas (campos extras são descartados). */

const id = { type: 'string', minLength: 1, maxLength: 64, pattern: '^[A-Za-z0-9_-]+$' };
const nullableId = { anyOf: [id, { type: 'null' }] };
const name = { type: 'string', minLength: 1, maxLength: 120 };
const location = { type: 'string', enum: ['gym', 'home'] };
const exerciseKind = { type: 'string', enum: ['reps', 'time'], default: 'reps' };
const timestamp = { anyOf: [{ type: 'integer', minimum: 0 }, { type: 'null' }] };

export const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id },
};

export const credentials = {
  type: 'object',
  required: ['username', 'password'],
  additionalProperties: false,
  properties: {
    username: { type: 'string', minLength: 3, maxLength: 40, pattern: '^[A-Za-z0-9_.@-]+$' },
    password: { type: 'string', minLength: 8, maxLength: 200 },
  },
};

const exercise = {
  type: 'object',
  required: ['id', 'name', 'sets'],
  additionalProperties: false,
  properties: {
    id,
    name,
    sets: { type: 'integer', minimum: 1, maximum: 20 },
    notes: { type: 'string', maxLength: 300, default: '' },
    kind: exerciseKind,
  },
};

export const workout = {
  type: 'object',
  required: ['name', 'exercises'],
  additionalProperties: false,
  properties: {
    name,
    location: { ...location, default: 'gym' },
    position: { type: 'integer', minimum: 0, default: 0 },
    exercises: { type: 'array', maxItems: 60, items: exercise },
  },
};

const set = {
  type: 'object',
  required: ['kg', 'reps'],
  additionalProperties: false,
  properties: {
    kg: { type: 'number', minimum: 0, maximum: 2000 },
    reps: { type: 'integer', minimum: 0, maximum: 1000 },
  },
};

const entry = {
  type: 'object',
  required: ['name', 'sets'],
  additionalProperties: false,
  properties: {
    exerciseId: nullableId,
    name,
    kind: exerciseKind,
    sets: { type: 'array', maxItems: 30, items: set },
  },
};

export const session = {
  type: 'object',
  required: ['workoutName', 'date', 'location', 'entries'],
  additionalProperties: false,
  properties: {
    workoutId: nullableId,
    workoutName: name,
    date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    location,
    startedAt: timestamp,
    finishedAt: timestamp,
    entries: { type: 'array', maxItems: 60, items: entry },
  },
};

const withId = schema => ({ ...schema, required: ['id', ...schema.required], properties: { id, ...schema.properties } });

export const importBody = {
  type: 'object',
  required: ['workouts', 'sessions'],
  properties: {
    workouts: { type: 'array', maxItems: 500, items: withId(workout) },
    sessions: { type: 'array', maxItems: 20000, items: withId(session) },
  },
};
