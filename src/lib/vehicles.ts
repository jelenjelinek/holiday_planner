import type { VehicleKind } from '../../shared/constants';

/** Which drawing (and seat layout) of VehicleArt a vehicle uses: one per kind (van, cargo van, car). */
export const vehicleArt = (kind: VehicleKind): VehicleKind => kind;
