import { z } from "zod";

const queueNameSchema = z
  .string({ required_error: "Queue name is required." })
  .trim()
  .min(2, "Queue name must be at least 2 characters.")
  .max(120, "Queue name must be at most 120 characters.");

const officeNameSchema = z
  .string({ required_error: "Office name is required." })
  .trim()
  .min(2, "Office name must be at least 2 characters.")
  .max(120, "Office name must be at most 120 characters.");

const queueDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Description must be at most 500 characters.")
  .optional()
  .nullable()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val.length === 0) return null;
    return val;
  });

export const ticketPrefixSchema = z
  .string({ required_error: "Ticket prefix is required." })
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9]{2,8}$/,
    "Ticket prefix must be 2 to 8 uppercase letters or numbers (e.g., ADM, REG01)."
  );

export const createQueueSchema = z
  .object({
    name: queueNameSchema,
    officeName: officeNameSchema,
    description: queueDescriptionSchema.transform((val) => val ?? null),
    ticketPrefix: ticketPrefixSchema,
    isActive: z.boolean().optional().default(false),
  })
  .strict();

export const updateQueueSchema = z
  .object({
    name: queueNameSchema.optional(),
    officeName: officeNameSchema.optional(),
    description: queueDescriptionSchema,
    ticketPrefix: ticketPrefixSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((val) => Object.values(val).some((entry) => entry !== undefined), {
    message: "Provide at least one queue field to update.",
  });

export const assignStaffSchema = z
  .object({
    staffId: z.string({ required_error: "Staff member is required." }).uuid("Invalid staff ID."),
  })
  .strict();

export type CreateQueueInput = z.infer<typeof createQueueSchema>;
export type UpdateQueueInput = z.infer<typeof updateQueueSchema>;
export type AssignStaffInput = z.infer<typeof assignStaffSchema>;
