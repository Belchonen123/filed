"use client";

import { useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth, useUser } from "@clerk/nextjs";
import { identify, track } from "@/lib/posthogClient";

export function EnsureUser() {
  const { isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const ensure = useMutation(api.users.ensureCurrent);
  useEffect(() => {
    if (isSignedIn) {
      ensure().catch(() => {});
      if (userId) {
        identify(userId, {
          email: user?.primaryEmailAddress?.emailAddress,
          name: user?.fullName,
        });
        track("session_start");
      }
    }
  }, [isSignedIn, userId, ensure, user]);
  return null;
}
