import { describe, expect, it } from 'vitest';
import { KITCHEN_STEP, QUESTIONNAIRE_STEPS } from '../shared/constants';
import { requiredShiftsSchema } from '../shared/schema';
import { call } from './helpers';

const MANAGER = 'manager@maptiler.com';
const open = () => call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
const close = () => call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'closed' } });
const stepTo = (as: string, step: number) => call('/me/participant', { as, method: 'PATCH', body: { step } });
const COOK = { mealId: 'sun-d', role: 'cook' };
const CLEAN = { mealId: 'mon-d', role: 'clean' };

describe('requiredShiftsSchema', () => {
  it('needs a cooking shift (chef or helper) and a cleaning shift', () => {
    const ok = (roles: string[]) => requiredShiftsSchema.safeParse(roles.map((role) => ({ role }))).success;
    expect(ok([])).toBe(false);
    expect(ok(['cook'])).toBe(false);
    expect(ok(['clean'])).toBe(false);
    expect(ok(['cook', 'clean'])).toBe(true);
    expect(ok(['chef', 'clean'])).toBe(true);
    expect(ok(['chef', 'cook'])).toBe(false);
  });
  it('the kitchen step is the food step', () => {
    expect(QUESTIONNAIRE_STEPS[KITCHEN_STEP]).toBe('food');
  });
});

describe('the kitchen step cannot be finished without the required shifts', () => {
  it('people going reach the kitchen step but not past it until they have both shifts', async () => {
    const who = 'kitchen-step@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    expect((await stepTo(who, KITCHEN_STEP)).status).toBe(200);
    expect(await stepTo(who, KITCHEN_STEP + 1)).toMatchObject({ status: 400, json: { error: 'shifts_required' } });

    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [COOK] } });
    expect(await stepTo(who, KITCHEN_STEP + 1)).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
    expect((await call('/me/participant', { as: who })).json.step).toBe(KITCHEN_STEP);

    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [COOK, CLEAN] } });
    const r = await stepTo(who, KITCHEN_STEP + 1);
    expect(r.status).toBe(200);
    expect(r.json.step).toBe(KITCHEN_STEP + 1);
    // Going back is always fine.
    expect((await stepTo(who, 0)).status).toBe(200);
  });

  it('does not apply to people not coming or who have not answered yet', async () => {
    await open();
    expect((await stepTo('undecided@maptiler.com', KITCHEN_STEP + 1)).status).toBe(200);
    await call('/me/participant', { as: 'not-coming@maptiler.com', method: 'PATCH', body: { going: 'no' } });
    expect((await stepTo('not-coming@maptiler.com', KITCHEN_STEP + 1)).status).toBe(200);
  });

  it('checks the answer sent with the step: saying yes and skipping ahead at once is refused', async () => {
    await open();
    const r = await call('/me/participant', { as: 'eager@maptiler.com', method: 'PATCH', body: { going: 'yes', step: KITCHEN_STEP + 2 } });
    expect(r).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
  });

  it('while registration is closed attendees cannot write at all; managers still need the shifts', async () => {
    const who = 'late@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes' } });
    await call('/me/participant', { as: MANAGER, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await close();
    expect(await stepTo(who, KITCHEN_STEP + 1)).toMatchObject({ status: 409, json: { error: 'registration_closed' } });
    expect(await stepTo(MANAGER, KITCHEN_STEP + 1)).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
    await call('/me/shifts', { as: MANAGER, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
    expect((await stepTo(MANAGER, KITCHEN_STEP + 1)).status).toBe(200);
  });

  it('submitting still needs both shifts', async () => {
    const who = 'submitter@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'tue-d', role: 'cook' }] } });
    expect(await call('/me/submit', { as: who, method: 'POST' })).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
  });
});
