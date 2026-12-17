import { Schema } from 'mongoose';
import { LocationDTO } from '@workconnect/shared';

export const normalizeLocationValue = (val: string): string => val.trim().toLowerCase();

export const normalizeLocation = (loc: LocationDTO): LocationDTO => ({
  country: loc.country.trim(),
  state: loc.state.trim(),
  district: loc.district.trim(),
  city: (loc.city || loc.taluk || '').trim(),
  locality: (loc.locality || loc.area || '').trim(),
  pincode: loc.pincode.trim(),
});

export const locationSubSchema = new Schema(
  {
    country: { type: String, required: true, trim: true, default: 'India' },
    state: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    locality: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
  },
  { _id: false }
);

export const locationNormalizedSubSchema = new Schema(
  {
    country: { type: String, required: true, lowercase: true, trim: true, default: 'india' },
    state: { type: String, required: true, lowercase: true, trim: true },
    district: { type: String, required: true, lowercase: true, trim: true },
    city: { type: String, required: true, lowercase: true, trim: true },
    locality: { type: String, required: true, lowercase: true, trim: true },
    pincode: { type: String, required: true, lowercase: true, trim: true },
  },
  { _id: false }
);
