import { z } from "zod";

const serviceAccountSchema = z
  .object({
    client_email: z.string().min(1),
    private_key: z.string().min(1),
    project_id: z.string().optional(),
  })
  .passthrough();

const visionEnvSchema = z
  .object({
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
    GOOGLE_APPLICATION_CREDENTIALS_JSON: z.string().optional(),
    GOOGLE_CLOUD_PROJECT: z.string().optional(),
  })
  .refine(
    (env) => env.GOOGLE_APPLICATION_CREDENTIALS || env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
    "GOOGLE_APPLICATION_CREDENTIALS 또는 GOOGLE_APPLICATION_CREDENTIALS_JSON 중 하나가 필요합니다.",
  );

export function getVisionEnv() {
  const parsed = visionEnvSchema.safeParse({
    GOOGLE_APPLICATION_CREDENTIALS: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    GOOGLE_APPLICATION_CREDENTIALS_JSON: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON,
    GOOGLE_CLOUD_PROJECT: process.env.GOOGLE_CLOUD_PROJECT,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join(" "));
  }

  if (!parsed.data.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    return {
      credentials: undefined,
      projectId: parsed.data.GOOGLE_CLOUD_PROJECT,
    };
  }

  const credentials = serviceAccountSchema.parse(
    JSON.parse(parsed.data.GOOGLE_APPLICATION_CREDENTIALS_JSON),
  );

  return {
    credentials: {
      ...credentials,
      private_key: credentials.private_key.replace(/\\n/g, "\n"),
    },
    projectId: parsed.data.GOOGLE_CLOUD_PROJECT ?? credentials.project_id,
  };
}