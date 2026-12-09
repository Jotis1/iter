import { auth, handleAuth } from "@/features/auth/auth";

export const GET = (request: Request) => handleAuth(auth(), request);
export const POST = (request: Request) => handleAuth(auth(), request);
