import { z } from "zod";

// Use Zod's runtime validator under the deployed no-eval Content Security Policy.
z.config({ jitless: true });
