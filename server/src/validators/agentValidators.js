import { z } from "zod";

export const chatSchema = z
  .object({
    messages: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(500),
          })
          .strict()
      )
      .min(1)
      .max(8)
      .refine((msgs) => msgs[msgs.length - 1].role === "user", {
        message: "The last message must be from the user",
      }),
  })
  .strict();