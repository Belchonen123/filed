import { ConvexHttpClient } from "convex/browser";
import { auth } from "@clerk/nextjs/server";

export async function getAuthedConvex() {
  const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  const { getToken } = await auth();
  const token = await getToken({ template: "convex" });
  if (token) client.setAuth(token);
  return client;
}
