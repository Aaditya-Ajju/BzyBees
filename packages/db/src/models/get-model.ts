import mongoose, { type InferSchemaType, type Model, type Schema } from 'mongoose';

export function getOrCreateModel<TSchema extends Schema>(
  name: string,
  schema: TSchema,
): Model<InferSchemaType<TSchema>> {
  const existing = mongoose.models[name] as Model<InferSchemaType<TSchema>> | undefined;
  return existing ?? mongoose.model<InferSchemaType<TSchema>>(name, schema);
}
