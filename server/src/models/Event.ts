import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const coordinatesSchema = new Schema(
  {
    x: { type: Number, required: true, min: 0 },
    y: { type: Number, required: true, min: 0 },
    normalized_x: { type: Number, required: true, min: 0, max: 1 },
    normalized_y: { type: Number, required: true, min: 0, max: 1 },
  },
  { _id: false }
);

const dimensionsSchema = new Schema(
  {
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const metadataSchema = new Schema(
  {
    element_tag: { type: String, trim: true, maxlength: 64 },
    track_id: { type: String, trim: true, maxlength: 128 },
    page_title: { type: String, trim: true, maxlength: 256 },
    device: {
      type: String,
      enum: ['desktop', 'tablet', 'mobile'],
    },
  },
  { _id: false }
);

const eventSchema = new Schema(
  {
    event_id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
    },
    session_id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
    },
    event_type: {
      type: String,
      enum: ['page_view', 'click'],
      required: true,
    },
    page_url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    timestamp: {
      type: Date,
      required: true,
    },
    coordinates: {
      type: coordinatesSchema,
      required: false,
    },
    viewport: {
      type: dimensionsSchema,
      required: false,
    },
    document: {
      type: dimensionsSchema,
      required: false,
    },
    metadata: {
      type: metadataSchema,
      required: false,
    },
    is_synthetic: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: 'events',
    versionKey: false,
    suppressReservedKeysWarning: true,
  }
);

eventSchema.index({ event_id: 1 }, { unique: true });
eventSchema.index({ session_id: 1, timestamp: 1 });
eventSchema.index({ page_url: 1, event_type: 1, timestamp: 1 });
eventSchema.index({ timestamp: -1 });
eventSchema.index({ event_type: 1, timestamp: -1 });

export type EventDocument = InferSchemaType<typeof eventSchema>;

export const EventModel =
  (mongoose.models.Event as mongoose.Model<EventDocument> | undefined) ||
  mongoose.model<EventDocument>('Event', eventSchema);

