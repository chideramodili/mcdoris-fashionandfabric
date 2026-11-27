import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IAddressBookEntry {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  label?: string;
  name: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: Date;
}

const schema = new Schema<IAddressBookEntry>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    label: { type: String, maxlength: 40 },
    name: { type: String, required: true, maxlength: 120 },
    phone: { type: String, maxlength: 30 },
    line1: { type: String, required: true, maxlength: 120 },
    line2: { type: String, maxlength: 120 },
    city: { type: String, required: true, maxlength: 80 },
    state: { type: String, required: true, maxlength: 40 },
    postalCode: { type: String, required: true, maxlength: 20 },
    country: { type: String, required: true, minlength: 2, maxlength: 2 },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const AddressBookEntry: Model<IAddressBookEntry> =
  (models.AddressBookEntry as Model<IAddressBookEntry>) || model<IAddressBookEntry>("AddressBookEntry", schema);
