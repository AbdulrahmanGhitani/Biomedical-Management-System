import { z } from "zod";
import { ApiError, apiEnvelopeSchema, apiPageMetaSchema } from "./contracts";

export const requestIdSchema = z.string().min(1).max(128);
export const isoDateTimeSchema = z.string().datetime({ offset: true });
export const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
export const apiPageMetaDtoSchema = apiPageMetaSchema;
export const apiListEnvelopeSchema = <T extends z.ZodType>(itemSchema: T) =>
  apiEnvelopeSchema(z.array(itemSchema));
export const apiDetailEnvelopeSchema = <T extends z.ZodType>(itemSchema: T) =>
  apiEnvelopeSchema(itemSchema.nullable());

export const basicRecordDtoSchema = z.object({ id: identifierSchema }).passthrough();
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(80).optional(),
  sortDirection: z.enum(["asc", "desc"]).default("asc"),
});

export function parseDto<T>(schema: z.ZodType<T>, payload: unknown, requestId?: string): T {
  const result = schema.safeParse(payload);
  if (result.success) return result.data;
  throw new ApiError({
    status: 502,
    code: "unexpected_response",
    messageKey: "errors.invalidResponse",
    message: "The server response did not match the expected format.",
    requestId,
    retryable: false,
  });
}
