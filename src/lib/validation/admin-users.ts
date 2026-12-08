import { z } from "zod";

export const updateUserRoleSchema = z
  .object({
    role: z.enum(["student", "staff"], {
      errorMap: () => ({
        message: "Only Student or Office Staff roles may be assigned through this panel.",
      }),
    }),
  })
  .strict();

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
