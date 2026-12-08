import { z } from "zod";

const trimmedString = (min: number, max: number, label: string) =>
  z
    .string({ required_error: `${label} is required.` })
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

export const collegeEmailSchema = z
  .string({ required_error: "College email is required." })
  .trim()
  .toLowerCase()
  .email("Enter a valid college email address.")
  .max(254, "College email is too long.");

export const studentIdNumberSchema = z
  .string({ required_error: "Student ID number is required." })
  .trim()
  .toUpperCase()
  .min(3, "Student ID number must be at least 3 characters.")
  .max(64, "Student ID number must be at most 64 characters.")
  .regex(
    /^[A-Z0-9][A-Z0-9\-_/]*$/,
    "Student ID number may contain letters, numbers, hyphens, underscores, or slashes."
  );

export const passwordSchema = z
  .string({ required_error: "Password is required." })
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const registerSchema = z
  .object({
    fullName: trimmedString(2, 120, "Full name"),
    collegeEmail: collegeEmailSchema,
    studentIdNumber: studentIdNumberSchema,
    department: z
      .string()
      .trim()
      .max(120, "Department must be at most 120 characters.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    collegeEmail: collegeEmailSchema,
    password: z.string({ required_error: "Password is required." }).min(1, "Password is required."),
  })
  .strict();

export const demoLoginSchema = z
  .object({
    role: z.enum(["student", "staff", "admin"], {
      required_error: "Demo role is required.",
      invalid_type_error: "Demo role must be student, staff, or admin.",
    }),
  })
  .strict();

export const passwordResetRequestSchema = z
  .object({
    collegeEmail: collegeEmailSchema,
  })
  .strict();

export const passwordUpdateSchema = z
  .object({
    password: passwordSchema,
  })
  .strict();

export const updateProfileSchema = z
  .object({
    fullName: trimmedString(2, 120, "Full name"),
  })
  .strict();

export const rejectVerificationSchema = z
  .object({
    reason: trimmedString(3, 500, "Rejection reason"),
  })
  .strict();

export const uuidParamSchema = z.string().uuid("Invalid identifier format.");

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DemoLoginInput = z.infer<typeof demoLoginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type RejectVerificationInput = z.infer<typeof rejectVerificationSchema>;
