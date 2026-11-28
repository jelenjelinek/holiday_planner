import type { VehicleKind } from '../../shared/constants';

/**
 * Which drawing (and seat layout) of VehicleArt a vehicle uses. The cargo van is drawn as a van (2 + 3 seats) until
 * VehicleArt has its own cargo body; then this becomes `kind`.
 */
export const vehicleArt = (kind: VehicleKind): 'car' | 'van' => (kind === 'car' ? 'car' : 'van');
