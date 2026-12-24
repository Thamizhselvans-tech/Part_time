import { DocumentSnapshot, Firestore, Timestamp } from 'firebase-admin/firestore';
import crypto from 'crypto';
import { LocationDTO } from '@workconnect/shared';

export const generateUniqueRegistrationId = async (
  db: Firestore,
  role: string
): Promise<string> => {
  const prefix = role === 'employer' ? 'WC-E' : role === 'admin' ? 'WC-A' : 'WC-W';
  for (let i = 0; i < 6; i++) {
    const code = crypto.randomBytes(3).toString('hex').toUpperCase();
    const candidate = `${prefix}-${code}`;
    const existing = await db
      .collection('users')
      .where('registrationId', '==', candidate)
      .limit(1)
      .get();
    if (existing.empty) return candidate;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
};

export const toIso = (val: unknown): string | undefined => {
  if (!val) return undefined;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
};

export const serializeValue = (val: unknown): unknown => {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(serializeValue);
  if (
    val !== null &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return val;
};

export const serializeDoc = <T extends Record<string, unknown>>(
  snap: DocumentSnapshot
): (T & { id: string; _id: string }) | null => {
  if (!snap.exists) return null;
  const data = serializeValue(snap.data() || {}) as T;
  return {
    ...data,
    id: snap.id,
    _id: snap.id,
  };
};

export const normalizeLocFields = (loc: LocationDTO) => {
  const country = (loc.country || 'India').trim();
  const state = loc.state.trim();
  const district = loc.district.trim();
  const taluk = (loc.taluk || loc.city || '').trim();
  const area = (loc.area || loc.locality || '').trim();
  const pincode = loc.pincode.trim();

  return {
    location: {
      country,
      state,
      district,
      taluk,
      city: taluk,
      area,
      locality: area,
      pincode,
    },
    flat: {
      country,
      state,
      district,
      taluk,
      city: taluk,
      area,
      locality: area,
      pincode,
      countryLower: country.toLowerCase(),
      stateLower: state.toLowerCase(),
      districtLower: district.toLowerCase(),
      talukLower: taluk.toLowerCase(),
      areaLower: area.toLowerCase(),
      pincodeLower: pincode.toLowerCase(),
    },
  };
};
